import { describe, expect, it } from 'vitest';
import { nextLetter } from './rosco';
import type { Room, RoscoCell } from '../types/socket';

const cell = (letter: string, status: RoscoCell['status'] = 'pending') => ({ letter, status }) as RoscoCell;

function turnos(streak: number, boards: RoscoCell[][]): Room {
  return {
    currentPlayerIndex: 0,
    players: boards.map((_, i) => ({ id: `p${i}`, connected: true })),
    rosco: { subMode: 'turnos', boards, streak, last: null },
  } as unknown as Room;
}

describe('nextLetter por turnos', () => {
  const boards = () => [[cell('A'), cell('B')], [cell('A'), cell('B')]];

  it('un acierto mantiene el turno hasta llegar al tope', () => {
    expect(nextLetter(turnos(1, boards()), 'hit')).toMatchObject({ playerIndex: 0, cell: { letter: 'B' } });
    expect(nextLetter(turnos(2, boards()), 'hit')).toMatchObject({ playerIndex: 1, cell: { letter: 'A' } });
  });

  it('quien completa su rosco cede el turno', () => {
    expect(nextLetter(turnos(0, [[cell('A')], [cell('A')]]), 'hit')).toMatchObject({ playerIndex: 1 });
  });
});
