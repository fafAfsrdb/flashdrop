export const WINDOW_SIZE = 32;
export const RETRANSMIT_TIMEOUT = 5000;
export const MAX_RETRIES = 3;

export interface PendingChunk {
  chunkIndex: number;
  data: ArrayBuffer;
  sha256: string;
  retries: number;
  timer: ReturnType<typeof setTimeout> | null;
  sentAt: number;
}

export class SlidingWindow {
  private pending = new Map<number, PendingChunk>();
  private baseIndex = 0;
  private nextIndex = 0;
  private maxIndex: number;
  private _retransmitCount = 0;

  constructor(totalChunks: number) {
    this.maxIndex = totalChunks - 1;
  }

  get isComplete(): boolean {
    return this.baseIndex > this.maxIndex;
  }

  get chunksInFlight(): number {
    return this.pending.size;
  }

  get canSend(): boolean {
    return this.chunksInFlight < WINDOW_SIZE && this.nextIndex <= this.maxIndex;
  }

  get nextChunkToSend(): number | null {
    return this.canSend ? this.nextIndex : null;
  }

  get lastAckedChunk(): number {
    return this.baseIndex - 1;
  }

  get highestAckedChunk(): number {
    let highest = this.baseIndex - 1;
    for (const i of this.pending.keys()) {
      if (i - 1 > highest) highest = i - 1;
    }
    return Math.max(highest, this.baseIndex - 1);
  }

  get currentSendingChunk(): number {
    return this.nextIndex > 0 ? this.nextIndex - 1 : 0;
  }

  get retransmitCount(): number {
    return this._retransmitCount;
  }

  getPending(chunkIndex: number): PendingChunk | undefined {
    return this.pending.get(chunkIndex);
  }

  sendChunk(chunkIndex: number, chunk: PendingChunk): void {
    this.pending.set(chunkIndex, chunk);
    this.nextIndex = chunkIndex + 1;
  }

  ackChunk(chunkIndex: number): PendingChunk | undefined {
    const chunk = this.pending.get(chunkIndex);
    if (chunk) {
      if (chunk.timer) clearTimeout(chunk.timer);
      this.pending.delete(chunkIndex);
      while (!this.pending.has(this.baseIndex) && this.baseIndex <= this.maxIndex) {
        this.baseIndex++;
      }
    }
    return chunk;
  }

  ackedByteCount: number = 0;

  getAckedByteCount(): number {
    return this.ackedByteCount;
  }

  incrementRetransmit(): void {
    this._retransmitCount++;
  }

  reset(): void {
    for (const chunk of this.pending.values()) {
      if (chunk.timer) clearTimeout(chunk.timer);
    }
    this.pending.clear();
    this.baseIndex = 0;
    this.nextIndex = 0;
    this._retransmitCount = 0;
    this.ackedByteCount = 0;
  }
}