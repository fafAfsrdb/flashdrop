import { io, Socket } from "socket.io-client";

const SIGNAL_URL = process.env.NEXT_PUBLIC_SIGNAL_SERVER || process.env.NEXT_PUBLIC_SIGNAL_URL || "http://localhost:3001";

let socket: Socket | null = null;
let listenersAttached = false;

export function createSocket(): Socket {
  if (!socket) {
    socket = io(SIGNAL_URL, {
      transports: ["websocket", "polling"],
      autoConnect: false,
    });
  }
  return socket;
}

export function destroySocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    listenersAttached = false;
  }
}
