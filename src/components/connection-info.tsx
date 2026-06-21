"use client";

import { useEffect, useState } from "react";
import type { PeerConnectionInfo } from "@/lib/webrtc/webrtc-types";
import {
  determineConnectionQuality,
  determineSignalStatus,
  formatDuration,
  getConnectionTypeLabel,
} from "@/lib/webrtc/webrtc-types";

interface ConnectionInfoProps {
  info: PeerConnectionInfo;
  onDisconnect: () => void;
}

function stateLabel(state: string): string {
  const labels: Record<string, string> = {
    connecting: "Connecting...",
    signaling: "Signaling...",
    "ice-gathering": "Exchanging routes...",
    connected: "Connected",
    disconnected: "Disconnected",
    failed: "Failed",
    reconnecting: "Reconnecting...",
  };
  return labels[state] ?? state;
}

function stateColor(state: string): string {
  if (state === "connected") return "text-success";
  if (state === "reconnecting" || state === "signaling" || state === "ice-gathering" || state === "connecting") return "text-warning";
  return "text-error";
}

function dotColor(state: string): string {
  if (state === "connected") return "bg-success shadow-lg shadow-success/30";
  if (state === "reconnecting" || state === "signaling" || state === "ice-gathering" || state === "connecting") return "bg-warning animate-pulse";
  return "bg-error";
}

function qualityColor(q: string): string {
  if (q === "excellent") return "text-success";
  if (q === "good") return "text-[#64d2ff]";
  if (q === "fair") return "text-warning";
  return "text-error";
}

function signalColor(s: string): string {
  if (s === "stable") return "text-success";
  if (s === "unstable") return "text-warning";
  return "text-error";
}

export default function ConnectionInfo({ info, onDisconnect }: ConnectionInfoProps) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (info.state !== "connected") return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [info.state]);

  const quality = determineConnectionQuality(info);
  const signalStatus = determineSignalStatus(info);
  const connectedTime = info.connectedAt
    ? formatDuration(now - info.connectedAt)
    : "—";

  return (
    <div className="bg-white/[0.05] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 transition-all duration-300">
      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <span className="relative flex h-2.5 w-2.5">
          {info.state === "connected" && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-40" />
          )}
          <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${dotColor(info.state)}`} />
        </span>
        <span className={`text-xs font-semibold uppercase tracking-wider ${stateColor(info.state)}`}>
          {stateLabel(info.state)}
        </span>
      </div>

      {/* Connection details */}
      <div className="space-y-3">
        <Row label="Connection" value={quality} valueClass={qualityColor(quality)} />
        <Row label="Signal" value={signalStatus} valueClass={signalColor(signalStatus)} />
        <Row label="Peer" value={info.peerName} />
        <Row label="Code" value={info.peerCode} mono />
        <Row label="Type" value={getConnectionTypeLabel(info.selectedCandidatePair)} />
        <Row label="Time" value={connectedTime} />

        {info.state === "reconnecting" && (
          <div className="text-[11px] text-warning/70 text-center bg-warning/10 rounded-lg px-3 py-2 mt-2">
            Reconnecting...
          </div>
        )}

        {info.state === "failed" && (
          <div className="text-[11px] text-error/70 text-center bg-error/10 rounded-lg px-3 py-2 mt-2">
            Connection lost
          </div>
        )}
      </div>

      <button
        onClick={onDisconnect}
        className="w-full mt-4 bg-white/[0.06] hover:bg-error/20 border border-white/[0.08] hover:border-error/30 text-white/70 hover:text-error font-medium rounded-xl py-2.5 text-sm transition-all duration-200"
      >
        Disconnect
      </button>
    </div>
  );
}

function Row({
  label,
  value,
  valueClass,
  mono,
}: {
  label: string;
  value: string;
  valueClass?: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-white/40">{label}</span>
      <span
        className={`text-sm font-medium ${valueClass ?? "text-white/80"} ${mono ? "font-mono tracking-wider" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}