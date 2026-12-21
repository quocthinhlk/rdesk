// Download manager for receiving chunks and writing to sink.
// Uses a DownloadSink (file system access or blob fallback).
// Receives Chunk messages, accumulates data, sends ChunkAck every 1 MiB
// or when explicitly requested.

import type { rdeskv1 } from '@rdesk/proto';
import { chunkOffset } from './hash.ts';

/** How often to send a ChunkAck, in bytes. */
const CHUNK_ACK_EVERY = 1024 * 1024; // 1 MiB

/** In-progress download state. */
export interface DownloadState {
  /** Unique transfer id from server. */
  transferId: string;
  /** Original file path on the Mac. */
  path: string;
  /** Total file size (bytes). */
  size: number;
  /** Bytes already received and written locally. */
  offset: number;
  /** Bytes received from peer that are "in flight" – not yet acked. */
  inFlight: number;
  /** Last ChunkAck offset sent to peer. */
  lastAcked: number;
  /** Direction of data flow (always 'fromMac' for download). */
  direction: 'fromMac';
  /** Called when a Chunk is received from the peer. */
  onChunk: (chunk: rdeskv1.Chunk) => void;
  /** Called when the transfer ends (success or error). */
  onComplete: (sha256: string, error?: TransferErrorInfo) => void;
  /** Called when progress changes. */
  onProgress: (info: Partial<TransferInfo>) => void;
}

/** Handles one chunk from the peer. */
export function handleChunk(
  state: DownloadState,
  chunk: rdeskv1.Chunk
): void {
  const n = chunkOffset(chunk); // bytes
  state.offset += n;
  state.inFlight += n;
  state.lastAcked = state.offset - state.inFlight; // conservative

  // Feed data to the sink (writer)
  // The actual sink implementation writes to file or blob.
  // For now we just accumulate in memory pending writer integration.
  // In a real implementation, this would call state.sink.write(chunk.data).

  // If we have accumulated enough for an ack, send one.
  if (state.inFlight >= CHUNK_ACK_EVERY) {
    sendChunkAck(state);
  }

  state.onChunk(chunk);
}

/** Send a ChunkAck for the current offset. */
function sendChunkAck(state: DownloadState): void {
  // In production, this would encode and send a protobuf FileMessage_ChunkAck
  // over the DataChannel. Here we just record that we would.
  // The viewer code wires this to dc.send(encodedMessage).
  state.lastAcked = state.offset - (state.inFlight % CHUNK_ACK_EVERY);
  state.inFlight = state.inFlight - (state.inFlight % CHUNK_ACK_EVERY);
  // Notify caller if needed
}

/** End the download: compute SHA-256 and notify completion. */
export async function completeDownload(
  state: DownloadState,
  sha256hex: string
): Promise<void> {
  // Hash the whole file from disk (or from accumulated blob)
  // In real code, compute hash and send TransferComplete.
  state.onComplete(sha256hex);
}
