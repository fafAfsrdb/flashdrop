import type { DataChannelState } from "./webrtc-types";

export class DataChannelWrapper {
  private _channel: RTCDataChannel | null = null;
  private _state: DataChannelState = "connecting";
  private readonly label: string;
  private readonly options: RTCDataChannelInit;
  private onStateChange: ((state: DataChannelState) => void) | null = null;
  private onMessage: ((data: ArrayBuffer | string) => void) | null = null;
  private onError: ((event: Event) => void) | null = null;
  private pendingBuffer: (ArrayBuffer | string)[] = [];

  constructor(label = "flashdrop-transfer", options: RTCDataChannelInit = { ordered: true }) {
    this.label = label;
    this.options = options;
  }

  get state(): DataChannelState {
    return this._state;
  }

  get channel(): RTCDataChannel | null {
    return this._channel;
  }

  setOnStateChange(cb: (state: DataChannelState) => void): void {
    this.onStateChange = cb;
  }

  setOnMessage(cb: (data: ArrayBuffer | string) => void): void {
    this.onMessage = cb;
  }

  setOnError(cb: (event: Event) => void): void {
    this.onError = cb;
  }

  create(pc: RTCPeerConnection): RTCDataChannel {
    const channel = pc.createDataChannel(this.label, this.options);
    this._channel = channel;
    this.attachHandlers(channel);
    return channel;
  }

  attach(existingChannel: RTCDataChannel): void {
    this._channel = existingChannel;
    this.attachHandlers(existingChannel);
  }

  private attachHandlers(channel: RTCDataChannel): void {
    channel.onopen = () => {
      this._state = "open";
      this.onStateChange?.("open");
      this.flushPending();
    };

    channel.onclose = () => {
      this._state = "closed";
      this.onStateChange?.("closed");
    };

    channel.onerror = (event: Event) => {
      this.onError?.(event);
    };

    channel.onmessage = (event: MessageEvent) => {
      this.onMessage?.(event.data as ArrayBuffer | string);
    };
  }

  send(data: ArrayBuffer | string): void {
    if (this._channel?.readyState === "open") {
      if (typeof data === "string") {
        this._channel.send(data);
      } else {
        this._channel.send(data);
      }
    } else {
      this.pendingBuffer.push(data);
    }
  }

  private flushPending(): void {
    if (!this._channel || this._channel.readyState !== "open") return;
    for (const data of this.pendingBuffer) {
      if (typeof data === "string") {
        this._channel.send(data);
      } else {
        this._channel.send(data);
      }
    }
    this.pendingBuffer = [];
  }

  close(): void {
    if (this._channel) {
      this._channel.close();
    }
    this._channel = null;
    this._state = "closed";
    this.pendingBuffer = [];
  }
}