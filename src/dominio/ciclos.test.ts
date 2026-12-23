// Ciclos deducidos (4.3). ejemplo_v1.json solo trae dos semanas (23 nov, Carga 1,
// y 30 nov, Carga 2) y un ciclo guardado y abierto, «Mesociclo invierno». Las
// semanas de cada caso se escriben en la propia prueba.
import { datosDelEjemplo } from './ayuda-pruebas';
import { ciclosHasta } from './ciclos';
import { sumarDias } from './fechas';
import type { Ciclo, Fecha } from './tipos';

const SIN_FIN = '2030-01-01';

/** Los datos del ejemplo con otras semanas: `null` es una sin definir. Sin ciclos guardados, salvo los que se den. */
function conSemanas(desde: Fecha, tipos: (string | null)[], ciclos: Partial<Ciclo>[] = []) {
  const d = datosDelEjemplo();
  const semanas = tipos.flatMap((tipo, i) => (tipo === null ? [] : [{ ...d.semanas[0]!, id: `sem_${i}`, ciclo_id: null, fecha_inicio: sumarDias(desde, 7 * i), tipo }]));
  return { ...d, semanas, ciclos: ciclos.map((c, i) => ({ ...d.ciclos[0]!, id: `cic_${i}`, ...c })) };
}

/** Los ciclos como «Diciembre» se leería: su nombre o su mes, y los lunes de sus semanas. */
const leer = (datos: ReturnType<typeof conSemanas>, hoy: Fecha = SIN_FIN) =>
  ciclosHasta(hoy, datos).map((c) => [c.nombre ?? c.mes.slice(0, 7), c.semanas.map((s) => s.fecha_inicio.slice(5)).join(' ')]);

const [C1, C2, C3, D] = ['Carga 1', 'Carga 2', 'Carga 3', 'Descarga'] as const;

describe('ciclos deducidos: cuándo empieza uno', () => {
  it('al volver a Carga 1, el primer tipo de la lista', () => {
    expect(leer(conSemanas('2026-11-02', [C1, C2, C3, D, C1, C2]))).toEqual([
      ['2026-11', '11-02 11-09 11-16 11-23'],
      ['2026-12', '11-30 12-07'],
    ]);
  });

  it('ningún otro tipo lo empieza, aunque vaya hacia atrás: las semanas cambian según las competiciones', () => {
    expect(leer(conSemanas('2026-11-02', [C1, C2, D, C3, D])).map((c) => c[1])).toEqual(['11-02 11-09 11-16 11-23 11-30']);
    expect(leer(conSemanas('2026-11-02', [C1, C3, C2, D, C1])).map((c) => c[1])).toEqual(['11-02 11-09 11-16 11-23', '11-30']);
  });

  it('dos Carga 1 seguidas son el mismo ciclo: hay que haber pasado por otro tipo', () => {
    expect(leer(conSemanas('2026-11-02', [C1, C1, C2, D, D])).map((c) => c[1])).toEqual(['11-02 11-09 11-16 11-23 11-30']);
    expect(leer(conSemanas('2026-11-02', [C1, null, C1, C2])).map((c) => c[1])).toEqual(['11-02 11-16 11-23']);
  });

  it('uno que no empezó por Carga 1 también termina al llegar a ella; un tipo que ya no está en la lista cuenta como otro', () => {
    expect(leer(conSemanas('2026-11-02', [C3, D, C1])).map((c) => c[1])).toEqual(['11-02 11-09', '11-16']);
    expect(leer(conSemanas('2026-11-02', [C1, 'Competición', C2])).map((c) => c[1])).toEqual(['11-02 11-09 11-16']);
    expect(leer(conSemanas('2026-11-02', [C1, 'Competición', C1])).map((c) => c[1])).toEqual(['11-02 11-09', '11-16']);
  });

  it('tras cuatro semanas sin definir; con tres, sigue', () => {
    expect(leer(conSemanas('2026-08-03', [C1, null, null, null, C2])).map((c) => c[1])).toEqual(['08-03 08-31']);
    expect(leer(conSemanas('2026-08-03', [C1, null, null, null, null, C2])).map((c) => c[1])).toEqual(['08-03', '09-07']);
  });

  it('las semanas que aún no han empezado no cuentan; sin ninguna, no hay ciclos', () => {
    const datos = conSemanas('2026-11-30', [C1, C2, C3, D, C1]);
    expect(leer(datos, '2026-12-23')).toEqual([['2026-12', '11-30 12-07 12-14 12-21']]);
    expect(leer(datos, '2026-12-28')).toHaveLength(2);
    expect(leer(datos, '2026-11-29')).toEqual([]);
  });
});

describe('ciclos deducidos: el nombre', () => {
  it('el que empieza el 23 nov se llama «diciembre» desde el primer día: 20 días contra 8', () => {
    for (const semanas of [[C1], [C1, C2], [C1, C2, C3], [C1, C2, C3, D]]) {
      expect(leer(conSemanas('2026-11-23', semanas))[0]![0]).toBe('2026-12');
    }
  });

  it('si empatan dos meses, el primero: del 18 ene al 14 feb, 14 días cada uno', () => {
    expect(leer(conSemanas('2027-01-18', [C1]))[0]![0]).toBe('2027-01');
  });

  it('más largo que la lista de tipos, cuentan los días que lleva', () => {
    // Del 14 dic al 10 ene gana diciembre (18 a 10); con ocho semanas, hasta el 7 feb, enero.
    expect(leer(conSemanas('2026-12-14', [C1, C1, C2, C2]))[0]![0]).toBe('2026-12');
    expect(leer(conSemanas('2026-12-14', [C1, C1, C2, C2, C3, C3, D, D]))[0]![0]).toBe('2027-01');
  });
});

describe('ciclos guardados: mandan en las semanas que abarcan', () => {
  it('el del ejemplo, abierto, con sus dos semanas', () => {
    const d = datosDelEjemplo();
    expect(ciclosHasta('2026-12-01', d)).toEqual([{ nombre: 'Mesociclo invierno', mes: '2026-12-01', semanas: d.semanas }]);
  });

  it('con sus dos fechas no lo corta nada, y al acabar empieza otro aunque el tipo suba', () => {
    const datos = conSemanas('2026-11-02', [C1, C2, C1, C2, C3], [{ nombre: 'Base', fecha_inicio: '2026-11-09', fecha_fin: '2026-11-29' }]);
    expect(leer(datos)).toEqual([
      ['2026-11', '11-02'],
      ['Base', '11-09 11-16 11-23'],
      ['2026-12', '11-30'],
    ]);
  });

  it('sin fecha de fin, termina al volver a Carga 1 y ya no vuelve; un paso atrás no lo corta', () => {
    const conPasoAtras = conSemanas('2026-11-30', [C1, C2, D, C3, C1], [{ nombre: 'Ciclo de ejemplo', fecha_inicio: '2026-11-30', fecha_fin: null }]);
    expect(leer(conPasoAtras).map((c) => c[1])).toEqual(['11-30 12-07 12-14 12-21', '12-28']);
    const datos = conSemanas('2026-11-30', [C1, C2, C3, D, C1, C2, C3, D, C1], [{ nombre: 'Ciclo de ejemplo', fecha_inicio: '2026-11-30', fecha_fin: null }]);
    expect(leer(datos)).toEqual([
      ['Ciclo de ejemplo', '11-30 12-07 12-14 12-21'],
      ['2027-01', '12-28 01-04 01-11 01-18'],
      ['2027-02', '01-25'],
    ]);
  });

  it('uno abierto tampoco vuelve cuando acaba otro guardado que empezó después', () => {
    const datos = conSemanas('2026-11-02', [C1, C2, C3, D], [
      { nombre: 'Abierto', fecha_inicio: '2026-11-01', fecha_fin: null },
      { nombre: 'Cerrado', fecha_inicio: '2026-11-09', fecha_fin: '2026-11-15' },
    ]);
    expect(leer(datos).map((c) => c[0])).toEqual(['Abierto', 'Cerrado', '2026-11']);
  });
});
