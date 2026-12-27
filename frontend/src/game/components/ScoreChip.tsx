import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import type { RoomPlayer } from '../../types/socket';

interface ShownScore {
  score: number;
  gain: number;
  times: number;
}

interface ScoreChipProps {
  player: RoomPlayer;
  isTurn: boolean;
  /** Puntaje con que se gana, si el modo tiene uno: se muestra "3/7" en vez de "3 pts". */
  goal?: number;
}

export function ScoreChip({ player, isTurn, goal }: ScoreChipProps) {
  const [shown, setShown] = useState<ShownScore>({ score: player.score, gain: 0, times: 0 });
  if (player.score !== shown.score) {
    setShown({ score: player.score, gain: player.score - shown.score, times: shown.times + 1 });
  }
  const unit = player.score === 1 ? 'pt' : 'pts';

  return (
    <div
      data-turno={isTurn || undefined}
      className={cn(
        'relative flex shrink-0 items-baseline gap-1.5 px-2.5 py-1',
        isTurn ? 'bg-cream text-ground' : 'bg-tono-2',
        !player.connected && 'opacity-40',
      )}
    >
      <span className={"font-display truncate max-w-20"} style={{ fontSize: 16, fontWeight: 700 }}>{player.name}</span>
      <span className="font-display" style={{ fontSize: 20, fontWeight: 900, lineHeight: 1 }}>
        {player.score}
        {goal && <span className="font-label opacity-70">/{goal}</span>}
      </span>
      {!goal && <span className="font-label opacity-70">{unit}</span>}
      <AnimatePresence>
        {shown.gain > 0 && (
          <motion.span
            key={shown.times}
            className="absolute -top-3 right-1 bg-success text-ground px-1.5 font-display"
            style={{ fontSize: 15, fontWeight: 900 }}
            initial={{ opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: [6, -4, -6, -10], scale: [0.8, 1.1, 1, 1] }}
            transition={{ duration: 1.6, times: [0, 0.15, 0.75, 1] }}
            aria-hidden="true"
          >
            +{shown.gain}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
