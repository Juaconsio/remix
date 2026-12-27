import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import previewRouter from './routes/preview.js';
import youtubeSearchRouter from './routes/youtubeSearch.js';
import youtubePlaylistMapRouter, { resolvedVideoId } from './routes/youtubePlaylistMap.js';
import * as rm from './rooms/roomManager.js';
import { redactRoom } from './rooms/publicRoom.js';
import type { Room } from './rooms/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const httpServer = createServer(app);

// En producción servimos el front desde el mismo origen, así que reflejamos
// cualquier origin (no hay cross-origin real). En dev mantenemos localhost:3000.
const CLIENT_URL = process.env.CLIENT_URL ?? (process.env.NODE_ENV === 'production' ? '*' : 'http://localhost:3000');
const corsOrigin = CLIENT_URL === '*' ? true : CLIENT_URL;

const io = new Server(httpServer, {
  cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
});

app.use(cors({ origin: corsOrigin }));
app.use(express.json());
app.use('/api/preview', previewRouter);
app.use('/api/youtube/search', youtubeSearchRouter);
app.use('/api/youtube/playlist-map', youtubePlaylistMapRouter);

app.get('/health', (_req, res) => res.json({ ok: true }));

// Servir el frontend compilado (modelo de un solo servicio en producción).
// En dev el directorio no existe, así que se omite y Vite sirve el front en :3000.
const clientDist = process.env.CLIENT_DIST ?? path.resolve(__dirname, '../public');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // Fallback SPA: toda ruta que no sea API/socket/health devuelve index.html
  // para que React Router maneje el enrutado en el cliente.
  app.get(/^(?!\/api|\/socket\.io|\/health).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
  console.log(`  Sirviendo frontend desde ${clientDist}`);
}

type RoomEvent = 'room:updated' | 'game:state';

// Se recorre el adapter en vez de fetchSockets() porque es síncrono: con await,
// dos emisiones seguidas pueden resolverse fuera de orden y dejar estado viejo.
function broadcastRoom(room: Room, event: RoomEvent, exceptId?: string) {
  if (!room.rosco) {
    const target = exceptId ? io.to(room.code).except(exceptId) : io.to(room.code);
    target.emit(event, { room });
    return;
  }
  const ids = io.sockets.adapter.rooms.get(room.code) ?? new Set<string>();
  for (const id of ids) {
    if (id === exceptId) continue;
    io.to(id).emit(event, { room: redactRoom(room, id) });
  }
}

// closeSteal ignora un plazo que ya no es el vigente, así que reprogramar no cierra dos veces.
function scheduleStealClose(room: Room) {
  const deadline = room.stealDeadline;
  if (deadline === null) return;
  setTimeout(() => {
    const closed = rm.closeSteal(room.code, deadline);
    if (closed) broadcastRoom(closed, 'game:state');
  }, Math.max(0, deadline - Date.now()));
}

const HOLD_MS = 5 * 60_000;
const holds = new Map<string, NodeJS.Timeout>();

function scheduleHoldEnd(code: string) {
  clearTimeout(holds.get(code));
  holds.set(code, setTimeout(() => {
    holds.delete(code);
    const room = rm.endHold(code);
    if (room) broadcastRoom(room, 'room:updated');
  }, HOLD_MS));
}

io.on('connection', (socket) => {
  const leaveCurrentRoom = () => {
    const current = rm.getRoomByPlayer(socket.id);
    if (!current) return;
    socket.leave(current.code);
    const room = rm.removePlayer(socket.id);
    if (room) broadcastRoom(room, 'room:updated');
  };

  socket.on('room:create', ({ playerName }) => {
    try {
      leaveCurrentRoom();
      const room = rm.createRoom(socket.id, playerName);
      socket.join(room.code);
      socket.emit('room:joined', { room: redactRoom(room, socket.id), yourPlayerId: socket.id });
    } catch (e) {
      socket.emit('room:error', { message: e instanceof Error ? e.message : 'Error al crear sala' });
    }
  });

  socket.on('room:rejoin', ({ code, playerName }: { code: string; playerName: string }) => {
    try {
      let room;
      try {
        room = rm.reconnectPlayer(code, playerName, socket.id);
      } catch {
        // El jugador ya no está en la sala (p. ej. salió del lobby): reintentar
        // como join normal. Si la partida ya empezó, joinRoom lanzará el error.
        room = rm.joinRoom(code, socket.id, playerName);
      }
      socket.join(room.code);
      socket.emit('room:joined', { room: redactRoom(room, socket.id), yourPlayerId: socket.id });
      broadcastRoom(room, 'room:updated', socket.id);
    } catch (e) {
      socket.emit('room:error', { message: e instanceof Error ? e.message : 'Error al reconectar' });
    }
  });

  socket.on('room:join', ({ code, playerName }) => {
    try {
      leaveCurrentRoom();
      const room = rm.joinRoom(code, socket.id, playerName);
      socket.join(room.code);
      socket.emit('room:joined', { room: redactRoom(room, socket.id), yourPlayerId: socket.id });
      broadcastRoom(room, 'room:updated', socket.id);
    } catch (e) {
      socket.emit('room:error', { message: e instanceof Error ? e.message : 'Error al unirse' });
    }
  });

  socket.on('room:config', (config) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id) return;
    try {
      const updated = rm.updateConfig(room.code, config);
      broadcastRoom(updated, 'room:updated');
    } catch {}
  });

  socket.on('room:player:add', ({ playerName }: { playerName: string }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id) return;
    try {
      broadcastRoom(rm.addLocalPlayer(room.code, playerName), 'room:updated');
    } catch {}
  });

  socket.on('room:player:remove', ({ playerId }: { playerId: string }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id) return;
    try {
      broadcastRoom(rm.removeLocalPlayer(room.code, playerId), 'room:updated');
    } catch {}
  });

  socket.on('game:start', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id) return;
    try {
      const updated = rm.startGame(room.code);
      broadcastRoom(updated, 'game:state');
    } catch {}
  });

  socket.on('game:flip', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    const activePlayer = room.players[room.currentPlayerIndex];
    if (activePlayer?.id !== socket.id) return;
    try {
      const updated = rm.flipCard(room.code);
      broadcastRoom(updated, 'game:state');
    } catch {}
  });

  socket.on('game:select', ({ position }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    const activePlayer = room.players[room.currentPlayerIndex];
    if (activePlayer?.id !== socket.id) return;
    try {
      const updated = rm.selectPosition(room.code, position);
      broadcastRoom(updated, 'game:state');
    } catch {}
  });

  socket.on('game:place', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    const activePlayer = room.players[room.currentPlayerIndex];
    if (activePlayer?.id !== socket.id) return;
    if (room.status !== 'round_active') return;
    try {
      const updated = rm.placeCard(room.code);
      broadcastRoom(updated, 'game:state');
      scheduleStealClose(updated);
    } catch {}
  });

  socket.on('game:steal', ({ position }: { position: number }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    try {
      broadcastRoom(rm.stealCard(room.code, socket.id, position), 'game:state');
    } catch {}
  });

  socket.on('game:steal:doubt', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    try {
      const updated = rm.doubtSteal(room.code, socket.id);
      broadcastRoom(updated, 'game:state');
      scheduleStealClose(updated);
    } catch {}
  });

  socket.on('game:steal:pass', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    try {
      broadcastRoom(rm.passSteal(room.code, socket.id), 'game:state');
    } catch {}
  });

  socket.on('game:token:award', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id) return;
    try {
      broadcastRoom(rm.awardToken(room.code), 'game:state');
    } catch {}
  });

  socket.on('game:next', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.status !== 'validating') return;
    // Solo el host: si avanzara el jugador, se perdería la ficha que el host aún no le da.
    if (room.hostId !== socket.id) return;
    try {
      const next = rm.nextTurn(room.code);
      broadcastRoom(next, 'game:state');
    } catch {}
  });

  socket.on('game:skip', (payload?: { paid?: boolean }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room) return;
    const activePlayer = room.players[room.currentPlayerIndex];
    if (activePlayer?.id !== socket.id) return;
    if (room.status !== 'round_active') return;
    try {
      const updated = rm.skipCard(room.code, payload?.paid === true);
      broadcastRoom(updated, 'game:state');
    } catch {}
  });

  socket.on('game:pregame:ready', ({ songId }) => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room?.pregameReadyIds) return;
    try {
      broadcastRoom(rm.confirmPregame(room.code, socket.id, songId), 'game:state');
    } catch {}
  });

  socket.on('game:pregame:skip', () => {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room?.pregameReadyIds || room.hostId !== socket.id) return;
    broadcastRoom(rm.skipPregame(room.code), 'game:state');
  });

  const hostActions = {
    'game:pause': rm.pauseGame,
    'game:resume': rm.resumeGame,
    'game:end': rm.endGame,
    'game:lobby': rm.returnToLobby,
  } as const;
  for (const [event, action] of Object.entries(hostActions)) {
    socket.on(event as keyof typeof hostActions, () => {
      const room = rm.getRoomByPlayer(socket.id);
      if (!room || room.hostId !== socket.id) return;
      try {
        broadcastRoom(action(room.code), 'game:state');
      } catch {}
    });
  }

  socket.on('game:audio:started', () => {
    const room = rm.getRoomByPlayer(socket.id);
    // En el rosco el track es la respuesta: reenviarlo se la entrega a quien debe adivinar.
    if (!room || room.config.audioOutput === 'turn' || room.rosco || room.pregameReadyIds) return;
    if (room.players[room.currentPlayerIndex]?.id !== socket.id) return;

    const onlyHost = room.config.audioOutput === 'host';
    if (onlyHost && socket.id === room.hostId) return;

    const card = room.currentCard;
    if (!card) return;

    const provider = room.config.provider;
    const trackId = provider === 'spotify'
      ? (card.providerIds?.spotify ?? String(card.deezerId))
      : provider === 'youtube'
      ? (card.providerIds?.youtube ?? resolvedVideoId(card.id) ?? '')
      : String(card.deezerId);

    const listeners = onlyHost ? io.to(room.hostId) : socket.to(room.code);
    listeners.emit('game:audio:play', {
      trackId,
      provider,
      hookStart: card.hookStart,
      hookDuration: card.hookDuration,
    });
  });

  function onRoscoAction(action: (code: string) => ReturnType<typeof rm.roscoSkip>) {
    const room = rm.getRoomByPlayer(socket.id);
    if (!room || room.hostId !== socket.id || !room.rosco) return;
    try {
      broadcastRoom(action(room.code), 'game:state');
    } catch {}
  }

  socket.on('rosco:award', ({ playerId, award }) => {
    onRoscoAction((code) => rm.roscoAward(code, playerId, award));
  });

  socket.on('rosco:skip', () => onRoscoAction(rm.roscoSkip));

  socket.on('rosco:correct', ({ award }) => {
    onRoscoAction((code) => rm.roscoCorrect(code, award));
  });

  socket.on('rosco:wrong', () => onRoscoAction(rm.roscoWrong));

  socket.on('rosco:pass', () => onRoscoAction(rm.roscoPass));

  socket.on('disconnect', () => {
    const held = rm.holdForLastDevice(socket.id);
    if (held) scheduleHoldEnd(held.code);
    else leaveCurrentRoom();
  });
});

const PORT = process.env.PORT ?? 4000;
httpServer.listen(PORT, () => {
  console.log(`\n  Backend listo en http://localhost:${PORT}\n`);
});
