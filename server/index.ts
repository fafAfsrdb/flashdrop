import express from "express";
import http from "http";
import { Server as SocketIOServer, Socket } from "socket.io";

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

interface PeerData {
  socketId: string;
  deviceName: string;
  connectedTo: string | null;
}

interface SdpPayload {
  type: string;
  sdp: string;
}

interface IcePayload {
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
  usernameFragment?: string;
}

const peers = new Map<string, PeerData>();
const socketToCode = new Map<string, string>();

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function getPeerList() {
  return Array.from(peers.entries()).map(([code, data]) => ({
    code,
    deviceName: data.deviceName,
    online: true,
    connected: !!data.connectedTo,
  }));
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime(), timestamp: Date.now() });
});

io.on("connection", (socket: Socket) => {
  console.log(`[connect] ${socket.id}`);

  socket.on("register", (deviceName: string) => {
    let code: string;
    do {
      code = generateCode();
    } while (peers.has(code));

    peers.set(code, { socketId: socket.id, deviceName, connectedTo: null });
    socketToCode.set(socket.id, code);

    socket.emit("registered", { code, deviceName });
    io.emit("peers-update", getPeerList());
    console.log(`[register] "${deviceName}" 鈫?code ${code}`);
  });

  socket.on("connect-by-code", ({ targetCode }: { targetCode: string }) => {
    const myCode = socketToCode.get(socket.id);
    if (!myCode) {
      socket.emit("connection-error", { message: "Not registered" });
      return;
    }

    const targetPeer = peers.get(targetCode);
    if (!targetPeer) {
      socket.emit("connection-error", { message: "No device found with that code" });
      return;
    }
    if (targetPeer.connectedTo) {
      socket.emit("connection-error", { message: "That device is already connected to someone" });
      return;
    }
    if (targetCode === myCode) {
      socket.emit("connection-error", { message: "Cannot connect to yourself" });
      return;
    }

    const myPeer = peers.get(myCode)!;
    myPeer.connectedTo = targetCode;
    targetPeer.connectedTo = myCode;

    socket.join(targetCode);
    const targetSocket = io.sockets.sockets.get(targetPeer.socketId);
    if (targetSocket) {
      targetSocket.join(myCode);
    }

    socket.emit("connection-established", {
      peerCode: targetCode,
      peerName: targetPeer.deviceName,
      yourCode: myCode,
      direction: "initiator",
    });

    io.to(targetPeer.socketId).emit("connection-established", {
      peerCode: myCode,
      peerName: myPeer.deviceName,
      yourCode: targetCode,
      direction: "receiver",
    });

    io.emit("peers-update", getPeerList());
    console.log(`[connect] ${myCode} 鈫?${targetCode}`);
  });

  socket.on("disconnect-peer", () => {
    const code = socketToCode.get(socket.id);
    if (!code) return;

    const peer = peers.get(code);
    if (peer?.connectedTo) {
      const connectedPeer = peers.get(peer.connectedTo);
      if (connectedPeer) {
        connectedPeer.connectedTo = null;
        io.to(connectedPeer.socketId).emit("peer-disconnected", {
          message: "Peer has disconnected",
          peerCode: code,
        });
      }
      peer.connectedTo = null;
      io.emit("peers-update", getPeerList());
      console.log(`[disconnect] ${code} 鈫?鉁?鈫?${peer.connectedTo}`);
    }
  });

  // 鈹€鈹€ Signaling relay for WebRTC 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

  socket.on("signal:offer", (payload: { targetCode: string; sdp: SdpPayload }) => {
    const senderCode = socketToCode.get(socket.id);
    if (!senderCode) return;
    const targetPeer = peers.get(payload.targetCode);
    if (!targetPeer) return;
    io.to(targetPeer.socketId).emit("signal:offer", {
      sdp: payload.sdp,
      fromCode: senderCode,
      peerName: peers.get(senderCode)?.deviceName,
    });
  });

  socket.on("signal:answer", (payload: { targetCode: string; sdp: SdpPayload }) => {
    const senderCode = socketToCode.get(socket.id);
    if (!senderCode) return;
    const targetPeer = peers.get(payload.targetCode);
    if (!targetPeer) return;
    io.to(targetPeer.socketId).emit("signal:answer", {
      sdp: payload.sdp,
      fromCode: senderCode,
    });
  });

  socket.on("signal:ice-candidate", (payload: { targetCode: string; candidate: IcePayload }) => {
    const senderCode = socketToCode.get(socket.id);
    if (!senderCode) return;
    const targetPeer = peers.get(payload.targetCode);
    if (!targetPeer) return;
    io.to(targetPeer.socketId).emit("signal:ice-candidate", {
      candidate: payload.candidate,
      fromCode: senderCode,
    });
  });

  socket.on("disconnect", () => {
    const code = socketToCode.get(socket.id);
    if (!code) return;

    const peer = peers.get(code);
    if (peer?.connectedTo) {
      const connectedPeer = peers.get(peer.connectedTo);
      if (connectedPeer) {
        connectedPeer.connectedTo = null;
        io.to(connectedPeer.socketId).emit("peer-disconnected", {
          message: "Peer has disconnected",
          peerCode: code,
        });
      }
    }

    peers.delete(code);
    socketToCode.delete(socket.id);
    io.emit("peers-update", getPeerList());
    console.log(`[disconnect] ${code} left`);
  });
});

const PORT = parseInt(process.env.PORT || process.env.SIGNAL_PORT || "3001", 10);
server.listen(PORT, () => {
  console.log(`鈿?Signal server running on port ${PORT}`);
});