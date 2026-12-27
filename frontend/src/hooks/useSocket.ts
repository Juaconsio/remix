import { createContext, useContext } from 'react';
import type { Award, Room, RoomConfig } from '../types/socket';
import type { ServerToClientEvents } from '../types/socket';

export interface SocketContextValue {
  room: Room | null;
  myPlayerId: string | null;
  error: string | null;
  connected: boolean;
  createRoom: (playerName: string) => void;
  joinRoom: (code: string, playerName: string) => void;
  leaveRoom: () => void;
  updateConfig: (config: Partial<RoomConfig>) => void;
  addLocalPlayer: (playerName: string) => void;
  removeLocalPlayer: (playerId: string) => void;
  startGame: () => void;
  flipCard: () => void;
  selectPosition: (position: number | null) => void;
  placeCard: () => void;
  nextTurn: () => void;
  skipCard: (paid: boolean) => void;
  stealCard: (position: number) => void;
  passSteal: () => void;
  doubtSteal: () => void;
  awardToken: () => void;
  roscoAward: (playerId: string, award: Award) => void;
  roscoSkip: () => void;
  roscoCorrect: (award: Award) => void;
  roscoWrong: () => void;
  roscoPass: () => void;
  notifyAudioStarted: () => void;
  confirmPregame: (songId?: string) => void;
  skipPregame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: () => void;
  returnToLobby: () => void;
  onAudioPlay: (handler: ServerToClientEvents['game:audio:play']) => () => void;
}

export const SocketContext = createContext<SocketContextValue | null>(null);

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
