import { es } from '../textos/es';
import { datosIniciales } from './ajustes';
import { cargarEjemplo } from './ayuda-pruebas';
import { contarPendientes, terminarSesion } from './sesion';
import { seriesDeSesion } from './series';
import type { Sesion } from './tipos';
import { validarDatos } from './validacion';

/** El entreno del 1-dic devuelto a borrador, con las dos últimas series de sentadilla sin hacer. */
function borradorDel1Dic(): Sesion {
  const s = cargarEjemplo().sesiones[5]!;
  s.estado = 'borrador';
  s.fin_ms = null;
  s.duracion_s = null;
  const sec = s.secciones[0]!;
  if (sec.tipo !== 'gym') throw new Error('se esperaba gimnasio');
  for (const serie of sec.ejercicios[0]!.series.slice(3)) Object.assign(serie, { estado: 'pendiente', reps: null, kg: null });
  return s;
}

describe('terminar un entreno', () => {
  it('cuenta las series pendientes para avisar antes de guardar', () => {
    expect(contarPendientes(borradorDel1Dic())).toBe(2);
  });

  it('lo pendiente pasa a no realizado y se guardan fin y duración', () => {
    const b = borradorDel1Dic();
    const fin = b.inicio_ms + 72 * 60000;
    const r = terminarSesion(b, fin);
    if (!r.ok) throw new Error(r.error);
    expect(r.sesion).toMatchObject({ estado: 'guardada', fin_ms: fin, duracion_s: 4320, actualizado_en: fin });
    expect(contarPendientes(r.sesion)).toBe(0);
    expect(seriesDeSesion(r.sesion).filter((c) => c.serie.estado === 'no_realizada')).toHaveLength(2);
    // El resultado cumple las reglas de una sesión guardada (sección 12).
    const datos = { ...datosIniciales(0), sesiones: [r.sesion] };
    expect(validarDatos(datos)).toEqual([]);
  });

  it('no deja guardar sin título ni guardar dos veces', () => {
    const sinTitulo = { ...borradorDel1Dic(), titulo: '   ' };
    expect(terminarSesion(sinTitulo, 0)).toEqual({ ok: false, error: es.guardar.sinTitulo });
    expect(terminarSesion(cargarEjemplo().sesiones[0]!, 0).ok).toBe(false);
  });

  it('quita las secciones que se quedaron sin ejercicios', () => {
    const b = borradorDel1Dic();
    b.secciones.push({ tipo: 'lanz', ejercicios: [] });
    const r = terminarSesion(b, b.inicio_ms + 1000);
    if (!r.ok) throw new Error(r.error);
    expect(r.sesion.secciones.map((s) => s.tipo)).toEqual(['gym', 'horiz', 'vert']);
  });
});

describe('datos de una instalación nueva', () => {
  it('son válidos y traen los 21 predefinidos', () => {
    const d = datosIniciales(1800000000000);
    expect(d.ejercicios).toHaveLength(21);
    expect(validarDatos(d)).toEqual([]);
  });
});
