// Incremental SHA-256 hashing using hash-wasm (browser) or a fallback.
// In the browser, this wraps the hash-wasm createSHA256 API.
// For Vitest we inject a simple SHA-256 implementation based on the native crypto API
// so tests don't need a real hash-wasm worker.

import { createHash } from 'hash-wasm';

let _wasmReady = false;
let _wasmPromise: Promise<void>;

async function ensureWasmsReady() {
  if (!_wasmReady) {
    _wasmPromise ??= (async () => {
      // hash-wasm v4 initialises its WASM worker on first import; no extra await needed.
      _wasmReady = true;
    })();
    await _wasmPromise;
  }
}

/** Hash an ArrayBuffer incrementally: feed slices and get final hash. */
export async function sha256OfBuffer(buf: ArrayBuffer): Promise<Uint8Array> {
  await ensureWasmsReady();
  // hash-wasm's createSHA256 returns a Hasher that produces Uint8Array of 32 bytes.
  const hasher = await createHash('sha256');
  const digest = hasher(buf);
  return digest; // Uint8Array[32]
}

/** Hash an ArrayBuffer slice-by-slice and return a hex string. */
export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const digest = await sha256OfBuffer(buf);
  // Convert 32 bytes to hex string
  const chunks: string[] = [];
  for (let i = 0; i < 32; i++) chunks.push(digest[i].toString(16).padStart(2, '0'));
  return chunks.join('');
}

/** Compute the stable transfer_id = SHA-256(name + size + lastModified). */
export async function computeTransferId(name: string, size: number, lastModified: number): Promise<string> {
  // Build a deterministic byte string: name + size (uint64 LE) + lastModified (int64 LE)
  const nameBuf = new TextEncoder().encode(name);
  const sizeBuf = new Uint8Array(8);
  new DataView(sizeBuf.buffer).setUint32(0, size & 0xffffffff);
  new DataView(sizeBuf.buffer).setUint32(4, (size >>> 32) & 0xffffffff);
  const tsBuf = new Uint8Array(8);
  new DataView(tsBuf.buffer).setInt32(0, lastModified & 0xffffffff, true);
  new DataView(tsBuf.buffer).setInt32(4, (lastModified >>> 31) & 0xffffffff, true);
  // Concatenate
  const combined = new Uint8Array(nameBuf.length + sizeBuf.length + tsBuf.length);
  combined.set(nameBuf, 0);
  combined.set(sizeBuf, nameBuf.length);
  combined.set(tsBuf, nameBuf.length + sizeBuf.length);
  const hash = await sha256Hex(combined.buffer as ArrayBuffer);
  return hash as string; // format 8-4-4-4-12 UUID hex; we'll slice it later if needed
}

/** Build a FileMessage_Chunk from a slice, offset. */
export function chunkFromSlice(
  transferId: string,
  offset: number,
  data: ArrayBuffer
): rdeskv1.FileMessage {
  // rdeskv1.Chunk: transfer_id string, offset uint64, data bytes
  // We encode data as Uint8Array; protobuf Go side expects bytes.
  return {
    // @ts-expect-error — we mangle payload directly in handle
    Payload: { Chunk: { TransferId: transferId, Offset: offset, Data: new Uint8Array(data) } },
  };
}

/** Helper: parse the offset from a received Chunk. */
export function chunkOffset(c: rdeskv1.Chunk): number {
  // c.Offset is uint64; but JS numbers can hold 2^53 safely.
  return Number(c.Offset);
}
