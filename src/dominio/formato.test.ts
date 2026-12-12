import {
  formatearAlturaValla,
  formatearDecimal,
  formatearDuracion,
  formatearKg,
  formatearMarca,
  formatearPesoArtefacto,
  formatearTiempo,
  formatearViento,
  leerMarca,
  leerTiempo,
} from './formato';

// Ejemplos sacados de la tabla de la sección 2 del contrato. Los formatos salen
// de Intl en es-ES, que usa «-» como signo menos y punto para los miles (desde 10.000).
describe('formatos de pantalla', () => {
  it('tiempos en centésimas', () => {
    expect(formatearTiempo(742)).toBe('7,42 s');
    expect(formatearTiempo(2013)).toBe('20,13 s');
    expect(formatearTiempo(5800)).toBe('58,00 s');
    expect(formatearTiempo(10823)).toBe('1:48,23');
    expect(formatearTiempo(6005)).toBe('1:00,05');
    expect(formatearTiempo(-6)).toBe('-0,06 s');
    expect(formatearTiempo(-6100)).toBe('-1:01,00');
  });

  it('marcas, alturas y separaciones en cm', () => {
    expect(formatearMarca(652)).toBe('6,52 m');
    expect(formatearMarca(185)).toBe('1,85 m');
    expect(formatearMarca(850)).toBe('8,50 m');
    expect(formatearMarca(1481)).toBe('14,81 m');
  });

  it('peso del artefacto en gramos', () => {
    expect(formatearPesoArtefacto(7260)).toBe('7,26 kg');
    expect(formatearPesoArtefacto(800)).toBe('800 g');
    expect(formatearPesoArtefacto(4000)).toBe('4 kg');
    expect(formatearPesoArtefacto(1750)).toBe('1,75 kg');
    expect(formatearPesoArtefacto(1500)).toBe('1,5 kg');
  });

  it('kilos de gimnasio, recuperaciones, vallas y viento', () => {
    expect(formatearKg(97.5)).toBe('97,5 kg');
    expect(formatearKg(97.25)).toBe('97,25 kg');
    expect(formatearKg(100)).toBe('100 kg');
    expect(formatearDuracion(150)).toBe('2:30');
    expect(formatearDuracion(180)).toBe('3:00');
    expect(formatearAlturaValla(914)).toBe('91,4 cm');
    expect(formatearAlturaValla(840)).toBe('84 cm');
    expect(formatearViento(18)).toBe('+1,8 m/s');
    expect(formatearViento(-5)).toBe('-0,5 m/s');
    expect(formatearDecimal(110.8333, 1)).toBe('110,8');
    expect(formatearDecimal(5457.5, 1)).toBe('5457,5');
    expect(formatearKg(12500)).toBe('12.500 kg');
  });
});

describe('lectura de lo que escribe el usuario', () => {
  it('tiempos', () => {
    expect(leerTiempo('7,42')).toBe(742);
    expect(leerTiempo('7.42')).toBe(742);
    expect(leerTiempo('7,4')).toBe(740);
    expect(leerTiempo('58')).toBe(5800);
    expect(leerTiempo('1:48,23')).toBe(10823);
    expect(leerTiempo('1:48')).toBe(10800);
    expect(leerTiempo(' 20,13 ')).toBe(2013);
  });

  it('rechaza tiempos mal escritos', () => {
    expect(leerTiempo('')).toBeNull();
    expect(leerTiempo('7,425')).toBeNull();
    expect(leerTiempo('abc')).toBeNull();
    expect(leerTiempo('1:75,00')).toBeNull();
    expect(leerTiempo('-7,42')).toBeNull();
  });

  it('marcas en metros', () => {
    expect(leerMarca('6,52')).toBe(652);
    expect(leerMarca('6,5')).toBe(650);
    expect(leerMarca('14.81')).toBe(1481);
    expect(leerMarca('6,525')).toBeNull();
  });
});
