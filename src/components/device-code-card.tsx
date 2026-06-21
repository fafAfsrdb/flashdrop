"use client";

import { useState } from "react";

interface DeviceCodeCardProps {
  code: string | null;
  isConnected: boolean;
}

export default function DeviceCodeCard({ code, isConnected }: DeviceCodeCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (code) {
      try {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard not available
      }
    }
  };

  if (!code) {
    return (
      <div className="bg-white/[0.05] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-8 text-center">
        <div className="animate-pulse space-y-4">
          <div className="flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
            <span className="text-xs font-medium text-white/40 uppercase tracking-wider">
              Connecting...
            </span>
          </div>
          <div className="h-16 bg-white/[0.04] rounded-lg mx-auto max-w-[200px]" />
        </div>
      </div>
    );
  }

  const codeParts = [code.slice(0, 3), code.slice(3, 6)];

  return (
    <div className="bg-white/[0.05] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-8 transition-all duration-300 hover:border-white/[0.12]">
      <div className="text-center space-y-5">
        <div className="flex items-center justify-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? "bg-success shadow-lg shadow-success/30" : "bg-warning animate-pulse"
            }`}
          />
          <span className="text-xs font-medium text-white/40 uppercase tracking-wider">
            {isConnected ? "Online" : "Connecting..."}
          </span>
        </div>

        <div
          className="flex items-center justify-center gap-2 sm:gap-3 select-all cursor-pointer"
          onClick={handleCopy}
          title="Click to copy"
        >
          <span className="text-4xl sm:text-5xl font-bold tracking-[0.15em] sm:tracking-[0.2em] text-white tabular-nums">
            {codeParts[0]}
          </span>
          <span className="text-4xl sm:text-5xl font-light text-white/20 select-none">·</span>
          <span className="text-4xl sm:text-5xl font-bold tracking-[0.15em] sm:tracking-[0.2em] text-white tabular-nums">
            {codeParts[1]}
          </span>
        </div>

        <p className="text-xs text-white/30">Your device code — share this to receive files</p>

        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] active:bg-white/[0.16] text-xs font-medium text-white/60 hover:text-white/80 transition-all duration-200"
        >
          {copied ? (
            <span className="flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Copied!
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy Code
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
