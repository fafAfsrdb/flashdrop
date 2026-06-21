import type { SpeedSample } from "./transfer-types";

const WINDOW_SIZE = 5000;

export class SpeedCalculator {
  private samples: SpeedSample[] = [];
  private totalBytes = 0;
  private startTime = 0;
  private running = false;

  start(): void {
    this.startTime = Date.now();
    this.samples = [{ timestamp: this.startTime, bytes: 0 }];
    this.totalBytes = 0;
    this.running = true;
  }

  recordBytes(bytes: number): void {
    if (!this.running) return;
    const now = Date.now();
    this.totalBytes += bytes;
    this.samples.push({ timestamp: now, bytes: this.totalBytes });
    const cutoff = now - WINDOW_SIZE;
    this.samples = this.samples.filter((s) => s.timestamp >= cutoff);
  }

  get currentSpeed(): number {
    if (this.samples.length < 2) return 0;
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const elapsed = (last.timestamp - first.timestamp) / 1000;
    if (elapsed <= 0) return 0;
    return (last.bytes - first.bytes) / elapsed;
  }

  get averageSpeed(): number {
    const elapsed = (Date.now() - this.startTime) / 1000;
    if (elapsed <= 0) return 0;
    return this.totalBytes / elapsed;
  }

  get totalTransferred(): number {
    return this.totalBytes;
  }

  get elapsedMs(): number {
    return Date.now() - this.startTime;
  }

  etaForRemaining(remainingBytes: number): number {
    const speed = this.currentSpeed || this.averageSpeed || 1;
    return remainingBytes / speed;
  }

  formatSpeed(bytesPerSecond: number): string {
    if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
    if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
    return `${(bytesPerSecond / (1024 * 1024)).toFixed(2)} MB/s`;
  }

  formatEta(seconds: number): string {
    if (seconds < 0 || !isFinite(seconds)) return "\u2014";
    if (seconds < 60) return `${Math.ceil(seconds)}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.ceil(seconds % 60)}s`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  }

  reset(): void {
    this.samples = [];
    this.totalBytes = 0;
    this.startTime = 0;
    this.running = false;
  }
}