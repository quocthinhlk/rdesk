// Types for the file transfer package (P16). Framework-free: no React import (ADR-0008).
//
// A transfer moves bytes over the `file` DataChannel of one session, chunk by chunk, with resume.

/** Direction of a transfer, from the viewer's point of view. */
export type TransferDirection = 'upload' | 'download';

/** Lifecycle of one transfer. */
export type TransferStatus =
  | 'queued'
  | 'starting'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface TransferErrorInfo {
  code: string;
  message: string;
}

export interface TransferInfo {
  id: string; // transfer_id on the wire
  direction: TransferDirection;
  name: string;
  size: number; // bytes, 0 unknown
  directionLabel: 'toMac' | 'fromMac';
  status: TransferStatus;
  /** Bytes written locally / received locally, depending on direction. */
  bytesDone: number;
  /** Bytes confirmed by the peer (ChunkAck/UploadReady offset). */
  bytesAcked: number;
  /** Speed of the last interval, bytes per second. */
  speedBps: number;
  etaMs: number | null;
  error: TransferErrorInfo | null;
  startedAt: number | null;
}

export type TransferEvents = {
  change: void;
  done: { id: string; status: TransferStatus };
};

/** A file sink for downloads: what the browser writes received bytes to. */
export type DownloadSink =
  | { kind: 'fileAccess'; stream: FileSystemWritableFileStream; handle: FileSystemFileHandle; offset: number }
  | { kind: 'blob'; chunks: BlobPart[]; offset: number };

/** Metadata persisted with a download resume bookmark (IndexedDB). */
export interface DownloadBookmark {
  transferId: string;
  name: string;
  size: number;
  /** Bytes already written to the handle. */
  offset: number;
  handle: FileSystemFileHandle;
  createdAt: number;
}
