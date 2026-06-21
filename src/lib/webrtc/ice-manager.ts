export class ICEManager {
  private _candidates: RTCIceCandidateInit[] = [];
  private _pendingCandidates: RTCIceCandidateInit[] = [];
  private _remoteDescriptionSet = false;

  get candidates(): RTCIceCandidateInit[] {
    return [...this._candidates];
  }

  get count(): number {
    return this._candidates.length;
  }

  addLocalCandidate(candidateInit: RTCIceCandidateInit): void {
    this._candidates.push(candidateInit);
  }

  async addRemoteCandidate(
    candidateInit: RTCIceCandidateInit,
    pc: RTCPeerConnection
  ): Promise<void> {
    if (this._remoteDescriptionSet) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // stale candidates can be safely ignored
      }
    } else {
      this._pendingCandidates.push(candidateInit);
    }
  }

  flushPendingCandidates(pc: RTCPeerConnection): void {
    for (const c of this._pendingCandidates) {
      pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
    }
    this._pendingCandidates = [];
    this._remoteDescriptionSet = true;
  }

  reset(): void {
    this._candidates = [];
    this._pendingCandidates = [];
    this._remoteDescriptionSet = false;
  }
}