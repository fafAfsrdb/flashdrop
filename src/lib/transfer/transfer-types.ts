export type TransferState =
  | "pending"
  | "accepted"
  | "rejected"
  | "transferring"
  | "paused"
  | "completed"
  | "cancelled"
  | "error";

export interface FileMetadata {
  transferId: string;
  filename: string;
  filesize: number;
  mimeType: string;
  lastModified: number;
  chunkCount: number;
  fileIndex: number;
  totalFiles: number;
}

export interface TransferRequest {
  transferId: string;
  files: FileMetadata[];
  totalSize: number;
  senderCode: string;
  createdAt: number;
}

export type TransferProtocolMessage =
  | { type: "TRANSFER_REQUEST"; transferId: string; files: FileMetadata[]; totalSize: number; senderCode: string; createdAt: number }
  | { type: "TRANSFER_ACCEPT"; transferId: string }
  | { type: "TRANSFER_REJECT"; transferId: string }
  | { type: "TRANSFER_START"; transferId: string }
  | { type: "TRANSFER_CHUNK_ACK"; transferId: string; fileId: string; chunkIndex: number; receivedSize: number; timestamp: number }
  | { type: "TRANSFER_COMPLETE"; transferId: string; totalBytes: number }
  | { type: "TRANSFER_CANCEL"; transferId: string; reason?: string }
  | { type: "TRANSFER_ERROR"; transferId: string; message: string }
  | { type: "TRANSFER_VERIFY"; transferId: string; fileId: string; sha256: string; totalBytes: number }
  | { type: "TRANSFER_VERIFY_RESULT"; transferId: string; fileId: string; match: boolean; expectedSha256: string }
  | { type: "RETRANSMIT_CHUNK"; transferId: string; fileId: string; chunkIndex: number };

export interface TransferProgress {
  transferId: string;
  fileIndex: number;
  totalFiles: number;
  currentFile: string;
  currentFileSize: number;
  transferredBytes: number;
  totalBytes: number;
  percentage: number;
  currentSpeed: number;
  averageSpeed: number;
  eta: number;
  state: TransferState;
  chunksCompleted: number;
  totalChunks: number;
  elapsedMs: number;
}

export interface SpeedSample {
  timestamp: number;
  bytes: number;
}

export interface IncomingTransfer {
  transferId: string;
  files: FileMetadata[];
  totalSize: number;
  senderCode: string;
  createdAt: number;
}

export interface TransferDebugInfo {
  currentChunk: number;
  lastAck: number;
  chunksInFlight: number;
  retransmissions: number;
  checksumFailures: number;
  verificationStatus: "none" | "pending" | "verified" | "mismatch";
}