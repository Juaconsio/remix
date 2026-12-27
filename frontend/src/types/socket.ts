import type { Song, MusicProvider } from './game';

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
  // null cuando el servidor redacta la respuesta para quien aún no debe verla.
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

export interface Award {
  title: boolean;
  artist: boolean;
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

// Eventos cliente → servidor
export interface ClientToServerEvents {
  'room:create': (payload: { playerName: string }) => void;
  'room:join': (payload: { code: string; playerName: string }) => void;
  'room:rejoin': (payload: { code: string; playerName: string }) => void;
  'room:config': (payload: Partial<RoomConfig>) => void;
  'room:player:add': (payload: { playerName: string }) => void;
  'room:player:remove': (payload: { playerId: string }) => void;
  'game:start': () => void;
  'game:flip': () => void;
  'game:select': (payload: { position: number | null }) => void;
  'game:place': () => void;
  'game:next': () => void;
  'game:audio:started': () => void;
  'game:pregame:ready': (payload: { songId?: string }) => void;
  'game:pregame:skip': () => void;
  'game:skip': (payload: { paid: boolean }) => void;
  'game:steal': (payload: { position: number }) => void;
  'game:steal:pass': () => void;
  'game:steal:doubt': () => void;
  'game:token:award': () => void;
  'game:pause': () => void;
  'game:resume': () => void;
  'game:end': () => void;
  'game:lobby': () => void;
  'rosco:award': (payload: { playerId: string; award: Award }) => void;
  'rosco:skip': () => void;
  'rosco:correct': (payload: { award: Award }) => void;
  'rosco:wrong': () => void;
  'rosco:pass': () => void;
}

// Eventos servidor → cliente
export interface ServerToClientEvents {
  'room:joined': (payload: { room: Room; yourPlayerId: string }) => void;
  'room:error': (payload: { message: string }) => void;
  'room:updated': (payload: { room: Room }) => void;
  'game:state': (payload: { room: Room }) => void;
  'game:audio:play': (payload: {
    trackId: string;
    provider: MusicProvider;
    hookStart: number;
    hookDuration: number;
  }) => void;
}
