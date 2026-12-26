import { useLayoutEffect, useRef } from 'react';
import { ScoreChip } from './ScoreChip';
import type { RoomPlayer } from '../../types/socket';

interface ScoreRowProps {
  players: RoomPlayer[];
  turnPlayerId: string | null;
  goal?: number;
}

/** El marcador de la mesa en una sola fila: si no cabe, se desliza y sigue a quien juega. */
export function ScoreRow({ players, turnPlayerId, goal }: ScoreRowProps) {
  const row = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = row.current;
    const chip = box?.querySelector<HTMLElement>('[data-turno]');
    if (!box || !chip) return;
    box.scrollLeft = chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2;
  }, [turnPlayerId, players.length]);

  return (
    // pt-3 -mt-3 deja asomar el "+1", que flota sobre la ficha y si no se recortaría.
    <div ref={row} className="relative flex gap-1.5 overflow-x-auto overscroll-x-contain px-5 pt-3 -mt-3 pb-3 [scrollbar-width:none]">
      {players.map((p) => (
        <ScoreChip key={p.id} player={p} isTurn={p.id === turnPlayerId} goal={goal} />
      ))}
    </div>
  );
}
