import type { Song } from '../types/game';

type Dated = Pick<Song, 'year'>;

/** Un lugar es el hueco antes del disco con ese índice; el último queda después de todos. */
export function describePlace(timeline: Dated[], place: number): string {
  const before = timeline[place - 1];
  const after = timeline[place];
  if (!before && !after) return 'en la caja vacía';
  if (!before) return `antes de ${after.year}`;
  if (!after) return `después de ${before.year}`;
  return `entre ${before.year} y ${after.year}`;
}

export function correctPlace(timeline: Dated[], year: number): number {
  return timeline.filter((song) => song.year < year).length;
}

export function explainMiss(timeline: Dated[], year: number, chosen: number): string {
  return `era de ${year}: iba ${describePlace(timeline, correctPlace(timeline, year))}, no ${describePlace(timeline, chosen)}.`;
}

export function nearestFreePlace(from: number, last: number, taken: number[]): number {
  for (let step = 0; step <= last; step++) {
    for (const place of [from + step, from - step]) {
      if (place >= 0 && place <= last && !taken.includes(place)) return place;
    }
  }
  return from;
}
