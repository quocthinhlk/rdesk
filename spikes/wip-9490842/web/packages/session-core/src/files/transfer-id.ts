// Stable transfer id: SHA-256(name + size + lastModified) as hex string.
export async function computeTransferId(
  name: string,
  size: number,
  lastModified: number
): Promise<string> {
  const nameBuf = new TextEncoder().encode(name);
  const sizeBuf = new Uint8Array(8);
  new DataView(sizeBuf.buffer).setUint32(0, size & 0xffffffff);
  new DataView(sizeBuf.buffer).setUint32(4, (size >>> 32) & 0xffffffff);
  const tsBuf = new Uint8Array(8);
  new DataView(tsBuf.buffer).setInt32(0, lastModified & 0xffffffff, true);
  new DataView(tsBuf.buffer).setInt32(4, (lastModified >>> 31) & 0xffffffff, true);
  const combined = new Uint8Array(nameBuf.length + sizeBuf.length + tsBuf.length);
  combined.set(nameBuf, 0);
  combined.set(sizeBuf, nameBuf.length);
  combined.set(tsBuf, nameBuf.length + sizeBuf.length);
  const digest = await sha256Hex(combined.buffer as ArrayBuffer);
  // Return lowercase hex without '0x' prefix; split into 8-4-4-4-12 groups for UUIDv7? We keep raw hex.
  return digest.toString('hex');
}
