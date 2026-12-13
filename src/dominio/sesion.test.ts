import { es } from '../textos/es';
import { datosIniciales } from './ajustes';
import { cargarEjemplo } from './ayuda-pruebas';
import { aplicarPR } from './pr';
import { contarPendientes, crearBorrador, progresoSeccion, progresoSesion, prsProvisionales, terminarSesion, tituloParecido, titulosUsados } from './sesion';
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

describe('entreno en curso: lo que enseña la pantalla Sesión', () => {
  it('un entreno nuevo está vacío y es válido como borrador', () => {
    const b = crearBorrador('ses_nueva', 1796300000000, '2026-12-13');
    expect(b).toMatchObject({ estado: 'borrador', titulo: '', secciones: [], inicio_ms: 1796300000000, fin_ms: null, es_dia_test: false });
    expect(validarDatos({ ...datosIniciales(0), sesiones: [b] })).toEqual([]);
  });

  it('progreso: lo pendiente falta; lo marcado como no realizado sale de la cuenta', () => {
    const b = borradorDel1Dic();
    const gym = b.secciones[0]!;
    const antes = progresoSeccion(gym);
    expect(antes.total - antes.hechas).toBe(2); // las dos series de sentadilla sin hacer
    expect(progresoSesion(b).total - progresoSesion(b).hechas).toBe(contarPendientes(b));

    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios[0]!.series[4]!.estado = 'no_realizada';
    expect(progresoSeccion(gym)).toEqual({ hechas: antes.hechas, total: antes.total - 1 });
  });

  it('títulos ya usados: sin repetir y el más reciente primero', () => {
    const titulos = titulosUsados(cargarEjemplo().sesiones);
    expect(titulos).toEqual([
      { titulo: 'Pierna + saltos', fecha: '2026-12-01' },
      { titulo: 'Velocidad + lanzamientos', fecha: '2026-11-30' },
      { titulo: 'Tren superior', fecha: '2026-11-26' },
      { titulo: 'Velocidad', fecha: '2026-11-23' },
    ]);
    // Los borradores no cuentan.
    expect(titulosUsados([borradorDel1Dic()])).toEqual([]);
  });

  it('un título nuevo casi igual que uno usado se cambia por el usado (decisión 11)', () => {
    const titulos = titulosUsados(cargarEjemplo().sesiones);
    expect(tituloParecido(titulos, '  pierna+SALTOS ')).toBe('Pierna + saltos');
    expect(tituloParecido(titulos, 'Velocidad y vallas')).toBeNull();
    expect(tituloParecido(titulos, '   ')).toBeNull();
  });

  it('PR provisionales del entreno en curso: los mismos que salen al guardarlo', () => {
    const datos = cargarEjemplo();
    const [borrador] = aplicarPR([datos.sesiones[5]!], new Set());
    const b = { ...borrador!, estado: 'borrador' as const, fin_ms: null, duracion_s: null };
    expect(prsProvisionales(datos.sesiones, datos.referencias, b).sort()).toEqual([
      'ser_1a4f44f9-a651-1445-b9f3-635cf88c422b',
      'ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07',
    ]);
  });
});
