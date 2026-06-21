"use client";

import type { TransferProgress } from "@/lib/transfer/transfer-types";
import { formatFileSize } from "@/lib/transfer/file-metadata";

interface TransferQueueViewProps {
  progress: TransferProgress | null;
}

export default function TransferQueueView({ progress }: TransferQueueViewProps) {
  if (!progress || progress.totalFiles <= 1) return null;

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-white/20">
          Queue
        </span>
        <span className="text-[10px] text-white/30">
          {progress.fileIndex + 1} / {progress.totalFiles}
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-white/30">Completed</span>
          <span className="text-white/50">{progress.fileIndex < progress.totalFiles ? progress.fileIndex : progress.totalFiles}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-white/30">Remaining</span>
          <span className="text-white/50">{progress.totalFiles - (progress.fileIndex + 1)}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-white/30">Total</span>
          <span className="text-white/50">{formatFileSize(progress.totalBytes)}</span>
        </div>
      </div>
    </div>
  );
}