import { Fragment, useLayoutEffect, useRef } from 'react';
import { describePlace } from '../../utils/timeline';
import { Icon } from './Icon';
import { cn } from '../../utils/cn';
import type { Song } from '../../types/game';

export type StripTone = 'signal' | 'cream' | 'success';

export interface StripMark {
  position: number;
  label: string;
  tone: StripTone;
}

interface TimelineStripProps {
  songs: Song[];
  marks: StripMark[];
  /** Lugar que se mantiene a la vista cuando la línea no cabe entera. */
  focus: number;
  /** Disco recién acertado, que ya es parte de la línea. */
  highlightId?: string;
  onPick?: (place: number) => void;
  /** La línea no se mueve sola mientras el dedo arrastra el disco sobre ella. */
  still?: boolean;
}

const TONES: Record<StripTone, string> = {
  signal: 'bg-signal text-ground',
  cream: 'bg-cream text-ground',
  success: 'bg-success text-ground',
};

/** La caja vista como línea de tiempo: lo antiguo a la izquierda, lo nuevo a la derecha. */
export function TimelineStrip({ songs, marks, focus, highlightId, onPick, still = false }: TimelineStripProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const box = scroller.current;
    const slot = focused.current;
    if (!box || !slot || still) return;
    box.scrollLeft = slot.offsetLeft + slot.offsetWidth / 2 - box.clientWidth / 2;
  }, [focus, songs.length, still]);

  const renderSlot = (place: number) => {
    const mark = marks.find((m) => m.position === place);
    const ref = place === focus ? (el: HTMLElement | null) => { focused.current = el; } : undefined;
    if (mark) {
      return (
        <span ref={ref} data-lugar={place} className={cn('font-display grid place-items-center h-11 min-w-11 px-2.5 whitespace-nowrap', TONES[mark.tone])} style={{ fontSize: 16 }}>
          {mark.label}
        </span>
      );
    }
    if (!onPick) return <span ref={ref} className="w-2 h-0.5 bg-tono-2" />;
    return (
      <button
        ref={ref}
        data-lugar={place}
        type="button"
        onClick={() => onPick(place)}
        aria-label={`poner ${describePlace(songs, place)}`}
        className="grid place-items-center h-11 w-11"
      >
        <span className="grid place-items-center size-7 bg-tono-1 text-cream/70"><Icon name="mas" className="size-3" /></span>
      </button>
    );
  };

  return (
    <div data-linea>
      <div className="flex justify-between font-label opacity-70 mb-1" style={{ fontSize: 13 }} aria-hidden="true">
        <span>← más antiguo</span>
        <span>más nuevo →</span>
      </div>
      <div ref={scroller} className="relative overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
        <div className="flex w-max min-w-full items-center justify-center">
          {renderSlot(0)}
          {songs.map((song, i) => (
            <Fragment key={song.id}>
              <span
                className={cn('font-year grid place-items-center h-11 px-2.5 shrink-0', song.id === highlightId ? TONES.success : 'bg-tono-2 text-cream')}
                style={{ fontSize: 18 }}
              >
                {song.year}
              </span>
              {renderSlot(i + 1)}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
