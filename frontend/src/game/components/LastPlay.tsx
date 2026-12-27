import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Icon } from './Icon';
import { cn } from '../../utils/cn';
import type { RoomPlayer, RoscoPlay } from '../../types/socket';

const LETTER_TONE: Record<RoscoPlay['status'], string> = {
  correct: 'bg-success text-ground',
  wrong: 'bg-signal text-ground',
  passed: 'bg-tono-2',
};

/** La letra recién jugada, a la vista de toda la mesa: qué canción era y quién sumó. */
export function LastPlay({ play, players }: { play: RoscoPlay; players: RoomPlayer[] }) {
  const prefersReduced = useReducedMotion() ?? false;
  const name = players.find((p) => p.id === play.playerId)?.name;

  return (
    <div className="px-5 pb-2" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${play.letter}-${play.status}-${play.playerId}`}
          className="flex h-13 items-center gap-3 bg-tono-1 pr-3"
          initial={{ opacity: 0, y: prefersReduced ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <span className={cn('font-display grid h-full w-12 shrink-0 place-items-center', LETTER_TONE[play.status])} style={{ fontSize: 24, fontWeight: 900 }}>
            {play.letter}
          </span>
          <span className="min-w-0 flex-1">
            {play.song ? (
              <>
                <span className="font-display block truncate" style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.15 }}>{play.song.title}</span>
                <span className="font-label block truncate opacity-70">{play.song.artist}</span>
              </>
            ) : (
              <span className="font-display" style={{ fontSize: 17, fontWeight: 900 }}>paso.</span>
            )}
          </span>
          <span className="font-display flex shrink-0 items-center gap-1.5" style={{ fontSize: 16, fontWeight: 700 }}>
            <span className="max-w-20 truncate">{name ?? 'nadie'}</span>
            {play.status === 'correct' && <span className="bg-success px-1.5 text-ground" style={{ fontWeight: 900 }}>+{play.points}</span>}
            {play.status === 'wrong' && name && <span role="img" aria-label="falló"><Icon name="no" className="size-3.5 text-signal" /></span>}
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
