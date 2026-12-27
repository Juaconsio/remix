import { describe, expect, it, vi } from 'vitest';
import type { Room } from './types.js';
import { songs } from '../songs.js';
import * as rm from './roomManager.js';

vi.mock('fs', () => ({
  readFileSync: () => { throw new Error('sin persistencia en tests'); },
  writeFileSync: () => {},
}));

let nextHost = 0;

function startedRoom(playerCount: number): Room {
  const hostId = `host-${nextHost++}`;
  const room = rm.createRoom(hostId, 'ana');
  for (let i = 1; i < playerCount; i++) rm.joinRoom(room.code, `${hostId}-p${i}`, `jugador ${i}`);
  return rm.startGame(room.code);
}

function classicRoom(playerCount = 2): Room {
  return rm.skipPregame(startedRoom(playerCount).code);
}

function activePlayer(room: Room) {
  return room.players[room.currentPlayerIndex];
}

function correctPosition(room: Room): number {
  const { timeline } = activePlayer(room);
  const year = room.currentCard!.year;
  const after = timeline.findIndex((s) => s.year > year);
  return after === -1 ? timeline.length : after;
}

function passEveryone(room: Room): Room {
  room.players.forEach((p, i) => {
    if (i !== room.currentPlayerIndex && room.status === 'stealing') rm.passSteal(room.code, p.id);
  });
  return room;
}

function playCorrectTurn(code: string): Room {
  const flipped = rm.flipCard(code);
  rm.selectPosition(code, correctPosition(flipped));
  return passEveryone(rm.placeCard(code));
}

function wrongPlacement(playerCount: number) {
  const room = classicRoom(playerCount);
  const byYear = [...room.deck].sort((a, b) => a.year - b.year);
  const [oldest, middle, newest] = [byYear[0], byYear[Math.floor(byYear.length / 2)], byYear[byYear.length - 1]];
  room.players[0].timeline = [oldest, newest];
  room.deck = [middle];
  rm.flipCard(room.code);
  rm.selectPosition(room.code, 0);
  return { room: rm.placeCard(room.code), card: middle, correctSlot: 1, wrongSlot: 2 };
}

describe('createRoom', () => {
  it('arranca en lobby con el pack base, YouTube y el audio en todos los dispositivos', () => {
    const room = rm.createRoom('solo-host', 'ana');
    expect(room.status).toBe('lobby');
    expect(room.config).toMatchObject({ packId: 'base', provider: 'youtube', mode: 'classic', audioOutput: 'everyone' });
    expect(room.players).toEqual([
      { id: 'solo-host', name: 'ana', timeline: [], score: 0, tokens: 0, connected: true, startingOptions: [] },
    ]);
  });
});

describe('joinRoom', () => {
  it('suma al jugador conectado y sin cartas', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.joinRoom(room.code, 'p-bea', 'bea');
    expect(room.players[1]).toEqual(
      { id: 'p-bea', name: 'bea', timeline: [], score: 0, tokens: 0, connected: true, startingOptions: [] },
    );
  });

  it('no duplica a quien vuelve a entrar con el mismo id', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.joinRoom(room.code, 'p-bea', 'bea');
    rm.joinRoom(room.code, 'p-bea', 'bea');
    expect(room.players).toHaveLength(2);
  });

  it('rechaza un nombre que ya está en la sala, sin distinguir mayúsculas ni espacios', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    expect(() => rm.joinRoom(room.code, 'otra-ana', ' Ana ')).toThrow('ese nombre');
    expect(room.players).toHaveLength(1);
  });

  it('rechaza unirse con la partida empezada, a una sala llena o inexistente', () => {
    const started = startedRoom(2);
    expect(() => rm.joinRoom(started.code, 'tarde', 'tarde')).toThrow('ya ha comenzado');

    const full = rm.createRoom(`host-${nextHost++}`, 'ana');
    for (let i = 1; i < 8; i++) rm.joinRoom(full.code, `${full.hostId}-p${i}`, `jugador ${i}`);
    expect(() => rm.joinRoom(full.code, 'noveno', 'noveno')).toThrow('llena');

    expect(() => rm.joinRoom('ZZZZ-no', 'x', 'x')).toThrow('no encontrada');
  });
});

describe('reconnectPlayer', () => {
  it('reasigna el socket por nombre y conserva puntaje y línea de tiempo', () => {
    const room = classicRoom(2);
    playCorrectTurn(room.code);
    const host = room.players[0];
    const { score, timeline } = host;
    rm.removePlayer(host.id);
    expect(host.connected).toBe(false);

    rm.reconnectPlayer(room.code, 'ana', 'socket-nuevo');
    expect(host).toMatchObject({ id: 'socket-nuevo', connected: true, score, timeline });
    expect(rm.getRoomByPlayer('socket-nuevo')).toBe(room);
  });

  it('el host que reconecta recupera el rol si nadie lo tomó', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.reconnectPlayer(room.code, 'ana', 'socket-nuevo');
    expect(room.hostId).toBe('socket-nuevo');
  });

  it('falla con un nombre que no está en la sala', () => {
    const room = classicRoom(2);
    expect(() => rm.reconnectPlayer(room.code, 'nadie', 'x')).toThrow('Jugador no encontrado');
  });
});

describe('removePlayer', () => {
  it('en el lobby saca al jugador y pasa el host al siguiente', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.joinRoom(room.code, 'p-bea', 'bea');
    rm.removePlayer(room.hostId);
    expect(room.players.map((p) => p.name)).toEqual(['bea']);
    expect(room.hostId).toBe('p-bea');
  });

  it('en partida lo marca desconectado y, si tenía el turno, lo pasa', () => {
    const room = classicRoom(3);
    rm.removePlayer(room.players[0].id);
    expect(room.players).toHaveLength(3);
    expect(room.players[0].connected).toBe(false);
    expect(room.currentPlayerIndex).toBe(1);
    expect(room.hostId).toBe(room.players[1].id);
  });

  it('borra la sala cuando no queda nadie conectado', () => {
    const room = classicRoom(2);
    rm.removePlayer(room.players[0].id);
    expect(rm.removePlayer(room.players[1].id)).toBeUndefined();
    expect(rm.getRoom(room.code)).toBeUndefined();
  });

  it('quien sale de una partida en curso deja de resolver a esa sala', () => {
    const room = classicRoom(3);
    const leaving = room.players[1].id;
    rm.removePlayer(leaving);
    const next = rm.createRoom(leaving, 'jugador 1');
    expect(rm.getRoomByPlayer(leaving)).toBe(next);
  });
});

describe('jugadores sin celular', () => {
  function oneDeviceRoom() {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.updateConfig(room.code, { mode: 'rosco', roscoSubMode: 'turnos' });
    rm.addLocalPlayer(room.code, ' bea ');
    rm.addLocalPlayer(room.code, 'caro');
    return room;
  }

  it('juegan el rosco, cada uno con su tablero, y siguen en la revancha', () => {
    const room = oneDeviceRoom();
    rm.startGame(room.code);
    expect(room.rosco!.boards).toHaveLength(3);
    rm.returnToLobby(room.code);
    expect(room.players.map((p) => [p.name, !!p.isLocal])).toEqual([['ana', false], ['bea', true], ['caro', true]]);
  });

  it('no repiten nombre, no pasan de 8 y solo se quita a quien no tiene celular', () => {
    const room = oneDeviceRoom();
    expect(() => rm.addLocalPlayer(room.code, 'BEA')).toThrow();
    expect(() => rm.addLocalPlayer(room.code, '  ')).toThrow();
    rm.removeLocalPlayer(room.code, room.players[1].id);
    rm.removeLocalPlayer(room.code, room.hostId);
    expect(room.players.map((p) => p.name)).toEqual(['ana', 'caro']);
    for (let i = room.players.length; i < 8; i++) rm.addLocalPlayer(room.code, `j${i}`);
    expect(() => rm.addLocalPlayer(room.code, 'nueve')).toThrow();
  });

  it('el clásico no parte con ellos y nadie entra con su nombre', () => {
    const room = oneDeviceRoom();
    expect(() => rm.reconnectPlayer(room.code, 'bea', 'intruso')).toThrow();
    rm.updateConfig(room.code, { mode: 'classic' });
    expect(() => rm.startGame(room.code)).toThrow();
    expect(room.status).toBe('lobby');
  });

  it('nunca quedan de host ni sostienen la sala', () => {
    const room = oneDeviceRoom();
    rm.joinRoom(room.code, 'p-dani', 'dani');
    rm.removePlayer(room.hostId);
    expect(room.hostId).toBe('p-dani');
    rm.startGame(room.code);
    expect(rm.removePlayer('p-dani')).toBeUndefined();
    expect(rm.getRoom(room.code)).toBeUndefined();
  });

  it('si se corta el único celular la partida espera y él vuelve como host', () => {
    const room = oneDeviceRoom();
    rm.startGame(room.code);
    expect(rm.holdForLastDevice(room.hostId)).toBe(room);
    expect(room).toMatchObject({ status: 'round_active', currentPlayerIndex: 0 });
    rm.reconnectPlayer(room.code, 'ana', 'ana-de-vuelta');
    expect(room.hostId).toBe('ana-de-vuelta');
    expect(rm.endHold(room.code)).toBeUndefined();
    expect(rm.getRoom(room.code)).toBe(room);
  });

  it('si nadie vuelve la sala se borra, y si entró otro celular queda de host', () => {
    const gone = oneDeviceRoom();
    rm.holdForLastDevice(gone.hostId);
    rm.endHold(gone.code);
    expect(rm.getRoom(gone.code)).toBeUndefined();

    const room = oneDeviceRoom();
    rm.holdForLastDevice(room.hostId);
    rm.joinRoom(room.code, 'p-eli', 'eli');
    expect(rm.endHold(room.code)?.hostId).toBe('p-eli');
  });

  it('con otro celular en la mesa no hay espera', () => {
    const room = oneDeviceRoom();
    rm.joinRoom(room.code, 'p-fer', 'fer');
    expect(rm.holdForLastDevice(room.hostId)).toBeUndefined();
    expect(room.players[0].connected).toBe(true);
  });
});

describe('flipCard y selectPosition', () => {
  it('sacar carta toma la primera del mazo y abre la ronda', () => {
    const room = classicRoom();
    const [top, ...rest] = room.deck;
    const flipped = rm.flipCard(room.code);
    expect(flipped.currentCard).toEqual(top);
    expect(flipped.deck).toEqual(rest);
    expect(flipped.status).toBe('round_active');
    expect(flipped.selectedPosition).toBeNull();
  });

  it('no deja sacar otra carta con una en juego', () => {
    const room = classicRoom();
    rm.flipCard(room.code);
    const left = room.deck.length;
    expect(() => rm.flipCard(room.code)).toThrow();
    expect(room.deck).toHaveLength(left);
  });

  it('no deja sacar carta con el mazo vacío', () => {
    const room = classicRoom();
    room.deck = [];
    expect(() => rm.flipCard(room.code)).toThrow('No hay cartas');
  });

  it('la posición se puede cambiar antes de confirmar', () => {
    const room = classicRoom();
    rm.flipCard(room.code);
    rm.selectPosition(room.code, 0);
    expect(rm.selectPosition(room.code, 1).selectedPosition).toBe(1);
  });
});

describe('startGame en clásico', () => {
  it('reparte el pack elegido entre las cartas iniciales y el mazo', () => {
    const room = classicRoom();
    const baseIds = songs.filter((s) => s.packId === 'base').map((s) => s.id).sort();
    const dealt = room.players.flatMap((p) => p.timeline);
    expect(room.status).toBe('setup');
    expect(room.rosco).toBeNull();
    expect(room.currentPlayerIndex).toBe(0);
    expect([...dealt, ...room.deck].map((s) => s.id).sort()).toEqual(baseIds);
  });

  it('da a cada jugador una carta inicial que no suma puntos', () => {
    const room = classicRoom(3);
    expect(room.players.map((p) => p.timeline.length)).toEqual([1, 1, 1]);
    expect(room.players.map((p) => p.score)).toEqual([0, 0, 0]);
  });

  it('la primera carta ya exige decidir antes o después', () => {
    const room = classicRoom();
    const baseByYear = songs.filter((s) => s.packId === 'base').sort((a, b) => a.year - b.year);
    const earliest = baseByYear[0];
    const latest = baseByYear[baseByYear.length - 1];
    room.players[0].timeline = [earliest];
    room.deck = [latest];

    rm.flipCard(room.code);
    rm.selectPosition(room.code, 0);
    expect(passEveryone(rm.placeCard(room.code)).validationResult).toBe(false);
  });
});

describe('placeCard', () => {
  it('en la posición correcta inserta la carta y suma un punto', () => {
    const room = classicRoom();
    const card = rm.flipCard(room.code).currentCard!;
    const before = activePlayer(room).timeline.length;
    rm.selectPosition(room.code, correctPosition(room));
    const placed = passEveryone(rm.placeCard(room.code));

    expect(placed.status).toBe('validating');
    expect(placed.validationResult).toBe(true);
    expect(activePlayer(placed).score).toBe(1);
    expect(activePlayer(placed).timeline).toHaveLength(before + 1);
    expect(activePlayer(placed).timeline).toContainEqual(card);
  });

  it('en una posición incorrecta no inserta ni suma', () => {
    const room = classicRoom();
    const byYear = [...room.deck].sort((a, b) => a.year - b.year);
    const [oldest, middle, newest] = [byYear[0], byYear[Math.floor(byYear.length / 2)], byYear[byYear.length - 1]];
    room.players[0].timeline = [oldest, newest];
    room.deck = [middle];

    rm.flipCard(room.code);
    rm.selectPosition(room.code, 0);
    const placed = passEveryone(rm.placeCard(room.code));

    expect(placed.validationResult).toBe(false);
    expect(placed.players[0].score).toBe(0);
    expect(placed.players[0].timeline).toEqual([oldest, newest]);
  });

  it('falla si no hay carta o posición elegida', () => {
    const room = classicRoom();
    expect(() => rm.placeCard(room.code)).toThrow('Estado inválido');
  });
});

describe('skipCard', () => {
  it('descarta la carta y vuelve a setup con el mismo jugador', () => {
    const room = classicRoom();
    const deckBefore = room.deck.length;
    rm.flipCard(room.code);
    const skipped = rm.skipCard(room.code);

    expect(skipped.status).toBe('setup');
    expect(skipped.currentCard).toBeNull();
    expect(skipped.currentPlayerIndex).toBe(0);
    expect(skipped.deck).toHaveLength(deckBefore - 1);
    expect(activePlayer(skipped).tokens).toBe(2);
  });

  it('saltar por decisión propia cuesta una ficha', () => {
    const room = classicRoom();
    rm.flipCard(room.code);
    expect(activePlayer(rm.skipCard(room.code, true)).tokens).toBe(1);
  });

  it('sin fichas no se puede saltar por decisión propia', () => {
    const room = classicRoom();
    activePlayer(room).tokens = 0;
    rm.flipCard(room.code);
    expect(() => rm.skipCard(room.code, true)).toThrow('fichas');
    expect(room.status).toBe('round_active');
  });
});

describe('robo', () => {
  it('cada jugador empieza la partida con 2 fichas', () => {
    expect(classicRoom(3).players.map((p) => p.tokens)).toEqual([2, 2, 2]);
  });

  it('al confirmar abre la ventana de robo sin revelar el resultado', () => {
    const { room } = wrongPlacement(2);
    expect(room.status).toBe('stealing');
    expect(room.validationResult).toBeNull();
    expect(room.stealDeadline).not.toBeNull();
  });

  it('da más tiempo hasta que todos los que pueden robar hayan visto un robo', () => {
    const room = classicRoom(3);
    const windows = [1, 2, 3].map(() => {
      rm.flipCard(room.code);
      rm.selectPosition(room.code, 0);
      rm.placeCard(room.code, 1_000);
      const windowMs = room.stealWindowMs;
      expect(room.stealDeadline).toBe(1_000 + windowMs);
      rm.closeSteal(room.code, room.stealDeadline!);
      rm.nextTurn(room.code);
      return windowMs;
    });
    // En el segundo turno aún decide por primera vez quien jugó el primero.
    expect(windows).toEqual([rm.FIRST_STEAL_WINDOW_MS, rm.FIRST_STEAL_WINDOW_MS, rm.STEAL_WINDOW_MS]);
  });

  it('quien duda al final alcanza a elegir lugar, una sola vez', () => {
    const room = classicRoom(3);
    rm.flipCard(room.code);
    rm.selectPosition(room.code, 0);
    rm.placeCard(room.code, 0);
    const original = room.stealDeadline!;
    const [, first, second] = room.players;

    rm.doubtSteal(room.code, first.id, 1_000);
    expect(room.stealDeadline).toBe(original);

    const late = original - 500;
    expect(() => rm.doubtSteal(room.code, first.id, late)).toThrow();
    rm.doubtSteal(room.code, second.id, late);
    expect(room.stealDeadline).toBe(late + rm.STEAL_PICK_MS);
    expect(rm.closeSteal(room.code, original)).toBeUndefined();
  });

  it('si nadie más tiene fichas revela de inmediato', () => {
    const room = classicRoom(2);
    room.players[1].tokens = 0;
    rm.flipCard(room.code);
    rm.selectPosition(room.code, 0);
    expect(rm.placeCard(room.code).status).toBe('validating');
  });

  it('quien roba bien se lleva la carta ordenada en su línea y un punto', () => {
    const { room, card, correctSlot } = wrongPlacement(2);
    const thief = room.players[1];
    rm.stealCard(room.code, thief.id, correctSlot);

    expect(room.status).toBe('validating');
    expect(room.validationResult).toBe(false);
    expect(room.stealWinnerId).toBe(thief.id);
    expect(thief.score).toBe(1);
    expect(thief.tokens).toBe(1);
    expect(thief.timeline).toContainEqual(card);
    expect(thief.timeline.map((s) => s.year)).toEqual([...thief.timeline.map((s) => s.year)].sort((a, b) => a - b));
    expect(room.players[0].timeline).not.toContainEqual(card);
  });

  it('si el jugador del turno acierta, quien robó pierde la ficha y no se lleva nada', () => {
    const room = classicRoom(2);
    const thief = room.players[1];
    const flipped = rm.flipCard(room.code);
    const right = correctPosition(flipped);
    rm.selectPosition(room.code, right);
    rm.placeCard(room.code);
    rm.stealCard(room.code, thief.id, right === 0 ? 1 : 0);

    expect(room.validationResult).toBe(true);
    expect(room.stealWinnerId).toBeNull();
    expect(thief.tokens).toBe(1);
    expect(thief.score).toBe(0);
  });

  it('con varios robos acertados gana el primero que robó', () => {
    const { room, correctSlot, wrongSlot } = wrongPlacement(3);
    const [, first, second] = room.players;
    rm.stealCard(room.code, second.id, wrongSlot);
    rm.stealCard(room.code, first.id, correctSlot);
    expect(room.stealWinnerId).toBe(first.id);
  });

  it('no deja robar el hueco del jugador del turno ni uno ya tomado', () => {
    const { room, correctSlot } = wrongPlacement(3);
    const [, first, second] = room.players;
    expect(() => rm.stealCard(room.code, first.id, 0)).toThrow('no está libre');
    rm.stealCard(room.code, first.id, correctSlot);
    expect(() => rm.stealCard(room.code, second.id, correctSlot)).toThrow('no está libre');
    expect(second.tokens).toBe(2);
  });

  it('el jugador del turno no puede robarse a sí mismo', () => {
    const { room } = wrongPlacement(2);
    expect(() => rm.stealCard(room.code, room.players[0].id, 1)).toThrow('No puedes robar');
  });

  it('al vencer el plazo revela aunque falten jugadores por decidir', () => {
    const { room } = wrongPlacement(3);
    expect(rm.closeSteal(room.code, room.stealDeadline! - 1)).toBeUndefined();
    expect(room.status).toBe('stealing');
    expect(rm.closeSteal(room.code, room.stealDeadline!)?.status).toBe('validating');
  });

  it('si se desconecta el último por decidir, revela', () => {
    const { room } = wrongPlacement(3);
    rm.passSteal(room.code, room.players[1].id);
    rm.removePlayer(room.players[2].id);
    expect(room.status).toBe('validating');
  });
});

describe('awardToken', () => {
  it('da una ficha al jugador del turno una sola vez por turno', () => {
    const room = playCorrectTurn(classicRoom(2).code);
    rm.awardToken(room.code);
    expect(activePlayer(room).tokens).toBe(3);
    expect(() => rm.awardToken(room.code)).toThrow();
  });

  it('no pasa de 5 fichas', () => {
    const room = playCorrectTurn(classicRoom(2).code);
    activePlayer(room).tokens = 5;
    expect(activePlayer(rm.awardToken(room.code)).tokens).toBe(5);
  });

  it('solo se da después de revelar', () => {
    const { room } = wrongPlacement(2);
    expect(() => rm.awardToken(room.code)).toThrow();
  });
});

describe('pregame', () => {
  function choose(room: Room, playerIndex: number, optionIndex = 0) {
    const player = room.players[playerIndex];
    return rm.confirmPregame(room.code, player.id, player.startingOptions[optionIndex]?.id);
  }

  it('en rosco no hay pregame, aun con audio en todos los dispositivos', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.updateConfig(room.code, { audioOutput: 'everyone', mode: 'rosco' });
    expect(rm.startGame(room.code).pregameReadyIds).toBeNull();
  });

  it('en clásico siempre hay pregame, aun sin audio en todos los dispositivos', () => {
    const room = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.updateConfig(room.code, { audioOutput: 'turn' });
    expect(rm.startGame(room.code).pregameReadyIds).toEqual([]);
  });

  it('ofrece 3 canciones a cada jugador y nada en la línea de tiempo', () => {
    const room = startedRoom(3);
    expect(room.players.map((p) => p.startingOptions.length)).toEqual([3, 3, 3]);
    expect(room.players.map((p) => p.timeline)).toEqual([[], [], []]);
  });

  it('la canción elegida abre la línea de tiempo y las otras vuelven al mazo', () => {
    const room = startedRoom(2);
    const [first] = room.players;
    const [, chosen, ...rest] = first.startingOptions;
    const deckBefore = room.deck.length;

    rm.confirmPregame(room.code, first.id, chosen.id);

    expect(first.timeline).toEqual([chosen]);
    expect(first.startingOptions).toEqual([]);
    expect(first.score).toBe(0);
    expect(room.deck).toHaveLength(deckBefore + 2);
    expect(room.deck).toEqual(expect.arrayContaining(rest));
  });

  it('rechaza una canción que no está entre las opciones del jugador', () => {
    const room = startedRoom(2);
    const [first, second] = room.players;
    expect(() => rm.confirmPregame(room.code, first.id, second.startingOptions[0].id)).toThrow('opciones');
  });

  it('no deja sacar carta hasta que todos eligen', () => {
    const room = startedRoom(2);
    expect(() => rm.flipCard(room.code)).toThrow('todavía no empieza');

    choose(room, 0);
    choose(room, 0);
    expect(room.pregameReadyIds).toEqual([room.players[0].id]);

    choose(room, 1);
    expect(room.pregameReadyIds).toBeNull();
    expect(rm.flipCard(room.code).status).toBe('round_active');
  });

  it('no espera a quien se desconecta y le asigna una de sus opciones', () => {
    const room = startedRoom(3);
    const gone = room.players[2];
    const options = [...gone.startingOptions];
    choose(room, 0);
    choose(room, 1);
    rm.removePlayer(gone.id);

    expect(room.pregameReadyIds).toBeNull();
    expect(gone.timeline).toHaveLength(1);
    expect(options).toContainEqual(gone.timeline[0]);
  });

  it('conserva la elección de quien reconecta', () => {
    const room = startedRoom(3);
    const second = room.players[1];
    choose(room, 1);
    rm.reconnectPlayer(room.code, second.name, 'socket-nuevo');
    expect(room.pregameReadyIds).toEqual(['socket-nuevo']);
  });

  it('el host puede empezar sin esperar y quien no eligió recibe una de sus opciones', () => {
    const room = startedRoom(2);
    const skipped = rm.skipPregame(room.code);
    expect(skipped.pregameReadyIds).toBeNull();
    expect(skipped.players.map((p) => p.timeline.length)).toEqual([1, 1]);
    expect(skipped.players.every((p) => p.startingOptions.length === 0)).toBe(true);
  });
});

describe('nextTurn', () => {
  it('pasa al siguiente jugador conectado', () => {
    const room = classicRoom(3);
    playCorrectTurn(room.code);
    expect(rm.nextTurn(room.code).currentPlayerIndex).toBe(1);
    playCorrectTurn(room.code);
    expect(rm.nextTurn(room.code).currentPlayerIndex).toBe(2);
    playCorrectTurn(room.code);
    expect(rm.nextTurn(room.code).currentPlayerIndex).toBe(0);
  });

  it('termina la partida cuando alguien llega a 7 puntos', () => {
    const room = classicRoom();
    room.players[0].score = 6;
    playCorrectTurn(room.code);
    expect(rm.nextTurn(room.code).status).toBe('finished');
  });

  it('termina la partida cuando se acaba el mazo', () => {
    const room = classicRoom();
    room.deck = room.deck.slice(0, 1);
    playCorrectTurn(room.code);
    expect(rm.nextTurn(room.code).status).toBe('finished');
  });
});

describe('pausa', () => {
  it('se puede pausar antes de sacar carta y durante la revelación', () => {
    const room = classicRoom();
    expect(rm.pauseGame(room.code).paused).toBe(true);
    rm.resumeGame(room.code);
    expect(playCorrectTurn(room.code).status).toBe('validating');
    expect(rm.pauseGame(room.code).paused).toBe(true);
  });

  it('no se puede pausar con la canción sonando, en la ventana de robo ni en el pregame', () => {
    expect(() => rm.pauseGame(startedRoom(2).code)).toThrow();
    const room = classicRoom(3);
    const flipped = rm.flipCard(room.code);
    expect(() => rm.pauseGame(room.code)).toThrow();
    rm.selectPosition(room.code, correctPosition(flipped));
    expect(rm.placeCard(room.code).status).toBe('stealing');
    expect(() => rm.pauseGame(room.code)).toThrow();
  });

  it('en pausa no se saca carta, no se avanza ni se da ficha', () => {
    const room = classicRoom();
    rm.pauseGame(room.code);
    expect(() => rm.flipCard(room.code)).toThrow();
    rm.resumeGame(room.code);
    playCorrectTurn(room.code);
    rm.pauseGame(room.code);
    expect(() => rm.nextTurn(room.code)).toThrow();
    expect(() => rm.awardToken(room.code)).toThrow();
    rm.resumeGame(room.code);
    expect(rm.nextTurn(room.code).status).toBe('setup');
  });

  it('la revancha del rosco recuerda las canciones que ya sonaron', () => {
    const lobby = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.updateConfig(lobby.code, { mode: 'rosco' });
    const room = rm.startGame(lobby.code);
    const heard = room.rosco!.boards[0][0].song!.id;
    rm.roscoSkip(room.code);
    expect(rm.returnToLobby(room.code).roscoPlayed).toEqual([heard]);
    expect(rm.startGame(room.code).rosco!.last).toBeNull();
  });

  it('en el rosco se pausa en cualquier letra y congela las jugadas del host', () => {
    const lobby = rm.createRoom(`host-${nextHost++}`, 'ana');
    rm.joinRoom(lobby.code, 'p-rosco', 'bea');
    rm.updateConfig(lobby.code, { mode: 'rosco' });
    const room = rm.startGame(lobby.code);
    rm.pauseGame(room.code);
    expect(() => rm.roscoSkip(room.code)).toThrow();
    rm.resumeGame(room.code);
    expect(() => rm.roscoSkip(room.code)).not.toThrow();
  });
});

describe('ajustes en partida', () => {
  it('solo deja cambiar dónde suena la música', () => {
    const room = classicRoom();
    rm.updateConfig(room.code, { audioOutput: 'host', mode: 'rosco', packId: 'chile' });
    expect(room.config).toMatchObject({ audioOutput: 'host', mode: 'classic', packId: 'base' });
  });
});

describe('salir de la partida', () => {
  it('terminar lleva a los resultados con el marcador actual', () => {
    const room = classicRoom();
    playCorrectTurn(room.code);
    const ended = rm.endGame(room.code);
    expect(ended.status).toBe('finished');
    expect(ended.players[0].score).toBe(1);
  });

  it('volver al lobby conserva la mesa conectada y borra la partida', () => {
    const room = classicRoom(3);
    playCorrectTurn(room.code);
    rm.removePlayer(room.players[2].id);
    rm.pauseGame(room.code);
    const lobby = rm.returnToLobby(room.code);
    expect(lobby).toMatchObject({ status: 'lobby', paused: false, deck: [], currentCard: null, rosco: null });
    expect(lobby.players.map((p) => p.name)).toEqual(['ana', 'jugador 1']);
    expect(lobby.players.every((p) => p.score === 0 && p.timeline.length === 0)).toBe(true);
    expect(rm.startGame(lobby.code).status).toBe('setup');
  });
});
