import { cn } from '../../utils/cn';

interface StepTrackProps {
  steps: string[];
  /** Índice (desde 0) del paso en curso. Los anteriores se ven hechos. */
  current: number;
}

/** Dónde voy: los pasos del turno, con el actual resaltado. */
export function StepTrack({ steps, current }: StepTrackProps) {
  return (
    <ol className="flex items-center gap-2 font-label" aria-label="pasos del turno">
      {steps.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'now' : 'next';
        return (
          <li
            key={label}
            aria-current={state === 'now' ? 'step' : undefined}
            className={cn('flex items-center gap-1.5', state === 'next' && 'opacity-55', state === 'done' && 'opacity-60')}
          >
            <span
              className={cn(
                'grid place-items-center size-5 rounded-full text-[12px] leading-none',
                state === 'now' ? 'bg-signal text-ground' : 'bg-tono-2 text-cream',
              )}
            >
              {state === 'done' ? '✓' : i + 1}
            </span>
            <span className={state === 'now' ? 'text-cream' : undefined}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
