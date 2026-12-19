import { mesesDelGesto } from './deslizar';

const desde = { x: 200, y: 400 };
const mover = (dx: number, dy: number) => mesesDelGesto(desde, { x: desde.x + dx, y: desde.y + dy });

describe('deslizar sobre el calendario', () => {
  it('a la izquierda, el mes siguiente; a la derecha, el anterior', () => {
    expect(mover(-90, 0)).toBe(1);
    expect(mover(90, 0)).toBe(-1);
    expect(mover(-90, 30)).toBe(1); // el dedo nunca va recto del todo
  });

  it('un toque que se mueve un poco no cambia de mes', () => {
    expect([mover(0, 0), mover(20, 5), mover(-47, 0)]).toEqual([0, 0, 0]);
  });

  it('hacia arriba, hacia abajo o en diagonal no es un gesto de lado', () => {
    expect([mover(10, 200), mover(60, -200), mover(80, 60)]).toEqual([0, 0, 0]);
  });
});
