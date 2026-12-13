import { datosDelEjemplo } from './ayuda-pruebas';
import { cicloDeFecha, semanaConTipo, sugerirTipoSemana } from './semanas';
import { validarDatos } from './validacion';

const AHORA = 1796300000000;

// El ejemplo tiene el ciclo «Mesociclo invierno» (desde el 23-nov, abierto) y
// dos semanas: 23-nov «Carga 1» y 30-nov «Carga 2». Hoy es el 13-dic: la
// semana del 7-dic aún no existe.
describe('semanas de carga en el Inicio', () => {
  it('sugiere el tipo siguiente al de la última semana definida', () => {
    const d = datosDelEjemplo();
    expect(sugerirTipoSemana(d.ajustes.tipos_semana, d.semanas, '2026-12-07')).toBe('Carga 3');
    expect(sugerirTipoSemana(d.ajustes.tipos_semana, d.semanas, '2026-11-30')).toBe('Carga 2');
  });

  it('tras el último tipo vuelve al primero; sin semanas previas, el primero', () => {
    const d = datosDelEjemplo();
    d.semanas[1]!.tipo = 'Descarga';
    expect(sugerirTipoSemana(d.ajustes.tipos_semana, d.semanas, '2026-12-07')).toBe('Carga 1');
    expect(sugerirTipoSemana(d.ajustes.tipos_semana, d.semanas, '2026-11-16')).toBe('Carga 1');
  });

  it('el ciclo de una fecha: abierto mientras no tenga fecha de fin', () => {
    const d = datosDelEjemplo();
    expect(cicloDeFecha(d.ciclos, '2026-12-07')?.nombre).toBe('Mesociclo invierno');
    expect(cicloDeFecha(d.ciclos, '2026-11-16')).toBeNull();
    d.ciclos[0]!.fecha_fin = '2026-12-06';
    expect(cicloDeFecha(d.ciclos, '2026-12-07')).toBeNull();
  });

  it('crear la semana del 7-dic: va al ciclo abierto y los datos siguen siendo válidos', () => {
    const d = datosDelEjemplo();
    const nueva = semanaConTipo(d.semanas, d.ciclos, '2026-12-07', 'Carga 3', AHORA, () => 'sem_nueva');
    expect(nueva).toEqual({
      id: 'sem_nueva',
      creado_en: AHORA,
      actualizado_en: AHORA,
      ciclo_id: 'cic_invierno',
      fecha_inicio: '2026-12-07',
      tipo: 'Carga 3',
      nota: null,
    });
    expect(validarDatos({ ...d, semanas: [...d.semanas, nueva] })).toEqual([]);
  });

  it('cambiar el tipo de una semana que ya existe no crea otra', () => {
    const d = datosDelEjemplo();
    const cambiada = semanaConTipo(d.semanas, d.ciclos, '2026-11-30', 'Descarga', AHORA);
    expect(cambiada).toEqual({ ...d.semanas[1], tipo: 'Descarga', actualizado_en: AHORA });
  });
});
