import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { crearBorrador } from '../../dominio/sesion';
import { colorTipoSemana, entrenosDeLaSemana, filasDelMes, guardadasPorDia, puntosDelDia, sesionesDelDia } from './calendario';

describe('calendario del Inicio', () => {
  it('diciembre de 2026: cinco filas, del lunes 30-nov al domingo 3-ene', () => {
    const d = datosDelEjemplo();
    const filas = filasDelMes('2026-12-13', d.semanas);
    expect(filas.map((f) => f.lunes)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(filas[0]!.dias[0]).toEqual({ fecha: '2026-11-30', delMes: false });
    expect(filas[0]!.dias[1]).toEqual({ fecha: '2026-12-01', delMes: true });
    expect(filas[4]!.dias[6]).toEqual({ fecha: '2027-01-03', delMes: false });
  });

  it('cada fila lleva su semana de carga si está definida', () => {
    const d = datosDelEjemplo();
    const filas = filasDelMes('2026-12-13', d.semanas);
    expect(filas.map((f) => f.semana?.tipo ?? null)).toEqual(['Carga 2', null, null, null, null]);
    // Noviembre de 2026 empieza en domingo: seis filas, del 26-oct al 30-nov. El 23 es «Carga 1».
    expect(filasDelMes('2026-11-05', d.semanas).map((f) => f.semana?.tipo ?? null)).toEqual([null, null, null, null, 'Carga 1', 'Carga 2']);
  });

  it('un mes que empieza en lunes no añade una fila de más', () => {
    // Febrero de 2027 empieza en lunes y acaba en domingo: cuatro filas justas.
    expect(filasDelMes('2027-02-10', []).map((f) => f.lunes)).toEqual(['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22']);
  });

  it('color por posición del tipo; un tipo que no está en la lista va en gris', () => {
    const tipos = datosDelEjemplo().ajustes.tipos_semana;
    expect(colorTipoSemana(tipos, 'Carga 1').fondo).toBe('#E1F5EE');
    expect(colorTipoSemana(tipos, 'Descarga').fondo).toBe('#FAC775');
    expect(colorTipoSemana(tipos, 'Competición').fondo).toBe('#F1EFE8');
    expect(colorTipoSemana(tipos, null).fondo).toBe('#F1EFE8');
  });
});

describe('entrenos de cada día', () => {
  /** El ejemplo con dos entrenos el 30-11: el del 28-11 pasa a esa tarde, una hora después del de la mañana. */
  function conDosEl30() {
    const d = datosDelEjemplo();
    const tarde = d.sesiones.find((s) => s.fecha === '2026-11-28')!;
    const manana = d.sesiones.find((s) => s.fecha === '2026-11-30')!;
    Object.assign(tarde, { fecha: '2026-11-30', inicio_ms: manana.inicio_ms + 3_600_000 });
    return { d, manana, tarde };
  }

  it('las sesiones de un día salen por hora de inicio, aunque haya dos', () => {
    const d = datosDelEjemplo();
    expect(sesionesDelDia(d.sesiones, '2026-12-01').map((s) => s.titulo)).toEqual(['Pierna + saltos']);
    expect(sesionesDelDia(d.sesiones, '2026-12-02')).toEqual([]);
    const { d: d2, manana, tarde } = conDosEl30();
    expect(sesionesDelDia(d2.sesiones, '2026-11-30').map((s) => s.id)).toEqual([manana.id, tarde.id]);
  });

  it('el entreno en curso sale en la lista de su día, pero no cuenta como guardado', () => {
    const d = datosDelEjemplo();
    const enCurso = crearBorrador('ses_en_curso', Date.UTC(2026, 11, 1, 18), '2026-12-01');
    const sesiones = [...d.sesiones, enCurso];
    expect(sesionesDelDia(sesiones, '2026-12-01').map((s) => s.id)).toContain('ses_en_curso');
    expect(guardadasPorDia(sesiones).get('2026-12-01')).toBe(1);
    expect(entrenosDeLaSemana(sesiones, '2026-11-30')).toBe(2);
  });

  it('entrenos guardados por día', () => {
    const { d } = conDosEl30();
    const porDia = guardadasPorDia(d.sesiones);
    expect(porDia.get('2026-11-30')).toBe(2);
    expect(porDia.get('2026-11-28')).toBeUndefined();
    expect([...porDia.values()].reduce((a, b) => a + b, 0)).toBe(6);
  });

  it('un punto por entreno, como mucho tres; si hay más, un «+»', () => {
    expect(puntosDelDia(0)).toEqual({ puntos: 0, mas: false });
    expect(puntosDelDia(2)).toEqual({ puntos: 2, mas: false });
    expect(puntosDelDia(3)).toEqual({ puntos: 3, mas: false });
    expect(puntosDelDia(5)).toEqual({ puntos: 3, mas: true });
  });

  it('entrenos de la semana, de lunes a domingo', () => {
    const d = datosDelEjemplo();
    expect(entrenosDeLaSemana(d.sesiones, '2026-11-23')).toBe(4); // 23, 24, 26 y 28-11
    expect(entrenosDeLaSemana(d.sesiones, '2026-11-30')).toBe(2); // 30-11 y 01-12
    expect(entrenosDeLaSemana(d.sesiones, '2026-12-07')).toBe(0);
    expect(entrenosDeLaSemana(conDosEl30().d.sesiones, '2026-11-30')).toBe(3);
  });
});
