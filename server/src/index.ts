import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { authRouter, initAuth, verifyToken } from "./auth";
import { initDb } from "./db";
import type { ClientToServerEvents, ServerToClientEvents } from "./protocol";
import {
  ROOM_ID_PATTERN,
  addPeer,
  clearRoom,
  getRoom,
  removeObjects,
  removePeer,
  roomCount,
  startRoomSweeper,
  upsertObjects,
} from "./rooms";

const PORT = Number(process.env.PORT) || 5000;
// Comma-separated list of allowed browser origins, e.g. "https://collablab.vercel.app".
// Defaults to allowing any origin, which is convenient for local development.
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN?.split(",").map((o) => o.trim()) ?? "*";

const accountsEnabled = initAuth(initDb());

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ status: true, message: "connection established" });
});

app.use("/api", authRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", rooms: roomCount() });
});

const server = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: { origin: CLIENT_ORIGIN },
  maxHttpBufferSize: 5e6, // allow large freehand paths
});

io.on("connection", (socket) => {
  let roomId: string | null = null;
  // Signed-in users join under their account name; guests choose their own.
  const user = verifyToken(socket.handshake.auth?.token);

  socket.on("join", ({ roomId: requested, name }, ack) => {
    if (typeof ack !== "function") return;
    if (roomId) return ack({ ok: false, error: "Already joined a room" });
    if (typeof requested !== "string" || !ROOM_ID_PATTERN.test(requested)) {
      return ack({ ok: false, error: "Invalid board id" });
    }
    const cleanName = user?.name.slice(0, 40) || (typeof name === "string" ? name.trim() : "").slice(0, 40) || "Guest";

    roomId = requested;
    const room = getRoom(roomId);
    const self = addPeer(room, socket.id, cleanName);
    socket.join(roomId);
    socket.to(roomId).emit("peer:join", self);
    ack({
      ok: true,
      snapshot: { objects: [...room.objects.values()], peers: [...room.peers.values()], self },
    });
  });

  socket.on("object:upsert", (objects) => {
    if (!roomId || !Array.isArray(objects)) return;
    const accepted = upsertObjects(getRoom(roomId), objects);
    if (accepted.length) socket.to(roomId).emit("object:upsert", accepted);
  });

  socket.on("object:remove", (ids) => {
    if (!roomId || !Array.isArray(ids)) return;
    const removed = removeObjects(getRoom(roomId), ids);
    if (removed.length) socket.to(roomId).emit("object:remove", removed);
  });

  socket.on("board:clear", () => {
    if (!roomId) return;
    const room = getRoom(roomId);
    clearRoom(room);
    const by = room.peers.get(socket.id);
    if (by) socket.to(roomId).emit("board:clear", by);
  });

  socket.on("cursor", (pos) => {
    if (!roomId) return;
    const valid = pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) ? { x: pos.x, y: pos.y } : null;
    socket.volatile.to(roomId).emit("cursor", socket.id, valid);
  });

  socket.on("disconnect", () => {
    if (!roomId) return;
    removePeer(getRoom(roomId), socket.id);
    io.to(roomId).emit("peer:leave", socket.id);
  });
});

startRoomSweeper();

server.listen(PORT, () => {
  console.log(`CollabLab server listening on port ${PORT} (accounts ${accountsEnabled ? "enabled" : "disabled"})`);
});
