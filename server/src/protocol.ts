// Wire protocol shared by the server and the client.
// Keep in sync with client/src/lib/protocol.ts.

/** A serialized fabric.js object. Always carries a stable `id`. */
export type BoardObject = { id: string; [key: string]: unknown };

export interface Peer {
  id: string;
  name: string;
  color: string;
}

export interface RoomSnapshot {
  objects: BoardObject[];
  peers: Peer[];
  self: Peer;
}

export interface ClientToServerEvents {
  join: (
    payload: { roomId: string; name: string },
    ack: (res: { ok: true; snapshot: RoomSnapshot } | { ok: false; error: string }) => void,
  ) => void;
  "object:upsert": (objects: BoardObject[]) => void;
  "object:remove": (ids: string[]) => void;
  "board:clear": () => void;
  cursor: (pos: { x: number; y: number } | null) => void;
}

export interface ServerToClientEvents {
  "object:upsert": (objects: BoardObject[]) => void;
  "object:remove": (ids: string[]) => void;
  "board:clear": (by: Peer) => void;
  "peer:join": (peer: Peer) => void;
  "peer:leave": (peerId: string) => void;
  cursor: (peerId: string, pos: { x: number; y: number } | null) => void;
}
