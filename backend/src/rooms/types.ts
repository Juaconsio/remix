// Tipos equivalentes en frontend: frontend/src/types/socket.ts (RoomPlayer, RoomConfig, RoomStatus, Room)
import type { Song, MusicProvider } from '../types.js';

export interface RoomPlayer {
  id: string;
  name: string;
  timeline: Song[];
  score: number;
  tokens: number;
  /** Ya le tocó decidir un robo: su mesa vuelve a la ventana corta. */
  knowsSteal?: boolean;
  connected: boolean;
  /** Juega sin celular propio: el host lo agrega y marca sus puntos. Solo en rosco. */
  isLocal?: boolean;
  startingOptions: Song[];
}

export interface Steal {
  playerId: string;
  // null cuando el jugador pasó sin robar.
  position: number | null;
}

export type GameMode = 'classic' | 'rosco';

export type RoscoSubMode = 'paralelo' | 'turnos';

export type LetterStatus = 'pending' | 'active' | 'correct' | 'wrong' | 'passed';

export interface RoscoCell {
  letter: string;
  // null cuando publicRoom.ts redacta la respuesta para quien aún no debe verla.
  song: Song | null;
  acceptTitle: boolean;
  acceptArtist: boolean;
  status: LetterStatus;
  guessedTitle: boolean;
  guessedArtist: boolean;
  wonBy: string | null;
}

export interface RoscoPlay {
  letter: string;
  // null si se pasó la letra: vuelve en la siguiente vuelta y todavía es la respuesta.
  song: Song | null;
  status: 'correct' | 'wrong' | 'passed';
  playerId: string | null;
  points: number;
}

export interface RoscoState {
  subMode: RoscoSubMode;
  boards: RoscoCell[][];
  /** Aciertos seguidos en este turno: al llegar al tope juega el siguiente. Solo en `turnos`. */
  streak: number;
  /** Lo último que juzgó el host: toda la mesa ve la respuesta y quién sumó. */
  last: RoscoPlay | null;
}

export type AudioOutput = 'everyone' | 'turn' | 'host';

export interface RoomConfig {
  packId: string;
  provider: MusicProvider;
  audioOutput: AudioOutput;
  mode: GameMode;
  roscoSubMode: RoscoSubMode;
  roscoPackId: string;
}

export type RoomStatus = 'lobby' | 'setup' | 'round_active' | 'stealing' | 'validating' | 'finished';

export interface Room {
  code: string;
  hostId: string;
  players: RoomPlayer[];
  config: RoomConfig;
  status: RoomStatus;
  deck: Song[];
  currentPlayerIndex: number;
  currentCard: Song | null;
  selectedPosition: number | null;
  validationResult: boolean | null;
  steals: Steal[];
  stealDeadline: number | null;
  stealWindowMs: number;
  /** Quiénes ya dijeron "no le creo" en esta jugada y pueden estar eligiendo lugar. */
  doubterIds: string[];
  stealWinnerId: string | null;
  tokenAwarded: boolean;
  rosco: RoscoState | null;
  /** Canciones que esta mesa ya jugó en el rosco: la revancha prefiere las demás. */
  roscoPlayed: string[];
  pregameReadyIds: string[] | null;
  paused: boolean;
}
