import type { ConnectionState, PeerConnectionInfo, DataChannelState } from "./webrtc-types";

export class ConnectionStateManager {
  private _state: ConnectionState = "idle";
  private _iceState: RTCIceConnectionState = "new";
  private _gatheringState: RTCIceGatheringState = "new";
  private _dataChannelState: DataChannelState = "connecting";
  private _connectedAt: number | null = null;
  private _candidateCount = 0;
  private _localDescSet = false;
  private _remoteDescSet = false;
  private _selectedCandidatePair: string | null = null;

  private readonly onStateChange: (info: PeerConnectionInfo) => void;
  private readonly peerName: string;
  private readonly peerCode: string;
  private readonly direction: "initiator" | "receiver";

  constructor(
    onStateChange: (info: PeerConnectionInfo) => void,
    peerName: string,
    peerCode: string,
    direction: "initiator" | "receiver"
  ) {
    this.onStateChange = onStateChange;
    this.peerName = peerName;
    this.peerCode = peerCode;
    this.direction = direction;
  }

  get state(): ConnectionState {
    return this._state;
  }

  get connectedAt(): number | null {
    return this._connectedAt;
  }

  get candidateType(): string | null {
    return this._selectedCandidatePair;
  }

  private emit(): void {
    this.onStateChange({
      state: this._state,
      iceState: this._iceState,
      gatheringState: this._gatheringState,
      dataChannelState: this._dataChannelState,
      peerName: this.peerName,
      peerCode: this.peerCode,
      direction: this.direction,
      connectedAt: this._connectedAt,
      candidateCount: this._candidateCount,
      localDescriptionSet: this._localDescSet,
      remoteDescriptionSet: this._remoteDescSet,
      selectedCandidatePair: this._selectedCandidatePair,
    });
  }

  setState(s: ConnectionState): void {
    if (this._state === s) return;
    this._state = s;
    if (s === "connected" && this._connectedAt === null) {
      this._connectedAt = Date.now();
    }
    if (s === "disconnected" || s === "failed" || s === "idle") {
      this._connectedAt = null;
    }
    this.emit();
  }

  setIceState(s: RTCIceConnectionState): void {
    if (this._iceState === s) return;
    this._iceState = s;
    this.emit();
  }

  setGatheringState(s: RTCIceGatheringState): void {
    if (this._gatheringState === s) return;
    this._gatheringState = s;
    this.emit();
  }

  setDataChannelState(s: DataChannelState): void {
    if (this._dataChannelState === s) return;
    this._dataChannelState = s;
    this.emit();
  }

  incrementCandidates(): void {
    this._candidateCount++;
    this.emit();
  }

  setLocalDescriptionSet(v: boolean): void {
    this._localDescSet = v;
    this.emit();
  }

  setRemoteDescriptionSet(v: boolean): void {
    this._remoteDescSet = v;
    this.emit();
  }

  setSelectedCandidatePair(pair: string | null): void {
    this._selectedCandidatePair = pair;
    this.emit();
  }

  reset(): void {
    this._state = "idle";
    this._iceState = "new";
    this._gatheringState = "new";
    this._dataChannelState = "connecting";
    this._connectedAt = null;
    this._candidateCount = 0;
    this._localDescSet = false;
    this._remoteDescSet = false;
    this._selectedCandidatePair = null;
    this.emit();
  }
}