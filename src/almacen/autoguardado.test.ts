import { cargarEjemplo } from '../dominio/ayuda-pruebas';
import type { Sesion } from '../dominio/tipos';
import { crearAutoguardado } from './autoguardado';

// Con temporizadores simulados: el tiempo avanza solo cuando la prueba lo dice.
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const version = (comentario: string): Sesion => ({ ...cargarEjemplo().sesiones[0]!, estado: 'borrador', comentario });

describe('autoguardado (como mucho 1 s de retraso)', () => {
  it('agrupa los cambios y escribe la versión más reciente', async () => {
    const escritas: string[] = [];
    const auto = crearAutoguardado(async (s) => void escritas.push(s.comentario));
    auto.programar(version('a'));
    await vi.advanceTimersByTimeAsync(300);
    auto.programar(version('b'));
    await vi.advanceTimersByTimeAsync(600);
    auto.programar(version('c'));
    await vi.advanceTimersByTimeAsync(99); // 999 ms desde el primer cambio
    expect(escritas).toEqual([]);
    await vi.advanceTimersByTimeAsync(1); // 1000 ms: no espera a que el usuario pare
    expect(escritas).toEqual(['c']);
    expect(auto.hayPendiente()).toBe(false);
  });

  it('vaciar escribe al momento (al ocultar la app o antes de terminar)', async () => {
    const escritas: string[] = [];
    const auto = crearAutoguardado(async (s) => void escritas.push(s.comentario));
    auto.programar(version('x'));
    await auto.vaciar();
    expect(escritas).toEqual(['x']);
    await vi.advanceTimersByTimeAsync(2000);
    expect(escritas).toEqual(['x']); // no repite
  });

  it('si una escritura falla, avisa y reintenta sin perder el cambio', async () => {
    const escritas: string[] = [];
    const fallos: unknown[] = [];
    let fallar = true;
    const auto = crearAutoguardado(
      async (s) => {
        if (fallar) throw new Error('disco lleno');
        escritas.push(s.comentario);
      },
      { alFallar: (e) => fallos.push(e) },
    );
    auto.programar(version('a'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(fallos).toHaveLength(1);
    expect(auto.hayPendiente()).toBe(true);
    fallar = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(escritas).toEqual(['a']);
  });

  it('las escrituras van en fila: una lenta no deja que una vieja pise a una nueva', async () => {
    const escritas: string[] = [];
    const auto = crearAutoguardado(async (s) => {
      await new Promise((r) => setTimeout(r, 500)); // escritura lenta
      escritas.push(s.comentario);
    });
    auto.programar(version('vieja'));
    await vi.advanceTimersByTimeAsync(1000); // empieza a escribir «vieja»
    auto.programar(version('nueva'));
    const vaciado = auto.vaciar();
    await vi.advanceTimersByTimeAsync(1000);
    await vaciado;
    expect(escritas).toEqual(['vieja', 'nueva']);
  });
});
