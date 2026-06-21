"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { IncomingTransfer } from "@/lib/transfer/transfer-types";
import { formatFileSize } from "@/lib/transfer/file-metadata";

interface TransferRequestModalProps {
  request: IncomingTransfer | null;
  onAccept: (transferId: string) => void;
  onReject: (transferId: string) => void;
}

export default function TransferRequestModal({ request, onAccept, onReject }: TransferRequestModalProps) {
  return (
    <AnimatePresence>
      {request && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="bg-[#1c1c1e] border border-white/[0.1] rounded-2xl p-6 w-full max-w-sm shadow-2xl"
          >
            <div className="text-center mb-5">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0071e3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-white">Incoming Transfer</h3>
            </div>

            <div className="space-y-2 mb-5">
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Files</span>
                <span className="text-white/80">{request.files.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Total Size</span>
                <span className="text-white/80">{formatFileSize(request.totalSize)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">From</span>
                <span className="text-white/80 font-mono text-xs">{request.senderCode || "Peer"}</span>
              </div>
              {request.files.length <= 3 && request.files.map((f, i) => (
                <div key={i} className="flex justify-between text-sm pt-1 border-t border-white/[0.06]">
                  <span className="text-white/40 truncate max-w-[180px]">{f.filename}</span>
                  <span className="text-white/60 text-xs">{formatFileSize(f.filesize)}</span>
                </div>
              ))}
              {request.files.length > 3 && (
                <div className="text-xs text-white/30 text-center pt-1">
                  +{request.files.length - 3} more files
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => onReject(request.transferId)}
                className="flex-1 bg-white/[0.06] hover:bg-error/20 border border-white/[0.08] hover:border-error/30 text-white/70 hover:text-error font-medium rounded-xl py-2.5 text-sm transition-all duration-200"
              >
                Reject
              </button>
              <button
                onClick={() => onAccept(request.transferId)}
                className="flex-1 bg-accent hover:bg-accent-hover active:brightness-90 text-white font-medium rounded-xl py-2.5 text-sm transition-all duration-200"
              >
                Accept
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}