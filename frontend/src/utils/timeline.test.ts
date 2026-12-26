import { describe, expect, it } from 'vitest';
import { correctPlace, describePlace, explainMiss, nearestFreePlace } from './timeline';

const timeline = [{ year: 1969 }, { year: 1990 }, { year: 2010 }];

describe('describePlace', () => {
  it('nombra los extremos y los huecos intermedios', () => {
    expect([0, 1, 2, 3].map((place) => describePlace(timeline, place))).toEqual([
      'antes de 1969', 'entre 1969 y 1990', 'entre 1990 y 2010', 'después de 2010',
    ]);
  });
});

describe('correctPlace', () => {
  it('ubica el año en su hueco', () => {
    expect([1950, 1980, 2020].map((year) => correctPlace(timeline, year))).toEqual([0, 1, 3]);
  });
});

describe('explainMiss', () => {
  it('dice dónde iba y dónde quedó', () => {
    expect(explainMiss(timeline, 1995, 0)).toBe('era de 1995: iba entre 1990 y 2010, no antes de 1969.');
  });
});

describe('nearestFreePlace', () => {
  it('evita los lugares tomados', () => {
    expect(nearestFreePlace(1, 3, [1, 2])).toBe(0);
  });
  it('se queda donde estaba si no hay lugar libre', () => {
    expect(nearestFreePlace(0, 1, [0, 1])).toBe(0);
  });
});
