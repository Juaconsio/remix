import { describe, expect, it } from 'vitest';
import type { Room, RoomPlayer } from './types.js';
import type { Song } from '../types.js';
import { deriveLetter, buildCells, dealBoards, type RoscoEntry } from './roscoPacks.js';
import {
  answerCorrect,
  answerWrong,
  awardLetter,
  boardFor,
  firstActiveIndex,
  pasapalabra,
  playedSongIds,
  releaseTurn,
  renamePlayer,
  skipLetter,
} from './rosco.js';

function song(id: string, title: string, artist: string): Song {
  return {
    id,
    title,
    artist,
    year: 2000,
    deezerId: 1,
    providerIds: {},
    previewUrl: '',
    hookStart: 0,
    hookDuration: 15,
    difficulty: 1,
    decade: '00s',
    genre: [],
    explicit: false,
    packId: 'base',
  };
}

function entries(...titles: string[]): RoscoEntry[] {
  return titles.map((title, i) => ({
    letter: deriveLetter(title),
    song: song(`s${i}`, title, `Artista ${i}`),
    acceptTitle: true,
    acceptArtist: true,
  }));
}

function player(id: string, name: string): RoomPlayer {
  return { id, name, timeline: [], score: 0, tokens: 0, connected: true, startingOptions: [] };
}

function room(subMode: 'paralelo' | 'turnos', packEntries: RoscoEntry[], names = ['ana', 'beto']): Room {
  const players = names.map((n, i) => player(`p${i}`, n));
  return {
    code: 'TEST',
    hostId: 'p0',
    players,
    config: {
      packId: 'base',
      provider: 'deezer',
      audioOutput: 'turn',
      mode: 'rosco',
      roscoSubMode: subMode,
      roscoPackId: 'rosco-muestra',
    },
    status: 'round_active',
    deck: [],
    currentPlayerIndex: 0,
    currentCard: null,
    selectedPosition: null,
    validationResult: null,
    steals: [],
    stealDeadline: null,
    stealWindowMs: 10_000,
    doubterIds: [],
    stealWinnerId: null,
    tokenAwarded: false,
    rosco: {
      subMode,
      boards: subMode === 'paralelo' ? [buildCells(packEntries)] : players.map(() => buildCells(packEntries)),
      streak: 0,
      last: null,
    },
    roscoPlayed: [],
    pregameReadyIds: null,
    paused: false,
  };
}

describe('deriveLetter', () => {
  it('ignora el artículo inicial', () => {
    expect(deriveLetter('La Bamba')).toBe('B');
    expect(deriveLetter('The Wall')).toBe('W');
  });

  it('no confunde la preposición "a" con un artículo', () => {
    expect(deriveLetter('A Dios le pido')).toBe('A');
  });

  it('quita acentos pero conserva la Ñ', () => {
    expect(deriveLetter('Ángel')).toBe('A');
    expect(deriveLetter('Ñañita')).toBe('Ñ');
  });

  it('salta caracteres no alfabéticos iniciales', () => {
    expect(deriveLetter('¿Dónde estás?')).toBe('D');
  });
});

describe('dealBoards', () => {
  // 12 letras con 4 canciones cada una.
  const catalog = 'ABCDEFGHIJKM'.split('').flatMap((letter) =>
    [1, 2, 3, 4].map((n) => song(`${letter}${n}`, `${letter} ${n}`, `Artista ${n}`)));
  const ids = (boards: RoscoEntry[][]) => boards.flat().map((e) => e.song.id);

  it('deja una canción por letra, ordenadas', () => {
    const [board] = dealBoards([song('a', 'Zorro', 'x'), song('b', 'Bamba', 'y'), song('c', 'Zapato', 'z')], 1);
    expect(board.map((e) => e.letter)).toEqual(['B', 'Z']);
  });

  it('por turnos todos juegan las mismas letras sin compartir ninguna canción', () => {
    const boards = dealBoards(catalog, 3);
    expect(boards).toHaveLength(3);
    for (const board of boards) expect(board.map((e) => e.letter)).toEqual(boards[0].map((e) => e.letter));
    expect(new Set(ids(boards)).size).toBe(36);
  });

  it('deja fuera la letra que no alcanza para todos', () => {
    const boards = dealBoards([...catalog, song('z', 'Zorro', 'x')], 2);
    expect(boards[0].map((e) => e.letter)).not.toContain('Z');
  });

  it('trata como una sola la canción que está en dos packs', () => {
    const boards = dealBoards([song('g1', 'Gasolina', 'x'), song('g2', 'Gasolina', 'x')], 2);
    expect(boards).toEqual([[], []]);
  });

  it('la revancha usa canciones nuevas mientras alcancen', () => {
    const first = ids(dealBoards(catalog, 2));
    const second = ids(dealBoards(catalog, 2, first));
    expect(second).toHaveLength(24);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
  });

  it('repite canciones antes que dejar la partida sin letras', () => {
    const [board] = dealBoards(catalog, 1, catalog.map((s) => s.id));
    expect(board).toHaveLength(10);
  });
});

describe('última jugada', () => {
  it('muestra la canción, quién sumó y cuánto', () => {
    const r = room('paralelo', entries('Alfa', 'Beta'));
    awardLetter(r, 'p1', { title: true, artist: true });
    expect(r.rosco!.last).toMatchObject({ letter: 'A', status: 'correct', playerId: 'p1', points: 2, song: { title: 'Alfa' } });

    skipLetter(r);
    expect(r.rosco!.last).toMatchObject({ letter: 'B', status: 'wrong', playerId: null, points: 0, song: { title: 'Beta' } });
  });

  it('por turnos dice quién falló, y al pasar no revela la canción', () => {
    const r = room('turnos', entries('Alfa', 'Beta'));
    answerWrong(r);
    expect(r.rosco!.last).toMatchObject({ status: 'wrong', playerId: 'p0', song: { title: 'Alfa' } });

    pasapalabra(r);
    expect(r.rosco!.last).toMatchObject({ status: 'passed', playerId: 'p1', song: null });
  });

  it('solo cuenta como jugadas las canciones que sonaron', () => {
    const r = room('paralelo', entries('Alfa', 'Beta', 'Ceta'));
    skipLetter(r);
    expect(playedSongIds(r)).toEqual(['s0']);
  });

  it('quien reconecta conserva los puntos de las letras que ganó', () => {
    const r = room('paralelo', entries('Alfa', 'Beta'));
    awardLetter(r, 'p1', { title: true, artist: true });
    r.players[1].id = 'nuevo';
    renamePlayer(r, 'p1', 'nuevo');
    skipLetter(r);
    expect(r.players[1].score).toBe(2);
  });
});

describe('modo paralelo', () => {
  it('suma 2 puntos por título y artista, y 1 por sólo título', () => {
    const r = room('paralelo', entries('Alfa', 'Beta'));

    expect(awardLetter(r, 'p1', { title: true, artist: true })).toBe(true);
    expect(r.players[1].score).toBe(2);

    expect(awardLetter(r, 'p0', { title: true, artist: false })).toBe(true);
    expect(r.players[0].score).toBe(1);
  });

  it('rechaza una adjudicación sin ninguna parte acertada', () => {
    const r = room('paralelo', entries('Alfa'));
    expect(awardLetter(r, 'p1', { title: false, artist: false })).toBe(false);
    expect(firstActiveIndex(boardFor(r, 0)!)).toBe(0);
  });

  it('termina la partida cuando se agota el tablero compartido', () => {
    const r = room('paralelo', entries('Alfa', 'Beta'));
    skipLetter(r);
    skipLetter(r);
    expect(r.status).toBe('finished');
  });
});

describe('modo por turnos', () => {
  it('mantiene el turno al acertar y lo cede al fallar', () => {
    const r = room('turnos', entries('Alfa', 'Beta', 'Ceta'));

    answerCorrect(r, { title: true, artist: false });
    expect(r.currentPlayerIndex).toBe(0);

    answerWrong(r);
    expect(r.currentPlayerIndex).toBe(1);
  });

  it('tras 3 aciertos seguidos juega el siguiente, y la racha parte de cero', () => {
    const r = room('turnos', entries('Alfa', 'Beta', 'Ceta', 'Delta', 'Eco'));
    const hit = () => answerCorrect(r, { title: true, artist: false });
    hit(); hit();
    expect(r.currentPlayerIndex).toBe(0);
    hit();
    expect(r).toMatchObject({ currentPlayerIndex: 1, rosco: { streak: 0 } });
  });

  it('quien queda solo sigue jugando aunque llegue al tope', () => {
    const r = room('turnos', entries('Alfa', 'Beta', 'Ceta', 'Delta'), ['ana']);
    for (let i = 0; i < 4; i++) answerCorrect(r, { title: true, artist: false });
    expect(r.status).toBe('finished');
  });

  it('una sola persona juega el rosco completo, con pasadas y fallos', () => {
    const r = room('turnos', entries('Alfa', 'Beta', 'Ceta', 'Delta', 'Eco'), ['ana']);
    pasapalabra(r);
    for (let i = 0; i < 3; i++) answerCorrect(r, { title: true, artist: false });
    answerWrong(r);
    expect(r).toMatchObject({ status: 'round_active', currentPlayerIndex: 0 });
    answerCorrect(r, { title: true, artist: false });
    expect(r).toMatchObject({ status: 'finished' });
    expect(r.players[0].score).toBe(4);
  });

  it('quien completa su rosco cede el turno', () => {
    const r = room('turnos', entries('Alfa'));
    answerCorrect(r, { title: true, artist: false });
    expect(r.currentPlayerIndex).toBe(1);
  });

  it('reabre la letra pasada en la vuelta siguiente', () => {
    const r = room('turnos', entries('Alfa', 'Beta'), ['ana']);

    pasapalabra(r);
    expect(firstActiveIndex(boardFor(r, 0)!)).toBe(1);

    answerCorrect(r, { title: true, artist: true });
    expect(firstActiveIndex(boardFor(r, 0)!)).toBe(0);
    expect(boardFor(r, 0)![0].status).toBe('passed');
  });

  it('puntúa cada tablero por separado', () => {
    const r = room('turnos', entries('Alfa', 'Beta'));

    answerCorrect(r, { title: true, artist: true });
    expect(r.players[0].score).toBe(2);
    expect(r.players[1].score).toBe(0);
  });

  it('salta a un jugador conectado cuando el activo se cae', () => {
    const r = room('turnos', entries('Alfa', 'Beta'), ['ana', 'beto', 'caro']);
    r.players[1].connected = false;

    releaseTurn(r);
    expect(r.currentPlayerIndex).toBe(2);
  });
});

describe('fin de partida', () => {
  it('no espera al tablero de un jugador desconectado', () => {
    const r = room('turnos', entries('Alfa'), ['ana', 'beto']);
    r.players[1].connected = false;

    answerWrong(r);
    expect(r.status).toBe('finished');
  });
});
