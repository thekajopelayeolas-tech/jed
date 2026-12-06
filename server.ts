// Bun WebSocket matchmaking server for Bed Wars and Egg Wars.
// Run: bun server.ts
// It serves the built game and provides /ws plus room REST endpoints.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface Player {
  id: string;
  name: string;
  team: number;
  websocket: ServerWebSocket;
  position: [number, number, number];
  yaw: number;
  health: number;
  alive: boolean;
}

interface Room {
  id: string;
  mode: "bedwars" | "eggwars";
  players: Map<string, Player>;
  state: "lobby" | "countdown" | "playing" | "finished";
  countdown: number;
  beds: boolean[];
  eggs: boolean[];
}

interface ServerWebSocket {
  data: { roomId?: string; playerId?: string };
  send: (data: string) => void;
  close: () => void;
}

const rooms = new Map<string, Room>();

function roomId(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function teamList(room: Room) {
  return [...room.players.values()].map((p) => ({
    id: p.id, name: p.name, team: p.team,
    position: p.position, yaw: p.yaw, health: p.health, alive: p.alive,
  }));
}

function broadcast(room: Room, message: object) {
  const text = JSON.stringify(message);
  for (const player of room.players.values()) player.websocket.send(text);
}

function roomSummary(room: Room) {
  const needed = room.mode === "bedwars" ? 16 : 8;
  return {
    type: "room", id: room.id, mode: room.mode, state: room.state,
    needed, joined: room.players.size, countdown: room.countdown,
    players: teamList(room), beds: room.beds, eggs: room.eggs,
  };
}

function assignTeam(room: Room) {
  const teamCount = room.mode === "bedwars" ? 4 : 4;
  const counts = Array(teamCount).fill(0);
  for (const p of room.players.values()) counts[p.team]++;
  let team = 0;
  for (let i = 1; i < teamCount; i++) if (counts[i] < counts[team]) team = i;
  return team;
}

function startTimers(room: Room) {
  if (room.state === "playing") return;
  room.state = "countdown";
  room.countdown = 5;
  const timer = setInterval(() => {
    if (!rooms.has(room.id) || room.state !== "countdown") { clearInterval(timer); return; }
    room.countdown--;
    broadcast(room, roomSummary(room));
    if (room.countdown <= 0) {
      clearInterval(timer);
      room.state = "playing";
      broadcast(room, roomSummary(room));
      broadcast(room, { type: "started", mode: room.mode, id: room.id });
    }
  }, 1000);
}

function findOrCreate(mode: "bedwars" | "eggwars") {
  for (const room of rooms.values()) {
    const needed = mode === "bedwars" ? 16 : 8;
    if (room.mode === mode && room.state === "lobby" && room.players.size < needed) return room;
  }
  const id = roomId();
  const room: Room = {
    id, mode, players: new Map(), state: "lobby", countdown: 0,
    beds: [true, true, true, true], eggs: [true, true, true, true],
  };
  rooms.set(id, room);
  return room;
}

const port = Number(process.env.PORT ?? 3001);

Bun.serve({
  port,
  async fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req, { data: {} });
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    if (url.pathname === "/api/rooms") {
      const list = [...rooms.values()].map(roomSummary);
      return Response.json({ rooms: list });
    }

    const dist = join(import.meta.dir, "dist");
    let path = url.pathname === "/" ? "/index.html" : url.pathname;
    const file = join(dist, path.replace(/^\/+/, ""));
    if (existsSync(file)) {
      const bytes = readFileSync(file);
      const mime = path.endsWith(".html") ? "text/html; charset=utf-8"
        : path.endsWith(".js") ? "text/javascript; charset=utf-8"
        : path.endsWith(".css") ? "text/css; charset=utf-8"
        : path.endsWith(".glb") ? "model/gltf-binary"
        : path.endsWith(".json") ? "application/json; charset=utf-8"
        : path.endsWith(".png") ? "image/png"
        : path.endsWith(".webp") ? "image/webp"
        : path.endsWith(".jpg") || path.endsWith(".jpeg") ? "image/jpeg"
        : "application/octet-stream";
      return new Response(bytes, { headers: { "Content-Type": mime } });
    }
    return new Response("Not found", { status: 404 });
  },
  websocket: {
    open(ws: ServerWebSocket) {
      ws.send(JSON.stringify({ type: "hello" }));
    },
    message(ws: ServerWebSocket, raw: string | Buffer) {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg.type === "join") {
        const mode = msg.mode === "eggwars" ? "eggwars" : "bedwars";
        const room = msg.roomId
          ? rooms.get(String(msg.roomId).toUpperCase()) ?? findOrCreate(mode)
          : findOrCreate(mode);
        const playerId = crypto.randomUUID();
        const player: Player = {
          id: playerId,
          name: String(msg.name ?? "Player").slice(0, 16),
          team: assignTeam(room),
          websocket: ws,
          position: [0, 0, 0], yaw: 0, health: 20, alive: true,
        };
        room.players.set(playerId, player);
        ws.data.roomId = room.id;
        ws.data.playerId = playerId;
        ws.send(JSON.stringify({ type: "joined", playerId, room: roomSummary(room) }));
        broadcast(room, roomSummary(room));
        const needed = mode === "bedwars" ? 16 : 8;
        if (room.players.size >= needed) startTimers(room);
      } else if (msg.type === "state") {
        const room = ws.data.roomId ? rooms.get(ws.data.roomId) : undefined;
        const player = ws.data.playerId ? room?.players.get(ws.data.playerId) : undefined;
        if (room && player) {
          if (Array.isArray(msg.position) && msg.position.length === 3) player.position = msg.position;
          player.yaw = Number(msg.yaw) || 0;
          player.health = Number.isFinite(msg.health) ? msg.health : player.health;
          player.alive = msg.alive !== false;
          broadcast(room, { type: "state", players: teamList(room) });
        }
      } else if (msg.type === "hit") {
        const room = ws.data.roomId ? rooms.get(ws.data.roomId) : undefined;
        const attacker = ws.data.playerId ? room?.players.get(ws.data.playerId) : undefined;
        const target = room?.players.get(String(msg.targetId ?? ""));
        if (!room || !attacker || !target || !target.alive) return;
        if (attacker.team === target.team) {
          attacker.websocket.send(JSON.stringify({ type: "friendly_fire", targetId: target.id }));
          return;
        }
        const damage = Math.max(1, Math.min(20, Number(msg.damage) || 1));
        target.health = Math.max(0, target.health - damage);
        if (target.health <= 0) {
          target.alive = false;
          broadcast(room, { type: "knockout", attackerId: attacker.id, targetId: target.id });
        } else {
          broadcast(room, { type: "hit_confirm", attackerId: attacker.id, targetId: target.id, damage, health: target.health });
        }
        broadcast(room, roomSummary(room));
      } else if (msg.type === "destroy") {
        const room = ws.data.roomId ? rooms.get(ws.data.roomId) : undefined;
        if (!room) return;
        if (room.mode === "bedwars") room.beds[msg.team] = false;
        else room.eggs[msg.team] = false;
        broadcast(room, roomSummary(room));
      }
    },
    close(ws: ServerWebSocket) {
      const room = ws.data.roomId ? rooms.get(ws.data.roomId) : undefined;
      if (!room || !ws.data.playerId) return;
      room.players.delete(ws.data.playerId);
      broadcast(room, roomSummary(room));
      if (room.players.size === 0) rooms.delete(room.id);
    },
  },
});

console.log(`Voxelcraft multiplayer server listening on http://localhost:${port}`);
