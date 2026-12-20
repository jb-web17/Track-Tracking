import { centimetrosDe, MAX_CIFRAS_ALTURA, pulsarDistancia, textoDistancia } from './distancia';
import type { TeclaCifra } from './tiempo';

const pulsar = (cifras: string, estreno: boolean, ...teclas: TeclaCifra[]) => teclas.reduce((c, t) => pulsarDistancia(c, t), { cifras, estreno }).cifras;

describe('escribir una distancia con cifras', () => {
  it('entran por la derecha', () => {
    expect(['', '6', '64', '645', '1480'].map(textoDistancia)).toEqual(['', '0,06', '0,64', '6,45', '14,80']);
  });

  it('en centímetros; nada o 0 no es una distancia', () => {
    expect(['645', '1480', '', '0'].map(centimetrosDe)).toEqual([645, 1480, null, null]);
  });

  it('la primera cifra sustituye; como mucho, cuatro; borrar quita la última', () => {
    expect(pulsar('645', true, '6', '5', '2')).toBe('652');
    expect(pulsar('', true, '1', '4', '8', '0', '5')).toBe('1480');
    expect(pulsar('645', true, 'borrar', '1')).toBe('641');
    expect(pulsar('', true, '0', '6')).toBe('6');
  });

  it('una altura, con tres cifras como mucho', () => {
    expect(pulsarDistancia({ cifras: '185', estreno: false }, '0', MAX_CIFRAS_ALTURA).cifras).toBe('185');
  });
});
