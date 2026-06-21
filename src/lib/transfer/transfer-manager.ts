import { ChunkManager, CHUNK_SIZE } from "./chunk-manager";
import { SpeedCalculator } from "./speed-calculator";
import { TransferQueue } from "./transfer-queue";
import { SlidingWindow, WINDOW_SIZE, RETRANSMIT_TIMEOUT, MAX_RETRIES } from "./sliding-window";
import { encodeChunkPacket, decodeChunkPacket } from "./chunk-header";
import { sha256, sha256File, sha256Blob } from "./checksum";
import { buildFileMetadata, generateTransferId, totalSizeFromFiles } from "./file-metadata";
import type {
  FileMetadata,
  TransferProtocolMessage,
  TransferProgress,
  TransferState,
  IncomingTransfer,
  TransferDebugInfo,
} from "./transfer-types";

export const BUFFER_THRESHOLD = 8 * 1024 * 1024;

export interface TransferCallbacks {
  onProgress?: (progress: TransferProgress) => void;
  onIncomingRequest?: (request: IncomingTransfer) => void;
  onComplete?: (transferId: string) => void;
  onError?: (transferId: string, message: string) => void;
  onCancel?: (transferId: string) => void;
  onDebugUpdate?: (debug: TransferDebugInfo) => void;
}

type SendDataFn = (data: ArrayBuffer | string) => void;
type SetHandlerFn = (handler: (data: ArrayBuffer | string) => void) => void;

export class TransferManager {
  private chunkManager = new ChunkManager();
  private speedCalculator = new SpeedCalculator();
  private queue = new TransferQueue();
  private callbacks: TransferCallbacks = {};
  private transferId: string | null = null;
  private state: TransferState = "pending";
  private active = false;
  private sendDataFn: SendDataFn | null = null;
  private setHandlerFn: SetHandlerFn | null = null;
  private incomingFileMetadata: FileMetadata[] = [];
  private senderCode = "";
  private destroyed = false;

  private currentWindow: SlidingWindow | null = null;
  private currentFileId: string | null = null;
  private currentFileHash: string | null = null;
  private receiveChunks = new Map<string, Map<number, ArrayBuffer>>();
  private receivedFileIds: string[] = [];
  private _checksumFailures = 0;
  private verificationStatus: "none" | "pending" | "verified" | "mismatch" = "none";
  private pendingVerifyResolve: ((match: boolean) => void) | null = null;

  setCallbacks(cb: TransferCallbacks): void {
    this.callbacks = cb;
  }

  setDataChannelHooks(send: SendDataFn, _getBufferAmount: () => number, setMsgHandler: SetHandlerFn): void {
    this.sendDataFn = send;
    this.setHandlerFn = setMsgHandler;

    setMsgHandler((data: ArrayBuffer | string) => {
      if (typeof data === "string") {
        try {
          const msg: TransferProtocolMessage = JSON.parse(data);
          this.handleProtocolMessage(msg);
        } catch {
          this.callbacks.onError?.("", "Invalid message received");
        }
      } else if (data instanceof ArrayBuffer) {
        this.handleChunkData(data);
      }
    });
  }

  sendFiles(files: File[], senderCode: string = ""): void {
    if (!this.sendDataFn || this.active || this.destroyed) return;
    const transferId = generateTransferId();
    this.transferId = transferId;
    const metadataList = files.map((f, i) => buildFileMetadata(f, i, files.length, transferId, CHUNK_SIZE));
    this.queue.loadFiles(files, metadataList);
    this.sendJson({ type: "TRANSFER_REQUEST", transferId, files: metadataList, totalSize: totalSizeFromFiles(metadataList), senderCode, createdAt: Date.now() });
    this.state = "pending";
  }

  acceptTransfer(transferId: string): void {
    if (this.destroyed) return;
    this.transferId = transferId;
    this.state = "accepted";
    this.sendJson({ type: "TRANSFER_ACCEPT", transferId });
  }

  rejectTransfer(transferId: string): void {
    if (this.destroyed) return;
    this.sendJson({ type: "TRANSFER_REJECT", transferId });
    this.state = "rejected";
    this.cleanup();
  }

  cancelTransfer(transferId: string, reason?: string): void {
    if (this.destroyed) return;
    this.sendJson({ type: "TRANSFER_CANCEL", transferId, reason });
    this.state = "cancelled";
    this.callbacks.onCancel?.(transferId);
    this.cleanup();
  }

  disconnect(): void {
    this.destroyed = true;
    this.active = false;
    this.cleanup();
  }

  private sendJson(msg: TransferProtocolMessage): void {
    this.sendDataFn?.(JSON.stringify(msg));
  }

  private handleProtocolMessage(msg: TransferProtocolMessage): void {
    if (this.destroyed) return;

    switch (msg.type) {
      case "TRANSFER_REQUEST": {
        this.incomingFileMetadata = msg.files;
        this.senderCode = msg.senderCode;
        this.callbacks.onIncomingRequest?.({
          transferId: msg.transferId,
          files: msg.files,
          totalSize: msg.totalSize,
          senderCode: msg.senderCode,
          createdAt: msg.createdAt,
        });
        break;
      }
      case "TRANSFER_ACCEPT": {
        if (msg.transferId !== this.transferId) return;
        this.state = "accepted";
        this.startTransfer().catch(() => {});
        break;
      }
      case "TRANSFER_REJECT": {
        if (msg.transferId !== this.transferId) return;
        this.state = "rejected";
        this.callbacks.onError?.(msg.transferId, "Transfer rejected by peer");
        this.cleanup();
        break;
      }
      case "TRANSFER_START": {
        if (msg.transferId !== this.transferId) return;
        this.state = "transferring";
        this.speedCalculator.start();
        break;
      }
      case "TRANSFER_CHUNK_ACK": {
        if (msg.transferId !== this.transferId) return;
        this.handleAck(msg.chunkIndex);
        break;
      }
      case "TRANSFER_COMPLETE": {
        if (this.pendingVerifyResolve) {
          this.pendingVerifyResolve(false);
          this.pendingVerifyResolve = null;
        }
        this.state = "completed";
        this.callbacks.onComplete?.(msg.transferId);
        this.cleanup();
        break;
      }
      case "TRANSFER_CANCEL": {
        this.state = "cancelled";
        this.callbacks.onCancel?.(msg.transferId);
        this.cleanup();
        break;
      }
      case "TRANSFER_ERROR": {
        this.state = "error";
        this.callbacks.onError?.(msg.transferId, msg.message);
        this.cleanup();
        break;
      }
      case "TRANSFER_VERIFY": {
        this.handleVerify(msg.transferId, msg.fileId, msg.sha256).catch(() => {});
        break;
      }
      case "TRANSFER_VERIFY_RESULT": {
        if (msg.transferId !== this.transferId) return;
        if (this.pendingVerifyResolve) {
          this.pendingVerifyResolve(msg.match);
          this.pendingVerifyResolve = null;
        }
        break;
      }
      case "RETRANSMIT_CHUNK": {
        if (msg.transferId !== this.transferId) return;
        this.retransmitChunk(msg.fileId, msg.chunkIndex);
        break;
      }
    }
  }

  private handleChunkData(data: ArrayBuffer): void {
    if (this.destroyed) return;

    let packet;
    try {
      packet = decodeChunkPacket(data);
    } catch {
      return;
    }

    const { header, data: chunkData } = packet;

    if (header.transferId !== this.transferId && this.transferId !== null) return;

    if (header.transferId !== this.transferId) {
      this.transferId = header.transferId;
    }

    sha256(chunkData).then((computedHash) => {
      if (computedHash !== header.sha256) {
        this._checksumFailures++;
        this.emitDebugUpdate();
        return;
      }

      this.speedCalculator.recordBytes(chunkData.byteLength);

      let fileChunks = this.receiveChunks.get(header.fileId);
      if (!fileChunks) {
        fileChunks = new Map();
        this.receiveChunks.set(header.fileId, fileChunks);
        this.receivedFileIds.push(header.fileId);
      }
      fileChunks.set(header.chunkIndex, chunkData);

      this.sendJson({
        type: "TRANSFER_CHUNK_ACK",
        transferId: header.transferId,
        fileId: header.fileId,
        chunkIndex: header.chunkIndex,
        receivedSize: chunkData.byteLength,
        timestamp: Date.now(),
      });

      const totalBytes = this.receiveChunks.size > 0
        ? Array.from(this.receiveChunks.values())
            .reduce((s, m) => s + Array.from(m.values()).reduce((s2, c) => s2 + c.byteLength, 0), 0)
        : 0;

      this.callbacks.onProgress?.({
        transferId: header.transferId,
        fileIndex: 0,
        totalFiles: this.incomingFileMetadata.length || 1,
        currentFile: "",
        currentFileSize: 0,
        transferredBytes: totalBytes,
        totalBytes: this.incomingFileMetadata.length > 0
          ? this.incomingFileMetadata.reduce((s, m) => s + m.filesize, 0)
          : totalBytes,
        percentage: 0,
        currentSpeed: this.speedCalculator.currentSpeed,
        averageSpeed: this.speedCalculator.averageSpeed,
        elapsedMs: this.speedCalculator.elapsedMs,
        eta: this.speedCalculator.etaForRemaining(1),
        state: "transferring",
        chunksCompleted: fileChunks.size,
        totalChunks: 0,
      });

      this.emitDebugUpdate();
    }).catch(() => {});
  }

  private handleAck(chunkIndex: number): void {
    const w = this.currentWindow;
    if (!w) return;
    const chunk = w.ackChunk(chunkIndex);
    if (chunk) {
      w.ackedByteCount += chunk.data.byteLength;
    }
    this.emitDebugUpdate();
  }

  private async handleVerify(transferId: string, fileId: string, expectedSha256: string): Promise<void> {
    const fileChunks = this.receiveChunks.get(fileId);
    if (!fileChunks) {
      this.sendJson({ type: "TRANSFER_VERIFY_RESULT", transferId, fileId, match: false, expectedSha256 });
      return;
    }

    this.verificationStatus = "pending";
    this.emitDebugUpdate();

    const sortedIndices = Array.from(fileChunks.keys()).sort((a, b) => a - b);
    const chunks = sortedIndices.map((i) => fileChunks.get(i)!);
    const blob = new Blob(chunks);

    try {
      const actualHash = await sha256Blob(blob);
      const match = actualHash === expectedSha256;

      this.verificationStatus = match ? "verified" : "mismatch";
      this.emitDebugUpdate();

      this.sendJson({ type: "TRANSFER_VERIFY_RESULT", transferId, fileId, match, expectedSha256 });

      if (match) {
        this.assembleFile(fileId, sortedIndices);
        this.sendJson({ type: "TRANSFER_COMPLETE", transferId, totalBytes: sortedIndices.reduce((s, i) => s + fileChunks.get(i)!.byteLength, 0) });
      } else {
        this.callbacks.onError?.(transferId, "File verification failed: checksum mismatch");
        this.state = "error";
      }
    } catch {
      this.sendJson({ type: "TRANSFER_VERIFY_RESULT", transferId, fileId, match: false, expectedSha256 });
      this.callbacks.onError?.(transferId, "File verification failed");
      this.state = "error";
    }
  }

  private retransmitChunk(fileId: string, chunkIndex: number): void {
    const w = this.currentWindow;
    if (!w) return;
    const pending = w.getPending(chunkIndex);
    if (!pending) return;
    pending.retries++;
    w.incrementRetransmit();
    const packet = encodeChunkPacket({
      header: {
        transferId: this.transferId!,
        fileId,
        chunkIndex,
        totalChunks: 0,
        offset: chunkIndex * CHUNK_SIZE,
        chunkSize: pending.data.byteLength,
        timestamp: Date.now(),
        sha256: pending.sha256,
      },
      data: pending.data,
    });
    this.sendDataFn?.(packet);
    this.restartTimer(pending, chunkIndex);
    this.emitDebugUpdate();
  }

  private startRetransmitTimer(w: SlidingWindow, chunkIndex: number): void {
    const pending = w.getPending(chunkIndex);
    if (!pending) return;
    pending.timer = setTimeout(() => {
      if (this.destroyed || this.state === "cancelled" || this.state === "error") return;
      if (pending.retries >= MAX_RETRIES) {
        this.callbacks.onError?.(this.transferId!, `Chunk ${chunkIndex} failed after ${MAX_RETRIES} retries`);
        this.state = "error";
        return;
      }
      pending.retries++;
      w.incrementRetransmit();
      const packet = encodeChunkPacket({
        header: {
          transferId: this.transferId!,
          fileId: this.currentFileId!,
          chunkIndex,
          totalChunks: 0,
          offset: chunkIndex * CHUNK_SIZE,
          chunkSize: pending.data.byteLength,
          timestamp: Date.now(),
          sha256: pending.sha256,
        },
        data: pending.data,
      });
      this.sendDataFn?.(packet);
      this.restartTimer(pending, chunkIndex);
      this.emitDebugUpdate();
    }, RETRANSMIT_TIMEOUT);
    this.emitDebugUpdate();
  }

  private restartTimer(pending: { timer: ReturnType<typeof setTimeout> | null }, chunkIndex: number): void {
    if (pending.timer) clearTimeout(pending.timer);
    const w = this.currentWindow;
    if (!w) return;
    this.startRetransmitTimer(w, chunkIndex);
  }

  private assembleFile(fileId: string, sortedIndices: number[]): void {
    const fileChunks = this.receiveChunks.get(fileId);
    if (!fileChunks) return;
    const chunks = sortedIndices.map((i) => fileChunks.get(i)!);
    const blob = new Blob(chunks);

    const metaIndex = this.receivedFileIds.indexOf(fileId);
    const meta = this.incomingFileMetadata[metaIndex];
    const filename = meta?.filename ?? `file-${fileId}`;

    this.downloadBlob(blob, filename);
    this.receiveChunks.delete(fileId);
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  private async startTransfer(): Promise<void> {
    this.active = true;
    this.state = "transferring";
    this.speedCalculator.start();
    this.sendJson({ type: "TRANSFER_START", transferId: this.transferId! });

    let currentFile = this.queue.startNextFile();
    while (currentFile) {
      const fileId = `${this.transferId}-${currentFile.metadata.fileIndex}`;
      this.currentFileId = fileId;
      const fileHash = await sha256File(currentFile.file);
      this.currentFileHash = fileHash;
      this.currentWindow = new SlidingWindow(currentFile.metadata.chunkCount);

      await this.sendFileWithWindow(currentFile.file, currentFile.metadata, fileId, fileHash);

      this.currentWindow = null;
      this.queue.completeCurrentFile();
      this.queue.updateProgress(currentFile.metadata.chunkCount, currentFile.metadata.filesize);
      currentFile = this.queue.startNextFile();
    }

    this.state = "completed";
    this.active = false;
    this.callbacks.onComplete?.(this.transferId!);

    const finalProgress: TransferProgress = {
      transferId: this.transferId!,
      fileIndex: 0,
      totalFiles: this.queue.totalFiles,
      currentFile: "",
      currentFileSize: 0,
      transferredBytes: this.queue.totalBytes,
      totalBytes: this.queue.totalBytes,
      percentage: 100,
      currentSpeed: this.speedCalculator.currentSpeed,
      averageSpeed: this.speedCalculator.averageSpeed,
      elapsedMs: this.speedCalculator.elapsedMs,
      eta: 0,
      state: "completed",
      chunksCompleted: 0,
      totalChunks: 0,
    };
    this.callbacks.onProgress?.(finalProgress);
    this.cleanup();
  }

  private async sendFileWithWindow(file: File, metadata: FileMetadata, fileId: string, fileHash: string): Promise<void> {
    this.chunkManager.setFile(file);
    const totalChunks = metadata.chunkCount;
    const window = new SlidingWindow(totalChunks);
    this.currentWindow = window;

    while (!window.isComplete && this.state !== "cancelled" && this.state !== "error") {
      while (window.canSend) {
        const ci = window.nextChunkToSend;
        if (ci === null) break;

        const chunkData = await this.chunkManager.readChunkByIndex(ci);
        if (!chunkData) break;

        const chunkHash = await sha256(chunkData);
        const offset = ci * CHUNK_SIZE;

        this.sendDataFn!(encodeChunkPacket({
          header: {
            transferId: this.transferId!,
            fileId,
            chunkIndex: ci,
            totalChunks,
            offset,
            chunkSize: chunkData.byteLength,
            timestamp: Date.now(),
            sha256: chunkHash,
          },
          data: chunkData,
        }));

        window.sendChunk(ci, {
          chunkIndex: ci,
          data: chunkData,
          sha256: chunkHash,
          retries: 0,
          timer: null,
          sentAt: Date.now(),
        });

        this.startRetransmitTimer(window, ci);
      }

      const acked = window.getAckedByteCount();
      const total = metadata.filesize;

      this.speedCalculator.recordBytes(0);

      this.callbacks.onProgress?.({
        transferId: this.transferId!,
        fileIndex: metadata.fileIndex,
        totalFiles: metadata.totalFiles,
        currentFile: metadata.filename,
        currentFileSize: metadata.filesize,
        transferredBytes: acked,
        totalBytes: total,
        percentage: total > 0 ? (acked / total) * 100 : 0,
        currentSpeed: this.speedCalculator.currentSpeed,
        averageSpeed: this.speedCalculator.averageSpeed,
        elapsedMs: this.speedCalculator.elapsedMs,
        eta: this.speedCalculator.etaForRemaining(total - acked),
        state: "transferring",
        chunksCompleted: window.lastAckedChunk + 1,
        totalChunks,
      });

      this.emitDebugUpdate();

      await this.sleep(30);
    }

    if (this.state === "cancelled" || this.state === "error") return;

    this.verificationStatus = "pending";
    this.emitDebugUpdate();

    this.sendJson({ type: "TRANSFER_VERIFY", transferId: this.transferId!, fileId, sha256: fileHash, totalBytes: metadata.filesize });

    const matchResult = await new Promise<boolean>((resolve) => {
      this.pendingVerifyResolve = resolve;
      setTimeout(() => { if (this.pendingVerifyResolve) { this.pendingVerifyResolve(false); this.pendingVerifyResolve = null; } }, 30000);
    });

    if (!matchResult) {
      this.callbacks.onError?.(this.transferId!, "File verification failed or timed out");
      this.state = "error";
      return;
    }

    this.verificationStatus = "verified";
    this.emitDebugUpdate();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private emitDebugUpdate(): void {
    const w = this.currentWindow;
    this.callbacks.onDebugUpdate?.({
      currentChunk: w?.currentSendingChunk ?? 0,
      lastAck: w?.lastAckedChunk ?? -1,
      chunksInFlight: w?.chunksInFlight ?? 0,
      retransmissions: w?.retransmitCount ?? 0,
      checksumFailures: this._checksumFailures,
      verificationStatus: this.verificationStatus,
    });
  }

  private cleanup(): void {
    if (this.currentWindow) {
      this.currentWindow.reset();
      this.currentWindow = null;
    }
    this.chunkManager.reset();
    this.speedCalculator.reset();
    this.queue.reset();
    this.receiveChunks.clear();
    this.receivedFileIds = [];
    this.incomingFileMetadata = [];
    this.currentFileHash = null;
    this._checksumFailures = 0;
    this.verificationStatus = "none";
    this.pendingVerifyResolve = null;
    this.active = false;
  }
}