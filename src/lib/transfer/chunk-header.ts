export interface ChunkHeader {
  transferId: string;
  fileId: string;
  chunkIndex: number;
  totalChunks: number;
  offset: number;
  chunkSize: number;
  timestamp: number;
  sha256: string;
}

export interface ChunkPacket {
  header: ChunkHeader;
  data: ArrayBuffer;
}

export interface AckPacket {
  transferId: string;
  fileId: string;
  chunkIndex: number;
  receivedSize: number;
  timestamp: number;
}

export function encodeChunkPacket(packet: ChunkPacket): ArrayBuffer {
  const headerStr = JSON.stringify(packet.header);
  const encoder = new TextEncoder();
  const headerBytes = encoder.encode(headerStr);
  const totalLength = 4 + headerBytes.byteLength + packet.data.byteLength;
  const buffer = new ArrayBuffer(totalLength);
  const view = new DataView(buffer);
  view.setUint32(0, headerBytes.byteLength, true);
  new Uint8Array(buffer, 4, headerBytes.byteLength).set(headerBytes);
  new Uint8Array(buffer, 4 + headerBytes.byteLength).set(new Uint8Array(packet.data));
  return buffer;
}

export function decodeChunkPacket(buffer: ArrayBuffer): ChunkPacket {
  const view = new DataView(buffer);
  const headerLen = view.getUint32(0, true);
  const headerBytes = new Uint8Array(buffer, 4, headerLen);
  const headerStr = new TextDecoder().decode(headerBytes);
  const header: ChunkHeader = JSON.parse(headerStr);
  const data = buffer.slice(4 + headerLen);
  return { header, data };
}