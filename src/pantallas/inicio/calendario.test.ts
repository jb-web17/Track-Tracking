import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { colorTipoSemana, filasDelMes } from './calendario';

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
