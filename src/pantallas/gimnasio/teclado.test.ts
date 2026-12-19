import { escribir, pulsar, valorDe, type Campo, type Casilla, type Tecla } from './teclado';

/** Pulsa varias teclas seguidas en una casilla recién abierta, con `plan` a la vista. */
function teclear(campo: Campo, plan: number | null, teclas: Tecla[], inicio: string | null = null): Casilla {
  return teclas.reduce<Casilla>((c, t) => pulsar(c, t, campo, c.texto === null ? plan : valorDe(c.texto, campo)), { texto: inicio, estreno: true });
}
const texto = (...args: Parameters<typeof teclear>) => teclear(...args).texto;

describe('teclado de Gimnasio', () => {
  it('el primer dígito sustituye lo que se ve; los demás se añaden', () => {
    expect(texto('kg', 95, ['1', '0', '0'])).toBe('100');
    expect(texto('kg', 95, ['8', '0'], '92,5')).toBe('80'); // una serie que se corrige
    expect(texto('reps', 5, ['4'])).toBe('4');
  });

  it('un 0 delante se sustituye', () => {
    expect(texto('kg', 95, ['0', '5'])).toBe('5');
    expect(texto('kg', 95, ['0', 'coma', '5'])).toBe('0,5');
  });

  it('coma: solo en kg, una sola y con dos decimales como mucho', () => {
    expect(texto('kg', 95, ['9', '7', 'coma', '5'])).toBe('97,5');
    expect(texto('kg', 95, ['9', '7', 'coma', '5', 'coma'])).toBe('97,5');
    expect(texto('kg', 95, ['9', '7', 'coma', '2', '5', '5'])).toBe('97,25');
    expect(texto('kg', 95, ['coma', '5'])).toBe('0,5');
    expect(texto('reps', 5, ['4', 'coma'])).toBe('4');
  });

  it('no caben más de 6 caracteres en kg ni de 3 en reps', () => {
    expect(texto('kg', 95, ['1', '2', '3', 'coma', '4', '5', '6'])).toBe('123,45');
    expect(texto('reps', 5, ['1', '2', '3', '4'])).toBe('123');
  });

  it('borrar quita el último; al quedarse vacía, vuelve a verse el plan', () => {
    expect(texto('kg', 95, ['9', '7', 'borrar'])).toBe('9');
    expect(texto('kg', 95, ['9', 'borrar'])).toBeNull();
    expect(texto('kg', 95, ['borrar'])).toBeNull();
    expect(texto('kg', 95, ['borrar'], '92,5')).toBe('92,');
  });

  it('+ y −: 2,5 kg o 1 rep desde lo que se ve, con mínimos de 0 kg y 1 rep', () => {
    expect(texto('kg', 95, ['mas'])).toBe('97,5');
    expect(texto('kg', 95, ['menos', 'menos'])).toBe('90');
    expect(texto('kg', 2.5, ['menos', 'menos'])).toBe('0');
    expect(texto('kg', null, ['mas'])).toBe('2,5'); // un % sin RM: se ve «—»
    expect(texto('reps', 5, ['mas'])).toBe('6');
    expect(texto('reps', 1, ['menos'])).toBe('1');
  });

  it('después de + o −, un dígito empieza de nuevo', () => {
    expect(texto('kg', 95, ['mas', '8', '0'])).toBe('80');
  });

  it('lo que vale: reps enteras y kg redondeados a 0,25', () => {
    expect(['97,3', '97,25', '97,', '100', '0'].map((t) => valorDe(t, 'kg'))).toEqual([97.25, 97.25, 97, 100, 0]);
    expect(['5', '0', '12'].map((t) => valorDe(t, 'reps'))).toEqual([5, 0, 12]);
    expect([92.5, 1000, 5].map(escribir)).toEqual(['92,5', '1000', '5']);
  });
});
