import { diaSemana, diasEntre, esFechaValida, esLunes, fechaLocal, horaLocal, inicioDeTemporada, instanteLocal, limitesDelMes, lunesDe, primeroDelMes, sumarDias, temporadaDe, inicioDelDiaSiguiente } from './fechas';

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

  it('el día en que empieza la temporada de una fecha', () => {
    expect(['2026-09-01', '2026-12-31', '2027-03-10', '2027-08-31'].map((f) => inicioDeTemporada(f, 9))).toEqual(Array(4).fill('2026-09-01'));
    expect(inicioDeTemporada('2027-09-01', 9)).toBe('2027-09-01');
    expect(inicioDeTemporada('2027-08-31', 1)).toBe('2027-01-01');
  });
});

describe('fechas para el calendario', () => {
  it('el «hoy» es el día local del móvil, no el de UTC', () => {
    // Un instante construido en hora local: sea cual sea la zona, es el 13-dic a las 23:30.
    expect(fechaLocal(new Date(2026, 11, 13, 23, 30).getTime())).toBe('2026-12-13');
    expect(fechaLocal(new Date(2026, 0, 5, 0, 10).getTime())).toBe('2026-01-05');
  });

  it('primer y último día del mes, también en febrero bisiesto', () => {
    expect(limitesDelMes('2026-12-13')).toEqual({ primero: '2026-12-01', ultimo: '2026-12-31' });
    expect(limitesDelMes('2028-02-10')).toEqual({ primero: '2028-02-01', ultimo: '2028-02-29' });
  });

  it('mes anterior y siguiente (flechas del calendario), también al cambiar de año', () => {
    expect(primeroDelMes('2026-12-13')).toBe('2026-12-01');
    expect(primeroDelMes('2026-12-13', -1)).toBe('2026-11-01');
    expect(primeroDelMes('2026-12-31', 1)).toBe('2027-01-01');
    expect(primeroDelMes('2027-01-31', -2)).toBe('2026-11-01');
    // El 31 no se desborda al mes siguiente: de enero a febrero es febrero.
    expect(primeroDelMes('2027-01-31', 1)).toBe('2027-02-01');
  });

  it('días entre dos fechas', () => {
    expect(diasEntre('2026-12-01', '2026-12-08')).toBe(7);
    expect(diasEntre('2026-12-08', '2026-12-01')).toBe(-7);
    // El cambio de hora de marzo no descuadra la cuenta.
    expect(diasEntre('2027-03-27', '2027-03-29')).toBe(2);
  });
});

describe('fecha y hora locales (entrenos añadidos a posteriori)', () => {
  it('instante de una fecha y una hora, y vuelta', () => {
    const t = instanteLocal('2026-12-02', 18, 5);
    expect(t).toBe(new Date(2026, 11, 2, 18, 5).getTime());
    expect(fechaLocal(t)).toBe('2026-12-02');
    expect(horaLocal(t)).toEqual({ horas: 18, minutos: 5 });
    // Minutos negativos o de más se reparten como en Date: 18:-15 son las 17:45.
    expect(horaLocal(instanteLocal('2026-12-02', 18, -15))).toEqual({ horas: 17, minutos: 45 });
  });
});

describe('inicioDelDiaSiguiente («Ahora no»: hasta mañana)', () => {
  it('las 0:00 del día siguiente, en hora del dispositivo', () => {
    expect(inicioDelDiaSiguiente(new Date(2026, 11, 13, 19, 30).getTime())).toBe(new Date(2026, 11, 14).getTime());
    expect(inicioDelDiaSiguiente(new Date(2026, 11, 13, 0, 0).getTime())).toBe(new Date(2026, 11, 14).getTime());
    expect(inicioDelDiaSiguiente(new Date(2026, 11, 31, 23, 59).getTime())).toBe(new Date(2027, 0, 1).getTime());
  });
});
