import {
  diasDeLaSemana,
  formatearAlturaValla,
  formatearCifraKg,
  formatearDia,
  formatearDiaMes,
  formatearRangoDias,
  formatearDiferencia,
  formatearDiferenciaKg,
  formatearDiferenciaMetros,
  formatearDiferenciaTiempo,
  formatearDiferenciaTiempoLargo,
  formatearDistancia,
  formatearEntero,
  formatearFechaCorta,
  formatearFechaLarga,
  formatearFechaMedia,
  formatearHace,
  formatearMesAnio,
  formatearMetros,
  formatearMinutos,
  formatearPorcentaje,
  mayusculaInicial,
  formatearDecimal,
  formatearDuracion,
  formatearKg,
  formatearMarca,
  formatearPesoArtefacto,
  formatearTiempo,
  formatearTiempoLargo,
  formatearViento,
  leerKg,
  leerMarca,
  leerPesoArtefacto,
  leerTiempo,
  separadorDecimal,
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

  it('tiempos desde 1000 m: sin «,00» y con horas', () => {
    expect([formatearTiempoLargo(281_000), formatearTiempoLargo(16_532), formatearTiempoLargo(435_000), formatearTiempoLargo(360_500)]).toEqual(['46:50', '2:45,32', '1:12:30', '1:00:05']);
    expect([formatearDiferenciaTiempoLargo(-8000), formatearDiferenciaTiempoLargo(6100), formatearDiferenciaTiempoLargo(-3500)]).toEqual(['-1:20', '+1:01', '-35,00 s']);
  });

  it('lo que cambia una marca, en metros', () => {
    expect([formatearDiferenciaMetros(8), formatearDiferenciaMetros(-12)]).toEqual(['+0,08 m', '-0,12 m']);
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

  it('casillas de Gimnasio: kilos sin unidad y diferencias con su signo', () => {
    expect([92.5, 100, 97.25, 0].map(formatearCifraKg)).toEqual(['92,5', '100', '97,25', '0']);
    expect([2.5, -2.5].map((n) => formatearDiferenciaKg(n).replace(/\s/g, ' '))).toEqual(['+2,5 kg', '-2,5 kg']);
    expect([1, -2].map(formatearDiferencia)).toEqual(['+1', '-2']);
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
    expect(leerPesoArtefacto('7,26')).toBe(7260);
    expect(leerPesoArtefacto('7,2605')).toBeNull();
    expect(['800', ' 7260 ', '99', '1000,5', '099'].map(leerPesoArtefacto)).toEqual([800, 7260, 99_000, 1_000_500, 99_000]);
  });

  it('kilos del teclado de Gimnasio', () => {
    expect(separadorDecimal()).toBe(',');
    expect(['97,5', '97,25', '97,', '100', '0'].map(leerKg)).toEqual([97.5, 97.25, 97, 100, 0]);
    expect(['', ',5', '97,255'].map(leerKg)).toEqual([null, null, null]);
  });
});

describe('formatos de las pantallas Inicio y Sesión', () => {
  // Intl separa número y unidad con un espacio especial (no se parte de línea): aquí se compara como espacio normal.
  const plano = (t: string) => t.replace(/\s/g, ' ');

  it('fechas en español, sin que la zona horaria cambie el día', () => {
    expect(formatearFechaLarga('2026-12-02')).toBe('miércoles, 2 de diciembre');
    expect(mayusculaInicial(formatearFechaLarga('2026-12-02'))).toBe('Miércoles, 2 de diciembre');
    expect(formatearFechaMedia('2026-12-02')).toBe('miércoles, 2 dic');
    expect(formatearFechaCorta('2026-12-02')).toBe('mié, 2 dic');
    expect(formatearDiaMes('2027-06-30')).toBe('30 jun');
    expect(formatearRangoDias('2026-11-23', '2026-11-29')).toBe('23–29 nov');
    expect(plano(formatearRangoDias('2026-11-30', '2026-12-06'))).toBe('30 nov – 6 dic');
    expect(formatearMesAnio('2026-12-13')).toBe('diciembre de 2026');
    expect(formatearDia('2026-12-02')).toBe('2');
    expect(diasDeLaSemana()).toEqual(['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']);
  });

  it('cuánto hace de una fecha', () => {
    const hoy = '2026-12-13';
    expect(formatearHace('2026-12-13', hoy)).toBe('hoy');
    expect(formatearHace('2026-12-12', hoy)).toBe('ayer');
    expect(formatearHace('2026-12-08', hoy)).toBe('hace 5 días');
    expect(formatearHace('2026-12-06', hoy)).toBe('la semana pasada');
    expect(formatearHace('2026-11-29', hoy)).toBe('hace 2 semanas');
    expect(formatearHace('2026-09-10', hoy)).toBe('hace 3 meses');
  });

  it('duración del entreno, porcentajes, metros y enteros', () => {
    expect(plano(formatearMinutos(45))).toBe('45 min');
    expect(plano(formatearMinutos(60))).toBe('1 h');
    expect(plano(formatearMinutos(72))).toBe('1 h 12 min');
    expect(plano(formatearPorcentaje(38 / 60))).toBe('63 %');
    expect(plano(formatearMetros(60))).toBe('60 m');
    expect([760, 1000, 1110].map((m) => plano(formatearDistancia(m)))).toEqual(['760 m', '1 km', '1,11 km']);
    expect([20, -6, 0, 6100].map((cs) => plano(formatearDiferenciaTiempo(cs)))).toEqual(['+0,20 s', '-0,06 s', '0,00 s', '+61,00 s']);
    expect(formatearEntero(12500)).toBe('12.500');
  });
});
