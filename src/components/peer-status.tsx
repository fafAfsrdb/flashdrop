"use client";

interface PeerStatusProps {
  peerName: string;
  peerCode: string;
  direction: "initiator" | "receiver";
  onDisconnect: () => void;
}

export default function PeerStatus({ peerName, peerCode, direction, onDisconnect }: PeerStatusProps) {
  return (
    <div className="bg-white/[0.05] backdrop-blur-xl border border-success/20 rounded-2xl p-6 transition-all duration-300">
      <div className="flex items-center gap-2 mb-4">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-40" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-success shadow-lg shadow-success/30" />
        </span>
        <span className="text-xs font-medium text-success uppercase tracking-wider">Connected</span>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-white/40">Device</span>
          <span className="text-sm font-medium text-white">{peerName}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-white/40">Code</span>
          <span className="text-sm font-mono text-white/80 tracking-wider">{peerCode}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-white/40">Role</span>
          <span className="text-sm text-white/60 capitalize">{direction}</span>
        </div>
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
