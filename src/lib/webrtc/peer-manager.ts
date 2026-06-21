import type { Socket } from "socket.io-client";
import { ConnectionStateManager } from "./connection-state";
import { DataChannelWrapper } from "./data-channel";
import { ICEManager } from "./ice-manager";
import type {
  PeerConnectionInfo,
  ConnectionState,
  DataChannelState,
  SignalingMessage,
  ReconnectConfig,
  ICEServerConfig,
} from "./webrtc-types";

const DEFAULT_RECONNECT: ReconnectConfig = {
  maxRetries: 5,
  baseDelayMs: 1000,
};

export interface PeerManagerConfig {
  myCode: string;
  peerCode: string;
  peerName: string;
  direction: "initiator" | "receiver";
  socket: Socket;
  onStateChange: (info: PeerConnectionInfo) => void;
  onError: (error: string) => void;
  onDataChannelReady: () => void;
}

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
  ];

  if (typeof window === "undefined") return servers;

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  const turnUsername = process.env.NEXT_PUBLIC_TURN_USERNAME;
  const turnPassword = process.env.NEXT_PUBLIC_TURN_PASSWORD;

  if (turnUrl) {
    const turnServer: RTCIceServer = { urls: turnUrl };
    if (turnUsername && turnPassword) {
      turnServer.username = turnUsername;
      turnServer.credential = turnPassword;
    }
    servers.push(turnServer);
  }

  return servers;
}

export class PeerManager {
  private config: PeerManagerConfig;
  private pc: RTCPeerConnection | null = null;
  private dataChannel: DataChannelWrapper;
  private iceManager: ICEManager;
  private stateManager: ConnectionStateManager;
  private reconnectAttempts = 0;
  private reconnectConfig: ReconnectConfig;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  constructor(config: PeerManagerConfig) {
    this.config = config;
    this.reconnectConfig = DEFAULT_RECONNECT;
    this.dataChannel = new DataChannelWrapper();
    this.iceManager = new ICEManager();
    this.stateManager = new ConnectionStateManager(
      config.onStateChange,
      config.peerName,
      config.peerCode,
      config.direction
    );
    this.setupSocketListeners();
    this.setupDataChannelCallbacks();
  }

  async start(): Promise<void> {
    if (this.destroyed) return;
    this.createPeerConnection();
    this.setupPCHandlers();

    if (this.config.direction === "initiator") {
      this.stateManager.setState("connecting");
      this.dataChannel.create(this.pc!);
      await this.createAndSendOffer();
    } else {
      this.stateManager.setState("connecting");
    }
  }

  get debugInfo() {
    return {
      iceConnectionState: this.pc?.iceConnectionState ?? ("new" as RTCIceConnectionState),
      iceGatheringState: this.pc?.iceGatheringState ?? ("new" as RTCIceGatheringState),
      signalingState: this.pc?.signalingState ?? ("stable" as RTCSignalingState),
      dataChannelState: this.dataChannel.state,
      candidateCount: this.iceManager.count,
      localDescriptionSet: this.pc?.localDescription !== null,
      remoteDescriptionSet: this.pc?.remoteDescription !== null,
      currentState: this.stateManager.state as ConnectionState,
      reconnectAttempts: this.reconnectAttempts,
      candidateType: this.stateManager.candidateType ?? null,
    };
  }

  sendData(data: ArrayBuffer | string): void {
    this.dataChannel.send(data);
  }

  setMessageHandler(handler: (data: ArrayBuffer | string) => void): void {
    this.dataChannel.setOnMessage(handler);
  }

  get dataChannelBufferedAmount(): number {
    return this.dataChannel.channel?.bufferedAmount ?? 0;
  }

  get dataChannelReadyState(): RTCDataChannelState | "" {
    return this.dataChannel.channel?.readyState ?? "";
  }

  disconnect(): void {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanupSocketListeners();
    this.dataChannel.close();
    this.iceManager.reset();
    this.cleanupPeerConnection();
    this.stateManager.reset();
  }

  private createPeerConnection(): void {
    this.pc = new RTCPeerConnection({ iceServers: getIceServers() });
  }

  private setupPCHandlers(): void {
    const pc = this.pc!;

    pc.oniceconnectionstatechange = () => {
      const iceState = pc.iceConnectionState;
      this.stateManager.setIceState(iceState);
      this.handleICEConnectionChange(iceState);
    };

    pc.onicegatheringstatechange = () => {
      this.stateManager.setGatheringState(pc.iceGatheringState);
    };

    pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (!event.candidate || !event.candidate.candidate) return;
      const c = event.candidate;
      const candidateInit: RTCIceCandidateInit = {
        candidate: c.candidate,
        sdpMid: c.sdpMid ?? undefined,
        sdpMLineIndex: c.sdpMLineIndex ?? undefined,
        usernameFragment: c.usernameFragment ?? undefined,
      };
      this.iceManager.addLocalCandidate(candidateInit);
      this.stateManager.incrementCandidates();
      this.sendSignal("signal:ice-candidate", {
        targetCode: this.config.peerCode,
        candidate: candidateInit,
      });
    };

    pc.ondatachannel = (event: RTCDataChannelEvent) => {
      this.dataChannel.attach(event.channel);
      this.stateManager.setDataChannelState("connecting");
    };

    pc.onconnectionstatechange = () => {
      const connState = pc.connectionState;
      if (connState === "connected") {
        this.stateManager.setState("connected");
        this.reconnectAttempts = 0;
        this.detectCandidateType();
      } else if (connState === "disconnected") {
        this.handleDisconnect("disconnected");
      } else if (connState === "failed") {
        this.handleDisconnect("failed");
      }
    };
  }

  private handleICEConnectionChange(iceState: RTCIceConnectionState): void {
    if (iceState === "connected" || iceState === "completed") {
      this.stateManager.setState("connected");
      this.reconnectAttempts = 0;
      this.detectCandidateType();
    } else if (iceState === "disconnected") {
      this.stateManager.setState("disconnected");
      this.attemptReconnect();
    } else if (iceState === "failed") {
      this.stateManager.setState("failed");
      this.attemptReconnect();
    }
  }

  private handleDisconnect(type: "disconnected" | "failed"): void {
    this.stateManager.setState(type);
    this.attemptReconnect();
  }

  private setupSocketListeners(): void {
    const socket = this.config.socket;

    if (this.config.direction === "receiver") {
      socket.on("signal:offer", (msg: SignalingMessage) => {
        if (msg.fromCode !== this.config.peerCode || this.destroyed) return;
        this.handleOffer(msg);
      });
    }

    if (this.config.direction === "initiator") {
      socket.on("signal:answer", (msg: SignalingMessage) => {
        if (msg.fromCode !== this.config.peerCode || this.destroyed) return;
        this.handleAnswer(msg);
      });
    }

    socket.on("signal:ice-candidate", (msg: SignalingMessage) => {
      if (msg.fromCode !== this.config.peerCode || this.destroyed) return;
      if (msg.candidate && this.pc) {
        this.iceManager.addRemoteCandidate(msg.candidate, this.pc);
      }
    });
  }

  private setupDataChannelCallbacks(): void {
    this.dataChannel.setOnStateChange((state: DataChannelState) => {
      this.stateManager.setDataChannelState(state);
      if (state === "open") {
        this.config.onDataChannelReady();
      }
    });

    this.dataChannel.setOnError(() => {
      this.config.onError("DataChannel encountered an error");
    });
  }

  private async createAndSendOffer(): Promise<void> {
    try {
      this.stateManager.setState("signaling");
      const offer = await this.pc!.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
      });
      await this.pc!.setLocalDescription(offer);
      this.stateManager.setLocalDescriptionSet(true);
      this.stateManager.setState("ice-gathering");

      this.sendSignal("signal:offer", {
        targetCode: this.config.peerCode,
        sdp: { type: offer.type, sdp: offer.sdp },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create offer";
      this.config.onError(message);
      this.stateManager.setState("failed");
    }
  }

  private async handleOffer(msg: SignalingMessage): Promise<void> {
    try {
      if (!msg.sdp) return;
      this.stateManager.setState("signaling");
      await this.pc!.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      this.stateManager.setRemoteDescriptionSet(true);
      this.iceManager.flushPendingCandidates(this.pc!);

      const answer = await this.pc!.createAnswer();
      await this.pc!.setLocalDescription(answer);
      this.stateManager.setLocalDescriptionSet(true);
      this.stateManager.setState("ice-gathering");

      this.sendSignal("signal:answer", {
        targetCode: this.config.peerCode,
        sdp: { type: answer.type, sdp: answer.sdp },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to handle offer";
      this.config.onError(message);
      this.stateManager.setState("failed");
    }
  }

  private async handleAnswer(msg: SignalingMessage): Promise<void> {
    try {
      if (!msg.sdp) return;
      await this.pc!.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      this.stateManager.setRemoteDescriptionSet(true);
      this.iceManager.flushPendingCandidates(this.pc!);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to handle answer";
      this.config.onError(message);
      this.stateManager.setState("failed");
    }
  }

  private sendSignal(
    event: string,
    payload: { targetCode: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ): void {
    this.config.socket.emit(event, {
      ...payload,
      fromCode: this.config.myCode,
    });
  }

  private async detectCandidateType(): Promise<void> {
    if (!this.pc) return;
    try {
      const stats = await this.pc.getStats();
      let candidateType: string | null = null;
      stats.forEach((report: unknown) => {
        const r = report as RTCStatsReport;
        if ((r as any).type === "candidate-pair" && (r as any).selected) {
          const localId = (r as any).localCandidateId;
          if (localId) {
            const local = stats.get(localId);
            if (local) {
              candidateType = (local as any).candidateType;
            }
          }
        }
      });
      if (candidateType) this.stateManager.setSelectedCandidatePair(candidateType);
    } catch {
      // getStats() may fail in some environments
    }
  }
  private attemptReconnect(): void {
    if (this.destroyed) return;

    if (this.reconnectAttempts >= this.reconnectConfig.maxRetries) {
      this.stateManager.setState("failed");
      this.config.onError("Max reconnection attempts reached");
      return;
    }

    this.reconnectAttempts++;
    this.stateManager.setState("reconnecting");

    const delay = this.reconnectConfig.baseDelayMs * Math.pow(2, this.reconnectAttempts - 1);

    this.reconnectTimer = setTimeout(() => {
      if (this.destroyed) return;
      this.cleanupPeerConnection();
      this.createPeerConnection();
      this.setupPCHandlers();

      if (this.config.direction === "initiator") {
        this.dataChannel.create(this.pc!);
        this.createAndSendOffer().catch(() => this.attemptReconnect());
      }
    }, delay);
  }

  private cleanupPeerConnection(): void {
    if (this.pc) {
      this.pc.oniceconnectionstatechange = null;
      this.pc.onicegatheringstatechange = null;
      this.pc.onicecandidate = null;
      this.pc.ondatachannel = null;
      this.pc.onconnectionstatechange = null;
      this.pc.close();
      this.pc = null;
    }
  }

  private cleanupSocketListeners(): void {
    const socket = this.config.socket;
    socket.off("signal:offer");
    socket.off("signal:answer");
    socket.off("signal:ice-candidate");
  }
}