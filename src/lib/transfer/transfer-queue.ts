import type { FileMetadata } from "./transfer-types";

export interface QueueItem {
  file: File;
  metadata: FileMetadata;
  progress: { chunksCompleted: number; bytesTransferred: number };
  state: "pending" | "transferring" | "completed" | "error";
}

export class TransferQueue {
  private items: QueueItem[] = [];
  private currentIndex = -1;

  get items_(): readonly QueueItem[] {
    return this.items;
  }

  get currentItem(): QueueItem | null {
    return this.currentIndex >= 0 && this.currentIndex < this.items.length
      ? this.items[this.currentIndex]
      : null;
  }

  get totalFiles(): number {
    return this.items.length;
  }

  get completedFiles(): number {
    return this.items.filter((i) => i.state === "completed").length;
  }

  get totalBytes(): number {
    return this.items.reduce((sum, i) => sum + i.metadata.filesize, 0);
  }

  get transferredBytes(): number {
    return this.items.reduce((sum, i) => sum + i.progress.bytesTransferred, 0);
  }

  get isComplete(): boolean {
    return this.items.every((i) => i.state === "completed");
  }

  loadFiles(files: File[], metadataList: FileMetadata[]): void {
    this.items = files.map((file, index) => ({
      file,
      metadata: metadataList[index],
      progress: { chunksCompleted: 0, bytesTransferred: 0 },
      state: "pending" as const,
    }));
    this.currentIndex = 0;
  }

  startNextFile(): QueueItem | null {
    if (this.currentIndex < 0 || this.currentIndex >= this.items.length) return null;
    const item = this.items[this.currentIndex];
    item.state = "transferring";
    return item;
  }

  completeCurrentFile(): void {
    if (this.currentItem) this.currentItem.state = "completed";
    this.currentIndex++;
  }

  failCurrentFile(): void {
    if (this.currentItem) this.currentItem.state = "error";
  }

  updateProgress(chunksCompleted: number, bytesTransferred: number): void {
    if (this.currentItem) {
      this.currentItem.progress.chunksCompleted = chunksCompleted;
      this.currentItem.progress.bytesTransferred = bytesTransferred;
    }
  }

  reset(): void {
    this.items = [];
    this.currentIndex = -1;
  }
}