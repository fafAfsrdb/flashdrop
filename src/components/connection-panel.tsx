"use client";

import { useState, FormEvent } from "react";

interface ConnectionPanelProps {
  onConnect: (code: string) => void;
  error: string | null;
  onClearError: () => void;
}

export default function ConnectionPanel({ onConnect, error, onClearError }: ConnectionPanelProps) {
  const [inputCode, setInputCode] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.replace(/\s/g, "");
    if (cleaned.length === 6 && /^\d{6}$/.test(cleaned)) {
      onConnect(cleaned);
    }
  };

  const handleInputChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setInputCode(digits);
    if (error) onClearError();
  };

  const displayValue =
    inputCode.length > 3
      ? `${inputCode.slice(0, 3)} ${inputCode.slice(3)}`
      : inputCode;

  return (
    <div className="bg-white/[0.05] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 transition-all duration-300 hover:border-white/[0.12]">
      <h2 className="text-sm font-semibold text-white/80 mb-4">Connect to Device</h2>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="000 000"
            value={displayValue}
            onChange={(e) => handleInputChange(e.target.value.replace(/\s/g, ""))}
            className="w-full bg-white/[0.06] border border-white/[0.1] rounded-xl px-4 py-3 text-center text-2xl font-bold tracking-[0.15em] text-white placeholder-white/20 outline-none focus:border-accent focus:ring-1 focus:ring-accent/50 transition-all duration-200 tabular-nums"
          />
        </div>

        {error && (
          <div className="text-xs text-error text-center bg-error/10 rounded-lg px-3 py-2 animate-in fade-in">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={inputCode.length !== 6}
          className="w-full bg-accent hover:bg-accent-hover active:brightness-90 disabled:bg-white/[0.08] disabled:text-white/20 text-white font-medium rounded-xl py-3 text-sm transition-all duration-200 disabled:cursor-not-allowed"
        >
          Connect
        </button>
      </form>
    </div>
  );
}
