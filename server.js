'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const Engine = require('./public/js/shared-engine.js');

const PORT = Number(process.env.PORT) || 3000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const corsAllowed = CORS_ORIGIN === '*'
  ? '*'
  : CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);

const app = express();
app.use(express.json());

// Basic CORS headers for API endpoints (supports split static frontend + hosted backend)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', Array.isArray(corsAllowed) ? (corsAllowed[0] || '*') : '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsAllowed,
    methods: ['GET', 'POST']
  },
  pingInterval: 10000,
  pingTimeout: 5000
});

// Active rooms map: code -> Room
const rooms = new Map();
const socketRoom = new Map(); // socket.id -> code

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return 'NP' + Math.floor(10 + Math.random() * 89);
}

function createRoom(options) {
  const code = generateRoomCode();
  const mode = options && options.mode === 'ffa' ? 'ffa' : 'team';
  const botCount = options && typeof options.botCount === 'number'
    ? Math.max(0, Math.min(7, Math.floor(options.botCount)))
    : 5;
  const sim = new Engine.GameSimulation({
    mode,
    botCount,
    seed: Math.floor(Math.random() * 1e9)
  });
  const room = {
    code,
    sim,
    hostId: options && options.hostId ? options.hostId : null,
    isPublic: options && options.isPublic !== false,
    accum: 0,
    pendingEvents: [],
    humanCount: 0,
    createdAt: Date.now(),
    emptySince: null
  };
  rooms.set(code, room);
  return room;
}

function getPublicRoomList() {
  const list = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.humanCount === 0) continue;
    list.push({
      code: room.code,
      mode: room.sim.mode,
      humans: room.humanCount,
      total: room.sim.players.size,
      max: Engine.MAX_PLAYERS,
      phase: room.sim.phase,
      roundTime: Math.round(room.sim.roundTime)
    });
  }
  return list.sort((a, b) => b.humans - a.humans);
}

function emitRoomMeta(room) {
  io.to(room.code).emit('roomMeta', {
    code: room.code,
    hostId: room.hostId,
    mode: room.sim.mode,
    botCount: room.sim.botCountTarget,
    humans: room.humanCount,
    total: room.sim.players.size,
    max: Engine.MAX_PLAYERS
  });
}

function leaveCurrentRoom(socket) {
  const code = socketRoom.get(socket.id);
  if (!code) return;
  socketRoom.delete(socket.id);
  socket.leave(code);

  const room = rooms.get(code);
  if (!room) return;

  room.sim.removeEntity(socket.id);
  room.humanCount = Math.max(0, room.humanCount - 1);

  if (room.hostId === socket.id) {
    const nextHuman = Array.from(room.sim.players.values()).find((p) => !p.isBot);
    room.hostId = nextHuman ? nextHuman.id : null;
  }

  if (room.humanCount === 0) {
    room.emptySince = Date.now();
  } else {
    room.sim.syncBots(Engine.MAX_PLAYERS);
    emitRoomMeta(room);
  }
}

function joinSocketToRoom(socket, room, payload) {
  leaveCurrentRoom(socket);
  const name = Engine.sanitizeName(payload && payload.name);
  const archetype = (payload && Engine.ARCHETYPES[payload.archetype]) ? payload.archetype : 'vanguard';

  // If room is full of bots, remove one bot first
  if (room.sim.players.size >= Engine.MAX_PLAYERS) {
    const bot = Array.from(room.sim.players.values()).find((p) => p.isBot);
    if (bot) {
      room.sim.removeEntity(bot.id);
    } else {
      return { error: 'Phòng đã đầy (8/8 người chơi)!' };
    }
  }

  room.sim.addPlayer({
    id: socket.id,
    name,
    archetype,
    isBot: false
  });
  room.humanCount++;
  room.emptySince = null;
  if (!room.hostId) room.hostId = socket.id;
  room.sim.syncBots(Engine.MAX_PLAYERS);

  socket.join(room.code);
  socketRoom.set(socket.id, room.code);

  socket.emit('joined', {
    playerId: socket.id,
    code: room.code,
    hostId: room.hostId,
    mode: room.sim.mode,
    botCount: room.sim.botCountTarget,
    snapshot: room.sim.getSnapshot()
  });
  emitRoomMeta(room);
  return { ok: true, code: room.code };
}

// REST Endpoints
app.get('/health', (_req, res) => {
  let totalHumans = 0;
  for (const r of rooms.values()) totalHumans += r.humanCount;
  res.json({
    ok: true,
    service: 'nexus-pulse',
    rooms: rooms.size,
    players: totalHumans,
    uptime: Math.round(process.uptime())
  });
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: getPublicRoomList() });
});

// Socket.IO Multiplayer Events
const ALLOWED_EMOTES = new Set([
  '🆘 Cứu tôi!',
  '🤝 Lập liên minh!',
  '⚔️ Tấn công!',
  '🛡️ Giữ khu trung tâm!',
  '🔥 Tuyệt vời!',
  '💀 Chạy ngay!'
]);

io.on('connection', (socket) => {
  socket.emit('serverInfo', {
    rooms: getPublicRoomList(),
    maxPlayers: Engine.MAX_PLAYERS
  });

  socket.on('listRooms', (cb) => {
    if (typeof cb === 'function') cb({ rooms: getPublicRoomList() });
  });

  socket.on('createRoom', (payload, cb) => {
    const room = createRoom({
      mode: payload && payload.mode,
      botCount: payload && typeof payload.botCount === 'number' ? payload.botCount : 5,
      hostId: socket.id,
      isPublic: !(payload && payload.isPublic === false)
    });
    const res = joinSocketToRoom(socket, room, payload);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('joinRoom', (payload, cb) => {
    const code = String((payload && payload.code) || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      const err = { error: `Không tìm thấy phòng "${code}"!` };
      socket.emit('joinError', err);
      if (typeof cb === 'function') cb(err);
      return;
    }
    const res = joinSocketToRoom(socket, room, payload);
    if (res.error) socket.emit('joinError', res);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('quickMatch', (payload, cb) => {
    const desiredMode = payload && (payload.mode === 'team' || payload.mode === 'ffa') ? payload.mode : null;
    let targetRoom = null;
    for (const room of rooms.values()) {
      if (!room.isPublic || room.humanCount === 0) continue;
      if (desiredMode && room.sim.mode !== desiredMode) continue;
      const hasSpace = room.humanCount < Engine.MAX_PLAYERS;
      if (hasSpace) {
        targetRoom = room;
        break;
      }
    }
    if (!targetRoom) {
      targetRoom = createRoom({
        mode: desiredMode || 'team',
        botCount: 5,
        hostId: socket.id,
        isPublic: true
      });
    }
    const res = joinSocketToRoom(socket, targetRoom, payload);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('leaveRoom', () => {
    leaveCurrentRoom(socket);
  });

  socket.on('input', (data) => {
    const code = socketRoom.get(socket.id);
    if (!code || !data) return;
    const room = rooms.get(code);
    if (!room) return;
    const p = room.sim.players.get(socket.id);
    if (!p) return;

    p.input.moveX = Math.max(-1, Math.min(1, Number(data.mx) || 0));
    p.input.moveY = Math.max(-1, Math.min(1, Number(data.my) || 0));
    if (typeof data.a === 'number' && isFinite(data.a)) {
      p.input.aimAngle = data.a;
    }
    p.input.fire = !!data.f;
    p.input.support = !!data.s;
    if (data.d) p.input.dash = true;
    if (data.u) p.input.ult = true;
    if (data.bp) p.input.breakPact = true;
  });

  socket.on('changeArchetype', (arch) => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    room.sim.setPlayerArchetype(socket.id, arch);
  });

  socket.on('changeTeam', (team) => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    room.sim.setPlayerTeam(socket.id, team);
  });

  socket.on('changeMode', (mode) => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    if (mode !== 'team' && mode !== 'ffa') return;
    room.sim.resetMatch(mode);
    room.sim.syncBots(Engine.MAX_PLAYERS);
    emitRoomMeta(room);
  });

  socket.on('changeBotCount', (count) => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.sim.botCountTarget = Math.max(0, Math.min(7, Number(count) || 0));
    room.sim.syncBots(Engine.MAX_PLAYERS);
    emitRoomMeta(room);
  });

  socket.on('restartMatch', () => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.sim.resetMatch(room.sim.mode);
  });

  let lastEmoteAt = 0;
  socket.on('emote', (text) => {
    const now = Date.now();
    if (now - lastEmoteAt < 1200) return;
    const code = socketRoom.get(socket.id);
    if (!code || !ALLOWED_EMOTES.has(text)) return;
    const room = rooms.get(code);
    if (!room) return;
    lastEmoteAt = now;
    io.to(code).emit('emote', { playerId: socket.id, text });
  });

  socket.on('pingCheck', (ts, cb) => {
    if (typeof cb === 'function') cb(ts);
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
  });
});

// Fixed 60Hz Simulation Loop + 20Hz Network Snapshot Broadcast
let lastTick = Date.now();
let snapshotAccum = 0;

setInterval(() => {
  const now = Date.now();
  const dt = Math.min((now - lastTick) / 1000, 0.1);
  lastTick = now;
  snapshotAccum += dt;
  const shouldBroadcast = snapshotAccum >= 0.05; // 20Hz
  if (shouldBroadcast) snapshotAccum = 0;

  for (const [code, room] of rooms.entries()) {
    if (room.humanCount === 0) {
      if (room.emptySince && now - room.emptySince > 30000) {
        rooms.delete(code);
      }
      continue;
    }

    room.accum += dt;
    while (room.accum >= Engine.FIXED_DT) {
      room.sim.step(Engine.FIXED_DT);
      room.accum -= Engine.FIXED_DT;
      const evts = room.sim.drainEvents();
      if (evts.length > 0) {
        for (let i = 0; i < evts.length; i++) room.pendingEvents.push(evts[i]);
      }
    }

    if (shouldBroadcast) {
      io.to(code).emit('state', {
        s: room.sim.getSnapshot(),
        e: room.pendingEvents
      });
      room.pendingEvents = [];
    }
  }
}, 1000 / 60);

// Catch-all for SPA safety
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log(`\n🚀 NEXUS PULSE Server đang chạy tại: http://localhost:${PORT}`);
  console.log(`   Chế độ mạng: Online Multiplayer (Socket.IO) + Health: /health\n`);
});
