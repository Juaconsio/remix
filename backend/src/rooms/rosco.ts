import type { Room, RoscoCell, RoscoPlay, RoscoSubMode, RoomPlayer } from './types.js';

/** Con más, quien sabe mucho juega solo y la mesa espera. */
export const MAX_STREAK = 3;

export interface Award {
  title: boolean;
  artist: boolean;
}

export function firstActiveIndex(board: RoscoCell[]): number {
  const pending = board.findIndex((c) => c.status === 'pending');
  if (pending !== -1) return pending;
  return board.findIndex((c) => c.status === 'passed');
}

export function boardDone(board: RoscoCell[]): boolean {
  return firstActiveIndex(board) === -1;
}

export function boardFor(room: Room, playerIndex: number): RoscoCell[] | null {
  if (!room.rosco) return null;
  return room.rosco.subMode === 'paralelo'
    ? room.rosco.boards[0] ?? null
    : room.rosco.boards[playerIndex] ?? null;
}

function cellPoints(cell: RoscoCell): number {
  return (cell.guessedTitle ? 1 : 0) + (cell.guessedArtist ? 1 : 0);
}

function recalcScores(players: RoomPlayer[], boards: RoscoCell[][], subMode: RoscoSubMode): void {
  players.forEach((player, i) => {
    let score = 0;
    if (subMode === 'paralelo') {
      for (const cell of boards[0]) if (cell.wonBy === player.id) score += cellPoints(cell);
    } else {
      for (const cell of boards[i] ?? []) score += cellPoints(cell);
    }
    player.score = score;
  });
}

function nextPlayable(room: Room, from: number): number {
  const n = room.players.length;
  for (let step = 1; step <= n; step++) {
    const index = (from + step) % n;
    if (!room.players[index].connected) continue;
    const board = boardFor(room, index);
    if (board && !boardDone(board)) return index;
  }
  return -1;
}

function settle(room: Room): void {
  if (!room.rosco) return;
  recalcScores(room.players, room.rosco.boards, room.rosco.subMode);

  // Contar el tablero de un desconectado deja la partida sin final posible.
  const pending = room.rosco.subMode === 'paralelo'
    ? !boardDone(room.rosco.boards[0])
    : room.rosco.boards.some((board, i) => room.players[i]?.connected && !boardDone(board));

  if (!pending) room.status = 'finished';
}

function describePlay(room: Room, cell: RoscoCell): RoscoPlay {
  const status = cell.status as RoscoPlay['status'];
  const answered = room.rosco!.subMode === 'turnos' ? room.players[room.currentPlayerIndex]?.id ?? null : null;
  return {
    letter: cell.letter,
    song: status === 'passed' ? null : cell.song,
    status,
    playerId: cell.wonBy ?? answered,
    points: cellPoints(cell),
  };
}

/** Las canciones que la mesa ya escuchó, incluidas las que pasó. */
export function playedSongIds(room: Room): string[] {
  const heard = room.rosco?.boards.flat().filter((cell) => cell.status !== 'pending') ?? [];
  return heard.flatMap((cell) => (cell.song ? [cell.song.id] : []));
}

/** Quien reconecta llega con otro id: sin esto pierde las letras que ganó. */
export function renamePlayer(room: Room, oldId: string, newId: string): void {
  if (!room.rosco) return;
  room.rosco.boards.flat().forEach((cell) => { if (cell.wonBy === oldId) cell.wonBy = newId; });
  if (room.rosco.last?.playerId === oldId) room.rosco.last.playerId = newId;
}

function judge(room: Room, resolve: (cell: RoscoCell) => boolean): boolean {
  const board = boardFor(room, room.currentPlayerIndex);
  if (!board || room.status !== 'round_active') return false;
  const index = firstActiveIndex(board);
  if (index === -1) return false;
  const cell = board[index];
  if (!resolve(cell)) return false;
  room.rosco!.last = describePlay(room, cell);
  settle(room);
  return true;
}

export function awardLetter(room: Room, playerId: string, award: Award): boolean {
  if (room.rosco?.subMode !== 'paralelo') return false;
  if (!room.players.some((p) => p.id === playerId)) return false;

  return judge(room, (cell) => {
    const guessedTitle = award.title && cell.acceptTitle;
    const guessedArtist = award.artist && cell.acceptArtist;
    if (!guessedTitle && !guessedArtist) return false;
    cell.status = 'correct';
    cell.guessedTitle = guessedTitle;
    cell.guessedArtist = guessedArtist;
    cell.wonBy = playerId;
    return true;
  });
}

export function skipLetter(room: Room): boolean {
  if (room.rosco?.subMode !== 'paralelo') return false;
  return judge(room, (cell) => { cell.status = 'wrong'; return true; });
}

export function answerCorrect(room: Room, award: Award): boolean {
  if (room.rosco?.subMode !== 'turnos') return false;

  const resolved = judge(room, (cell) => {
    const guessedTitle = award.title && cell.acceptTitle;
    const guessedArtist = award.artist && cell.acceptArtist;
    if (!guessedTitle && !guessedArtist) return false;
    cell.status = 'correct';
    cell.guessedTitle = guessedTitle;
    cell.guessedArtist = guessedArtist;
    cell.wonBy = room.players[room.currentPlayerIndex]?.id ?? null;
    return true;
  });
  if (!resolved || room.status === 'finished') return resolved;

  room.rosco.streak += 1;
  const board = boardFor(room, room.currentPlayerIndex);
  if (room.rosco.streak >= MAX_STREAK || !board || boardDone(board)) passTurn(room);
  return true;
}

export function answerWrong(room: Room): boolean {
  return endTurnWith(room, 'wrong');
}

export function pasapalabra(room: Room): boolean {
  return endTurnWith(room, 'passed');
}

function endTurnWith(room: Room, status: 'wrong' | 'passed'): boolean {
  if (room.rosco?.subMode !== 'turnos') return false;

  const resolved = judge(room, (cell) => { cell.status = status; return true; });
  if (!resolved || room.status === 'finished') return resolved;

  passTurn(room);
  return true;
}

export function releaseTurn(room: Room): void {
  if (room.rosco?.subMode === 'turnos') passTurn(room);
}

function passTurn(room: Room): void {
  if (room.rosco) room.rosco.streak = 0;
  const next = nextPlayable(room, room.currentPlayerIndex);
  if (next !== -1) room.currentPlayerIndex = next;
}
