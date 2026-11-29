import type { BoardObject, Peer } from "./protocol";

const MAX_OBJECTS_PER_ROOM = 5000;
/** How long an empty room's drawing is kept before it is discarded. */
const EMPTY_ROOM_TTL_MS = 6 * 60 * 60 * 1000;

const PEER_COLORS = ["#e5484d", "#f76b15", "#ffb224", "#30a46c", "#12a594", "#0090ff", "#6e56cf", "#d6409f"];

interface Room {
  /** Insertion order doubles as z-order. */
  objects: Map<string, BoardObject>;
  peers: Map<string, Peer>;
  emptySince: number | null;
}

const rooms = new Map<string, Room>();

export const ROOM_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export function getRoom(roomId: string): Room {
  let room = rooms.get(roomId);
  if (!room) {
    room = { objects: new Map(), peers: new Map(), emptySince: null };
    rooms.set(roomId, room);
  }
  return room;
}

export function addPeer(room: Room, socketId: string, name: string): Peer {
  const used = new Set([...room.peers.values()].map((p) => p.color));
  const color = PEER_COLORS.find((c) => !used.has(c)) ?? PEER_COLORS[room.peers.size % PEER_COLORS.length];
  const peer: Peer = { id: socketId, name, color };
  room.peers.set(socketId, peer);
  room.emptySince = null;
  return peer;
}

export function removePeer(room: Room, socketId: string) {
  room.peers.delete(socketId);
  if (room.peers.size === 0) room.emptySince = Date.now();
}

/** Returns only the objects that were accepted. */
export function upsertObjects(room: Room, objects: BoardObject[]): BoardObject[] {
  const accepted: BoardObject[] = [];
  for (const obj of objects) {
    if (!isBoardObject(obj)) continue;
    if (!room.objects.has(obj.id) && room.objects.size >= MAX_OBJECTS_PER_ROOM) continue;
    room.objects.set(obj.id, obj);
    accepted.push(obj);
  }
  return accepted;
}

export function removeObjects(room: Room, ids: string[]): string[] {
  return ids.filter((id) => typeof id === "string" && room.objects.delete(id));
}

export function clearRoom(room: Room) {
  room.objects.clear();
}

function isBoardObject(value: unknown): value is BoardObject {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as BoardObject).id === "string" &&
    (value as BoardObject).id.length <= 64 &&
    typeof (value as BoardObject).type === "string"
  );
}

/** Periodically drop rooms that have been empty for a long time. */
export function startRoomSweeper() {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, room] of rooms) {
      if (room.emptySince !== null && now - room.emptySince > EMPTY_ROOM_TTL_MS) rooms.delete(id);
    }
  }, 60 * 1000);
  timer.unref();
}

export function roomCount() {
  return rooms.size;
}
