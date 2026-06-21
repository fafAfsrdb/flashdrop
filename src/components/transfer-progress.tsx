"use client";

import { motion } from "framer-motion";
import type { TransferProgress } from "@/lib/transfer/transfer-types";
import { formatFileSize, formatSpeed, formatEta } from "@/lib/transfer/file-metadata";

interface TransferProgressProps {
  progress: TransferProgress | null;
  verificationStatus?: "none" | "pending" | "verified" | "mismatch";
}

export default function TransferProgressView({ progress, verificationStatus }: TransferProgressProps) {
  if (!progress) return null;

  const isVerifying = verificationStatus === "pending";
  const isComplete = progress.state === "completed" && !isVerifying;

  if (isComplete) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="bg-white/[0.05] backdrop-blur-xl border border-success/20 rounded-2xl p-6 text-center"
      >
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 15, stiffness: 200, delay: 0.1 }}
          className="w-14 h-14 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-3"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#30d158" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </motion.div>
        <h3 className="text-base font-semibold text-white mb-3">Transfer Complete</h3>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-white/40">Average Speed</span><span className="text-white/80">{formatSpeed(progress.averageSpeed)}</span></div>
          <div className="flex justify-between"><span className="text-white/40">Duration</span><span className="text-white/80">{formatEta(progress.elapsedMs / 1000)}</span></div>
          <div className="flex justify-between"><span className="text-white/40">Data Sent</span><span className="text-white/80">{formatFileSize(progress.totalBytes)}</span></div>
        </div>
      </motion.div>
    );
  }

  if (isVerifying) {
    return (
      <div className="bg-white/[0.05] backdrop-blur-xl border border-accent/30 rounded-2xl p-6 text-center">
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1.5, repeat: Infinity }}
          className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-3"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0071e3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        </motion.div>
        <h3 className="text-sm font-semibold text-white/80 mb-1">Verifying file integrity...</h3>
        <p className="text-xs text-white/30">Calculating SHA-256 checksum</p>
      </div>
    );
  }

  return (
    <div className="bg-white/[0.05] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6">
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium text-white/80 truncate max-w-[70%]">{progress.currentFile}</span>
          <span className="text-xs text-white/40">{formatFileSize(progress.currentFileSize)}</span>
        </div>
        {progress.totalFiles > 1 && (
          <span className="text-xs text-white/30">File {progress.fileIndex + 1} of {progress.totalFiles}</span>
        )}
      </div>
      <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden mb-3">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(progress.percentage, 100)}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="h-full rounded-full bg-accent"
        />
      </div>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between"><span className="text-white/40">Progress</span><span className="text-white/80">{progress.percentage.toFixed(1)}%</span></div>
        <div className="flex justify-between"><span className="text-white/40">Speed</span><span className="text-white/80">{formatSpeed(progress.currentSpeed)}</span></div>
        <div className="flex justify-between"><span className="text-white/40">Transferred</span><span className="text-white/80">{formatFileSize(progress.transferredBytes)} / {formatFileSize(progress.totalBytes)}</span></div>
        <div className="flex justify-between"><span className="text-white/40">ETA</span><span className="text-white/80">{formatEta(progress.eta)}</span></div>
        {progress.totalFiles > 1 && (
          <div className="flex justify-between"><span className="text-white/40">Remaining</span><span className="text-white/80">{progress.totalFiles - (progress.fileIndex + 1)} files</span></div>
        )}
      </div>
    </div>
  );
}