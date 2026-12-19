import { centesimasDe, cifrasDe, cifrasDeTiempo, pulsarTiempo, textoTiempo, type TeclaTiempo } from './tiempo';

/** Escribe tecla a tecla en un campo que siempre enseña `textoTiempo`. «<» borra la última. */
function escribir(teclas: string): string {
  let campo = '';
  for (const tecla of teclas) campo = textoTiempo(cifrasDe(tecla === '<' ? campo.slice(0, -1) : campo + tecla));
  return campo;
}

describe('escribir un tiempo con cifras', () => {
  it('entran por la derecha', () => {
    expect(['7', '74', '742', '2013', '14823'].map(escribir)).toEqual(['0,07', '0,74', '7,42', '20,13', '1:48,23']);
  });

  it('borrar quita la última; los ceros de delante y las letras no cuentan', () => {
    expect([escribir('742<'), escribir('7<'), escribir('0742'), escribir('7a4,2')]).toEqual(['0,74', '', '7,42', '7,42']);
    expect(escribir('99595999')).toBe('99:59,59'); // como mucho, seis cifras
  });

  it('en centésimas: 742 son 7,42 s; 2013, 20,13 s; 14823, 1:48,23', () => {
    expect(['742', '2013', '14823', '7423'].map(centesimasDe)).toEqual([742, 2013, 10823, 7423]);
    expect(['', '0', '17523'].map(centesimasDe)).toEqual([null, null, null]); // 1:75,23 no existe
  });

  it('ida y vuelta al corregir un tiempo guardado', () => {
    for (const cs of [5, 742, 2013, 5999, 6000, 6005, 10823]) expect(centesimasDe(cifrasDeTiempo(cs))).toBe(cs);
    expect(cifrasDeTiempo(6005)).toBe('10005');
  });
});

describe('el teclado de Carrera', () => {
  const pulsar = (cifras: string, estreno: boolean, ...teclas: TeclaTiempo[]) => teclas.reduce(pulsarTiempo, { cifras, estreno }).cifras;

  it('la primera cifra sustituye lo que había; las siguientes se añaden', () => {
    expect(pulsar('', true, '7', '4', '2')).toBe('742');
    expect(pulsar('742', true, '7', '5', '1')).toBe('751');
    expect(pulsar('74', false, '2')).toBe('742');
  });

  it('borrar quita solo la última, también al entrar', () => {
    expect(pulsar('742', true, 'borrar', '5')).toBe('745');
    expect(pulsar('', true, 'borrar')).toBe('');
  });

  it('el 0 delante no cuenta y, con seis cifras, no entran más', () => {
    expect(pulsar('', true, '0', '7')).toBe('7');
    expect(pulsar('123456', false, '7')).toBe('123456');
  });
});
