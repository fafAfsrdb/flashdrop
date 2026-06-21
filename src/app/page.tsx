"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { io, Socket } from "socket.io-client";
import DeviceCodeCard from "@/components/device-code-card";
import ConnectionPanel from "@/components/connection-panel";
import ConnectionInfo from "@/components/connection-info";
import DebugPanel from "@/components/debug-panel";
import FilePicker from "@/components/file-picker";
import Dropzone from "@/components/dropzone";
import TransferRequestModal from "@/components/transfer-request-modal";
import TransferProgressView from "@/components/transfer-progress";
import TransferQueueView from "@/components/transfer-queue";
import { PeerManager } from "@/lib/webrtc";
import { TransferManager } from "@/lib/transfer";
import type { PeerConnectionInfo, DebugInfo } from "@/lib/webrtc/webrtc-types";
import type { IncomingTransfer, TransferProgress, TransferDebugInfo } from "@/lib/transfer/transfer-types";

interface SocketConnection {
  peerCode: string;
  peerName: string;
  direction: "initiator" | "receiver";
}

function generateDeviceName(): string {
  const adjectives = [
    "Swift", "Neon", "Nova", "Echo", "Lunar", "Solar", "Coral", "Apex",
    "Pixel", "Nimbus", "Void", "Flux", "Zen", "Arc", "Orbit", "Prism",
  ];
  const nouns = [
    "Beam", "Drop", "Flash", "Wave", "Spark", "Node", "Link",
    "Pulse", "Dash", "Sync", "Ripple", "Fiber", "Relay", "Vortex",
  ];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 9999);
  return `${adj}${noun}${num}`;
}

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const [deviceName] = useState(generateDeviceName);
  const [connection, setConnection] = useState<SocketConnection | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signalConnected, setSignalConnected] = useState(false);
  const [connInfo, setConnInfo] = useState<PeerConnectionInfo | null>(null);
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null);

  // Transfer state
  const [incomingRequest, setIncomingRequest] = useState<IncomingTransfer | null>(null);
  const [transferProgress, setTransferProgress] = useState<TransferProgress | null>(null);
  const [, setTick] = useState(0);
  const [transferDebug, setTransferDebug] = useState<TransferDebugInfo | null>(null);

  const peerManagerRef = useRef<PeerManager | null>(null);
  const transferManagerRef = useRef<TransferManager | null>(null);

  // Tick every second while transfer is active to update elapsed time
  useEffect(() => {
    if (!transferProgress || transferProgress.state !== "transferring") return;
    const interval = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, [transferProgress?.state, transferProgress?.transferId]);

  const cleanupPeerManager = useCallback(() => {
    if (transferManagerRef.current) {
      transferManagerRef.current.disconnect();
      transferManagerRef.current = null;
    }
    if (peerManagerRef.current) {
      peerManagerRef.current.disconnect();
      peerManagerRef.current = null;
    }
    setConnInfo(null);
    setDebugInfo(null);
    setTransferProgress(null);
    setIncomingRequest(null);
  }, []);

  useEffect(() => {
    const s = io(process.env.NEXT_PUBLIC_SIGNAL_SERVER || process.env.NEXT_PUBLIC_SIGNAL_URL || "http://localhost:3001", {
      transports: ["websocket", "polling"],
    });

    s.on("connect", () => {
      setSignalConnected(true);
      s.emit("register", deviceName);
    });

    s.on("disconnect", () => {
      setSignalConnected(false);
      cleanupPeerManager();
    });

    s.on("registered", (data: { code: string; deviceName: string }) => {
      setDeviceCode(data.code);
    });

    s.on(
      "connection-established",
      (data: {
        peerCode: string;
        peerName: string;
        yourCode: string;
        direction: "initiator" | "receiver";
      }) => {
        cleanupPeerManager();
        setIsConnected(true);
        setConnection({
          peerCode: data.peerCode,
          peerName: data.peerName,
          direction: data.direction,
        });
        setError(null);

        const pm = new PeerManager({
          myCode: data.yourCode,
          peerCode: data.peerCode,
          peerName: data.peerName,
          direction: data.direction,
          socket: s,
          onStateChange: (info: PeerConnectionInfo) => {
            setConnInfo(info);
            if (process.env.NODE_ENV === "development") {
              setDebugInfo(pm.debugInfo);
            }
          },
          onError: (err: string) => {
            setError(err);
          },
          onDataChannelReady: () => {
            const pmRef = peerManagerRef.current;
            if (!pmRef) return;

            const tm = new TransferManager();
            tm.setCallbacks({
              onIncomingRequest: (req: IncomingTransfer) => {
                setIncomingRequest(req);
              },
              onProgress: (prog: TransferProgress) => {
                setTransferProgress(prog);
              },
              onComplete: () => {
                setTransferProgress((prev) =>
                  prev ? { ...prev, state: "completed" as const } : prev
                );
              },
              onError: (_id: string, msg: string) => {
                setError(msg);
              },
              onCancel: () => {
                setTransferProgress(null);
              },
            });
            tm.setDataChannelHooks(
              (data: ArrayBuffer | string) => pmRef.sendData(data),
              () => pmRef.dataChannelBufferedAmount,
              (handler: (data: ArrayBuffer | string) => void) =>
                pmRef.setMessageHandler(handler)
            );
            transferManagerRef.current = tm;
          },
        });

        peerManagerRef.current = pm;
        pm.start().catch((err: Error) => {
          setError(err.message || "Failed to start WebRTC");
        });
      }
    );

    s.on("peer-disconnected", () => {
      cleanupPeerManager();
      setIsConnected(false);
      setConnection(null);
    });

    s.on("connection-error", (data: { message: string }) => {
      setError(data.message);
    });

    setSocket(s);

    return () => {
      cleanupPeerManager();
      s.removeAllListeners();
      s.disconnect();
    };
  }, [deviceName, cleanupPeerManager]);

  const handleConnect = useCallback(
    (targetCode: string) => {
      if (socket?.connected) {
        setError(null);
        socket.emit("connect-by-code", { targetCode, deviceName });
      }
    },
    [socket, deviceName]
  );

  const handleDisconnect = useCallback(() => {
    if (socket?.connected) {
      socket.emit("disconnect-peer");
    }
    cleanupPeerManager();
    setIsConnected(false);
    setConnection(null);
  }, [socket, cleanupPeerManager]);

  const handleFilesSelected = useCallback(
    (files: File[]) => {
      const tm = transferManagerRef.current;
      if (tm && deviceCode) {
        tm.sendFiles(files, deviceCode);
      }
    },
    [deviceCode]
  );

  const handleAcceptTransfer = useCallback((transferId: string) => {
    transferManagerRef.current?.acceptTransfer(transferId);
    setIncomingRequest(null);
  }, []);

  const handleRejectTransfer = useCallback((transferId: string) => {
    transferManagerRef.current?.rejectTransfer(transferId);
    setIncomingRequest(null);
  }, []);

  const isDev = process.env.NODE_ENV === "development";

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-sm sm:max-w-md mx-auto space-y-5 sm:space-y-6">
        {/* Header */}
        <header className="text-center space-y-1">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">FlashDrop</h1>
          <p className="text-xs sm:text-sm text-white/30">Drop files instantly between devices</p>
        </header>

        {/* Device Code Card */}
        <DeviceCodeCard code={deviceCode} isConnected={signalConnected} />

        {/* Connection Panel or WebRTC Connection Info + Transfer UI */}
        {!isConnected ? (
          <ConnectionPanel onConnect={handleConnect} error={error} onClearError={() => setError(null)} />
        ) : connInfo ? (
          <>
            <ConnectionInfo info={connInfo} onDisconnect={handleDisconnect} />

            {/* File selection when not transferring */}
            {!transferProgress && (
              <>
                <Dropzone onFilesDropped={handleFilesSelected} disabled={false} />
                <FilePicker onFilesSelected={handleFilesSelected} disabled={false} />
              </>
            )}

            {/* Transfer progress when active */}
            {transferProgress && (
              <>
                <TransferProgressView progress={transferProgress} verificationStatus={transferDebug?.verificationStatus} />
                {transferProgress.totalFiles > 1 && (
                  <TransferQueueView progress={transferProgress} />
                )}
              </>
            )}

            {/* Debug panel in dev */}
            {isDev && <DebugPanel debugInfo={debugInfo} transferDebug={transferDebug} />}
          </>
        ) : connection ? (
          <div className="bg-white/[0.05] backdrop-blur-xl border border-warning/20 rounded-2xl p-6 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
              <span className="text-xs font-semibold text-warning uppercase tracking-wider">
                Initializing WebRTC...
              </span>
            </div>
            <p className="text-xs text-white/30">Establishing secure connection</p>
          </div>
        ) : null}

        {/* Footer credit */}
        <footer className="text-center">
          <p className="text-[10px] text-white/[0.15] tracking-wide uppercase">Phase 3 鐠?P2P Transfer</p>
        </footer>
      </div>

      {/* Transfer Request Modal Overlay */}
      <TransferRequestModal
        request={incomingRequest}
        onAccept={handleAcceptTransfer}
        onReject={handleRejectTransfer}
      />
    </main>
  );
}