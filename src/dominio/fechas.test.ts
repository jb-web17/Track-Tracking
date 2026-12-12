import { diaSemana, esFechaValida, esLunes, lunesDe, sumarDias, temporadaDe } from './fechas';

describe('fechas', () => {
  it('valida el formato AAAA-MM-DD y que el día exista', () => {
    expect(esFechaValida('2026-12-02')).toBe(true);
    expect(esFechaValida('2026-02-30')).toBe(false);
    expect(esFechaValida('2026-2-3')).toBe(false);
    expect(esFechaValida(null)).toBe(false);
  });

  it('la semana empieza en lunes', () => {
    expect(diaSemana('2026-11-23')).toBe(0);
    expect(diaSemana('2026-11-29')).toBe(6);
    expect(esLunes('2026-11-30')).toBe(true);
    expect(lunesDe('2026-12-02')).toBe('2026-11-30');
    expect(lunesDe('2026-11-29')).toBe('2026-11-23');
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
  });

  it('cruza meses, años y el cambio de hora sin desviarse', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(lunesDe('2027-01-01')).toBe('2026-12-28');
    expect(lunesDe('2026-10-25')).toBe('2026-10-19');
  });

  it('temporada de septiembre a agosto', () => {
    expect(temporadaDe('2026-12-02', 9)).toBe('2026-27');
    expect(temporadaDe('2027-03-10', 9)).toBe('2026-27');
    expect(temporadaDe('2027-08-31', 9)).toBe('2026-27');
    expect(temporadaDe('2027-09-01', 9)).toBe('2027-28');
  });
});
