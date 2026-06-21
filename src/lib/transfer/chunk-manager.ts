export const CHUNK_SIZE = 256 * 1024;

export class ChunkManager {
  private file: File | null = null;
  private fileSize = 0;

  setFile(file: File): void {
    this.file = file;
    this.fileSize = file.size;
  }

  get chunkCount(): number {
    if (!this.file) return 0;
    return Math.ceil(this.fileSize / CHUNK_SIZE);
  }

  readChunkByIndex(index: number): Promise<ArrayBuffer | null> {
    if (!this.file) return Promise.resolve(null);
    const start = index * CHUNK_SIZE;
    if (start >= this.fileSize) return Promise.resolve(null);
    const end = Math.min(start + CHUNK_SIZE, this.fileSize);
    return this.file.slice(start, end).arrayBuffer();
  }

  readAllAsBuffer(): Promise<ArrayBuffer> {
    if (!this.file) return Promise.resolve(new ArrayBuffer(0));
    return this.file.arrayBuffer();
  }

  reset(): void {
    this.file = null;
    this.fileSize = 0;
  }
}