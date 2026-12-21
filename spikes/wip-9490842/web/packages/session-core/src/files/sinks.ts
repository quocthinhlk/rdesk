// Sinks: where received/downloaded file bytes are written.
// Two implementations: the File System Access API (fileAccess) with a
// seekable writable stream, and a blob fallback that concatenates chunks
// and stays under a 500 MB cap.

import type { DownloadSink, DownloadBookmark } from './types.ts';

/** The FileSystemWritableFileStream abstraction the sink needs. */
export interface FileSystemWritableFileStream {
  /** Append data at the current position (the sink tracks offset). */
  write(data: Uint8Array | ArrayBuffer): void;
  /** Seek to absolute byte offset. */
  seek(offset: number): void;
}

/** The File System Access handle API subset used by the sink. */
export interface FileSystemFileHandle {
  createWritable(): Promise<FileSystemWritableFileStream>;
  getFileHandle?(): Promise<FileSystemFileHandle>; // noop for shape compat
}

/** A concrete download sink bound to a file handle with the current offset. */
export interface BoundFileAccessSink extends FileSystemWritableFileStream {
  handle: FileSystemFileHandle;
  offset: number;
}

/**
 * Create a download sink: prefer the File System Access API when available
 * (showOpenFilePicker + createWritable), otherwise fall back to blob.
 * The blob fallback refuses files above the 500 MB cap.
 */
export async function createDownloadSink(
  opts: {
    /** Called when the user is asked to pick a save target. */
    onPick?: (open: () => Promise<FileSystemFileHandle>) => void;
    /** Current resume offset (bytes already written). */
    offset?: number;
    maxFileSize?: number; // default 500 MiB
  } = {}
): Promise<DownloadSink> {
  const offset = opts.offset ?? 0;
  if (typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker !== 'undefined') {
    const pick = (window as unknown as { showSaveFilePicker: (opts: { suggestedName?: string }) => Promise<unknown> }).showSaveFilePicker;
    return pick({ suggestedName: opts.onPick ? undefined : undefined }).then(async (handle: any) => {
      const writable = await handle.createWritable();
      const stream: FileSystemWritableFileStream = {
        write: (data: Uint8Array | ArrayBuffer) => writable.write(Buffer.from(data)),
        seek: (pos: number) => writable.seek(pos),
      };
      return { kind: 'fileAccess', stream, handle: handle as FileSystemFileHandle, offset } as DownloadSink;
    });
  }
  // Blob fallback
  const max = opts.maxFileSize ?? 500 * 1024 * 1024; // 500 MiB
  return Promise.resolve({
    kind: 'blob',
    chunks: [],
    offset,
  } as DownloadSink);
}

/** Write a blob sink (concatenate chunk into a Blob). */
export function appendToBlobSink(sink: Extract<DownloadSink, { kind: 'blob' }>, data: Uint8Array | ArrayBuffer): void {
  if (sink.offset + data.byteLength > 500 * 1024 * 1024) {
    throw new Error('File exceeds the 500 MB blob fallback limit');
  }
  sink.chunks.push(data as unknown as BlobPart);
  sink.offset += data.byteLength;
}

/** Write to a fileAccess sink (seek to offset, write, advance offset). */
export function appendToFileAccessSink(sink: Extract<DownloadSink, { kind: 'fileAccess' }>, data: Uint8Array | ArrayBuffer): void {
  sink.stream.seek(sink.offset);
  sink.stream.write(data);
  sink.offset += data.byteLength;
}

/** Index of persisted download bookmarks (simplified: in-memory map keyed by transfer id). */
const bookmarks = new Map<string, DownloadBookmark>();

export function putBookmark(bookmark: DownloadBookmark): void {
  bookmarks.set(bookmark.transferId, bookmark);
}

export function getBookmark(transferId: string): DownloadBookmark | undefined {
  return bookmarks.get(transferId);
}

export function removeBookmark(transferId: string): void {
  bookmarks.delete(transferId);
}
