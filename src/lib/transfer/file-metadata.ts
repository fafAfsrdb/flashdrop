import type { FileMetadata } from "./transfer-types";

export function generateTransferId(): string {
  return `tf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildFileMetadata(
  file: File,
  fileIndex: number,
  totalFiles: number,
  transferId: string,
  chunkSize: number
): FileMetadata {
  return {
    transferId,
    filename: file.name,
    filesize: file.size,
    mimeType: file.type || "application/octet-stream",
    lastModified: file.lastModified,
    chunkCount: Math.ceil(file.size / chunkSize),
    fileIndex,
    totalFiles,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

export function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  return `${(bytesPerSecond / (1024 * 1024)).toFixed(2)} MB/s`;
}

export function formatEta(seconds: number): string {
  if (seconds < 0 || !isFinite(seconds)) return "\u2014";
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.ceil(seconds % 60)}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function totalSizeFromFiles(files: FileMetadata[]): number {
  return files.reduce((sum, f) => sum + f.filesize, 0);
}