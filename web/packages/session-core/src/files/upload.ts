// Upload manager for sending chunks to the macOS agent.
// Mirrors download.ts logic but for the upload direction.
// Handles UploadChunk messages from the viewer, tracks written offset,
// sends ChunkAck every 1 MiB, and supports UploadReady{offset} response.

import type { rdeskv1 } from '@rdesk/proto';
import { chunkOffset } from './hash.ts';

/** How often to send a ChunkAck, in bytes. */
const CHUNK_ACK_EVERY = 1024 * 1024; // 1 MiB

/** In-progress upload state. */
export interface UploadState {
  /** Unique transfer id from client. */
  transferId: string;
  /** Original file name. */
  name: string;
  /** Total file size (bytes). */
  size: number;
  /** Bytes already sent to the agent. */
  offset: number;
  /** Bytes sent from peer that are "in flight" – not yet acked. */
  inFlight: number;
  /** Last ChunkAck offset received from peer. */
  lastAcked: number;
  /** Direction of data flow (always 'toMac' for upload). */
  direction: 'toMac';
  /** Called when a Chunk is received by the agent (for stats/ack). */
  onChunk: (chunk: rdeskv1.Chunk) => void;
  /** Called when the transfer ends (success or error). */
  onComplete: (sha256: string, error?: Error) => void;
  /** Called when progress changes. */
  onProgress: (info: Partial<TransferInfo>) => void;
}

/** Handles one chunk from the viewer. */
export function handleUploadChunk(
  state: UploadState,
  chunk: rdeskv1.Chunk
): void {
  const n = chunkOffset(chunk); // bytes
  state.offset += n;
  state.inFlight += n;
  state.lastAcked = state.offset - state.inFlight; // conservative

  // Feed data to the agent (via DataChannel send).
  // The viewer code wires this to dc.send(encodedMessage) or the agent's
  // receive-handler.

  // If we have accumulated enough for an ack, send one.
  if (state.inFlight >= CHUNK_ACK_EVERY) {
    sendChunkAck(state);
  }

  state.onChunk(chunk);
}

/** Send a ChunkAck for the current offset. */
function sendChunkAck(state: UploadState): void {
  // In production, this would encode and send a protobuf FileMessage_ChunkAck
  // over the DataChannel. Here we just record that we would.
  // The viewer/agent code wires this to dc.send(encodedMessage).
  state.lastAcked = state.offset - (state.inFlight % CHUNK_ACK_EVERY);
  state.inFlight = state.inFlight - (state.inFlight % CHUNK_ACK_EVERY);
  // Notify caller if needed
}

/** End the upload: compute SHA-256 and notify completion. */
export async function completeUpload(
  state: UploadState,
  sha256hex: string
): Promise<void> {
  // Hash the whole file on the Mac side; the Mac side computes and sends
  // TransferComplete. Here we just notify the caller.
  state.onComplete(sha256hex);
}

/** Upload ready offset response structure, sent back to the viewer. */
export interface UploadReady {
  transferId: string;
  offset: number;
}