// Module registry for the file transfer subsystem (P16+P17).
// Exports types and helper functions used by the viewer and macOS agent.

export { TransferDirection, TransferStatus, TransferErrorInfo, TransferInfo, TransferEvents } from './types.ts';
export { computeTransferId } from './transfer-id.ts';
export { sha256Hex } from './hash.ts';
export { DownloadSink, DownloadBookmark } from './types.ts';
export { handleUploadChunk, UploadState, UploadReady, completeUpload } from './upload.ts';
export { createDownloadSink, appendToBlobSink, appendToFileAccessSink, putBookmark, getBookmark, removeBookmark } from './sinks.ts';
export type { SessionStats, QualityLevel, computeQuality, ConnectionPath, ConnectionType } from '../stats.ts';
export type { RemoteSessionState, RemoteSessionEndReason, RemoteSessionConnection, RemoteSessionOptions, RemoteSessionEvents } from '../types.ts';

// TransferManager orchestrates a single file transfer (upload or download).
// It monitors flow-control (bufferedAmount), sends ChunkAck, handles resume,
// and emits progress events.

export type TransferManagerEvents = {
  change: void;
  progress: { id: string; bytesDone: number; bytesAcked: number; speedBps: number; etaMs: number | null };
  done: { id: string; status: TransferStatus; sha256hex?: string };
  error: { id: string; code: string; message: string };
};

export class TransferManager {
  /** Create a new TransferManager for a given transfer id and direction. */
  constructor(opts: {
    id: string; // transfer_id
    direction: TransferDirection;
    name: string;
    size: number;
    /** Optional initial offset for resume. */
    offset?: number;
    /** Called when a chunk is ready to be sent/received. */
    onChunk: (chunk: { transferId: string; offset: number; data: ArrayBuffer }) => void;
    /** Called when transfer completes or fails. */
    onComplete: (status: TransferStatus, sha256hex?: string, error?: Error) => void;
    /** Called on progress update. */
    onProgress?: (info: Partial<TransferInfo>) => void;
  }) { }

  /** Pause the transfer (e.g. backpressure). */
  pause(): void { }

  /** Resume the transfer after pause. */
  resume(): void { }

  /** Cancel the transfer. */
  cancel(): void { }
}

// Exported factory helpers for the viewer side.

export function createDownloadTransfer(
  state: { transferId: string; name: string; size: number; offset: number; sink: DownloadSink; onChunk: (c: rdeskv1.Chunk) => void; onComplete: (sha256: string, error?: Error) => void; onProgress: (info: Partial<TransferInfo>) => void }
): TransferManager { return new TransferManager({ id: state.transferId, direction: 'download', name: state.name, size: state.size, onChunk: state.onChunk, onComplete: state.onComplete, onProgress: state.onProgress }); }

export function createUploadTransfer(
  state: { transferId: string; name: string; size: number; offset: number; onChunk: (c: rdeskv1.Chunk) => void; onComplete: (sha256: string, error?: Error) => void; onProgress: (info: Partial<TransferInfo>) => void }
): TransferManager { return new TransferManager({ id: state.transferId, direction: 'upload', name: state.name, size: state.size, onChunk: state.onChunk, onComplete: state.onComplete, onProgress: state.onProgress }); }