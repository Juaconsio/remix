import { describe, expect, it } from 'vitest';
import { placeAcross } from './dropPlace';

describe('placeAcross', () => {
  it('con un disco en la caja, la mitad izquierda es antes y la derecha es después', () => {
    expect(placeAcross(0.2, 1)).toBe(0);
    expect(placeAcross(0.8, 1)).toBe(1);
  });

  it('reparte el ancho entre todos los lugares', () => {
    expect([0.1, 0.3, 0.6, 0.9].map((across) => placeAcross(across, 3))).toEqual([0, 1, 2, 3]);
  });

  it('no se sale de la caja aunque el dedo sí', () => {
    expect(placeAcross(-0.3, 4)).toBe(0);
    expect(placeAcross(1.2, 4)).toBe(4);
  });
});
