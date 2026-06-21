"use client";

import { useEffect, useState } from "react";
import type { DebugInfo } from "@/lib/webrtc/webrtc-types";
import type { TransferDebugInfo } from "@/lib/transfer/transfer-types";

interface DebugPanelProps {
  debugInfo: DebugInfo | null;
  transferDebug?: TransferDebugInfo | null;
}

function Row({ label, value }: { label: string; value: string | number | boolean }) {
  const display = typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
  return (
    <div className="flex justify-between items-center py-0.5">
      <span className="text-[11px] text-white/30">{label}</span>
      <span className="text-[11px] font-mono text-white/50">{display}</span>
    </div>
  );
}

export default function DebugPanel({ debugInfo, transferDebug }: DebugPanelProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (debugInfo) setVisible(true);
  }, [debugInfo]);

  if (!visible || !debugInfo) return null;

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 space-y-3">
      {/* WebRTC metrics */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-white/20">鈺?WebRTC</span>
          <button onClick={() => setVisible(false)} className="text-[10px] text-white/20 hover:text-white/40 transition-colors">Hide</button>
        </div>
        <div className="space-y-0.5">
          <Row label="ICE State" value={debugInfo.iceConnectionState} />
          <Row label="Conn State" value={debugInfo.currentState} />
          <Row label="Gathering" value={debugInfo.iceGatheringState} />
          <Row label="Signaling" value={debugInfo.signalingState} />
          <Row label="DC State" value={debugInfo.dataChannelState} />
          <Row label="Candidates" value={debugInfo.candidateCount} />
          <Row label="Local Desc" value={debugInfo.localDescriptionSet} />
          <Row label="Remote Desc" value={debugInfo.remoteDescriptionSet} />
          <Row label="Reconnects" value={debugInfo.reconnectAttempts} />`n            <Row label="Candidate" value={debugInfo.candidateType ?? "n/a"} />
        </div>
      </div>

      {/* Transfer metrics */}
      {transferDebug && (
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-white/20 mb-2">鈺?Transfer</div>
          <div className="space-y-0.5">
            <Row label="Current Chunk" value={transferDebug.currentChunk} />
            <Row label="Last ACK" value={transferDebug.lastAck} />
            <Row label="In Flight" value={transferDebug.chunksInFlight} />
            <Row label="Retransmits" value={transferDebug.retransmissions} />
            <Row label="Checksum Fail" value={transferDebug.checksumFailures} />
            <Row label="Verification" value={transferDebug.verificationStatus} />
          </div>
        </div>
      )}
    </div>
  );
}