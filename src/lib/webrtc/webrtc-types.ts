export type ConnectionState =
  | "idle"
  | "connecting"
  | "signaling"
  | "ice-gathering"
  | "connected"
  | "disconnected"
  | "failed"
  | "reconnecting";

export type DataChannelState = "connecting" | "open" | "closing" | "closed";

export interface ICEServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface PeerConnectionInfo {
  state: ConnectionState;
  iceState: RTCIceConnectionState;
  gatheringState: RTCIceGatheringState;
  dataChannelState: DataChannelState;
  peerName: string;
  peerCode: string;
  direction: "initiator" | "receiver";
  connectedAt: number | null;
  candidateCount: number;
  localDescriptionSet: boolean;
  remoteDescriptionSet: boolean;
  selectedCandidatePair: string | null;
}

export interface DebugInfo {
  iceConnectionState: RTCIceConnectionState;
  iceGatheringState: RTCIceGatheringState;
  signalingState: RTCSignalingState;
  dataChannelState: DataChannelState;
  candidateCount: number;
  localDescriptionSet: boolean;
  remoteDescriptionSet: boolean;
  currentState: ConnectionState;
  reconnectAttempts: number;
  candidateType: string | null;
}

export interface SignalingMessage {
  targetCode: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  fromCode: string;
  peerName?: string;
}

export interface ReconnectConfig {
  maxRetries: number;
  baseDelayMs: number;
}

export function determineConnectionQuality(info: PeerConnectionInfo): "excellent" | "good" | "fair" | "poor" {
  if (info.state === "connected" && info.gatheringState === "complete") {
    return "excellent";
  }
  if (info.state === "connected") {
    return "good";
  }
  if (info.state === "signaling" || info.state === "ice-gathering" || info.state === "connecting") {
    return "fair";
  }
  return "poor";
}

export function determineSignalStatus(info: PeerConnectionInfo): "stable" | "unstable" | "lost" {
  if (info.state === "connected") return "stable";
  if (info.state === "reconnecting") return "unstable";
  if (info.state === "disconnected" || info.state === "failed") return "lost";
  return "unstable";
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export function getConnectionTypeLabel(pair: string | null): string {
  if (!pair) return "Unknown";
  if (pair.includes("host")) return "Host";
  if (pair.includes("srflx")) return "Server Reflexive";
  if (pair.includes("prflx")) return "Peer Reflexive";
  if (pair.includes("relay")) return "Relay (TURN)";
  return "Unknown";
}