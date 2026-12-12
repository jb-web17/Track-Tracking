import { cargarEjemplo, textoEjemplo } from './ayuda-pruebas';
import { crearCopia, importarFusionando, importarReemplazando, leerCopia, nombreArchivoCopia } from './copia';
import { migrarCopia } from './migraciones';
import { seriesDeSesion } from './series';
import type { Datos, Ejercicio, Referencia, Sesion } from './tipos';

// Todas las pruebas parten de pruebas/ejemplo_v1.json. Las de fusión le añaden
// solo lo imprescindible para provocar cada choque de la sección 11.2.

const AHORA = 1800000000000;

/** Los datos del ejemplo, sin la cabecera de la copia. */
function datosEjemplo(): Datos {
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = cargarEjemplo();
  return datos;
}

/** Los datos del ejemplo tal como quedarían en el dispositivo tras importarlos (con los 21 predefinidos). */
function datosEnDispositivo(): Datos {
  const r = importarReemplazando(datosEjemplo(), AHORA - 1000);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.datos;
}

function prs(datos: Datos): string[] {
  return datos.sesiones.flatMap((s) => seriesDeSesion(s).filter((c) => c.serie.pr).map((c) => c.serie.id)).sort();
}

describe('leer una copia (11.2, puntos 1 y 2)', () => {
  it('lee ejemplo_v1.json', () => {
    const r = leerCopia(textoEjemplo());
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.versionOriginal).toBe(1);
    expect(r.datos.sesiones).toHaveLength(6);
    expect('formato' in r.datos).toBe(false);
  });

  it('rechaza lo que no es una copia de la app', () => {
    expect(leerCopia('esto no es JSON')).toMatchObject({ ok: false, errores: [{ mensaje: 'El archivo no es un JSON válido.' }] });
    expect(leerCopia('{"formato":"otra-app"}')).toMatchObject({ ok: false, errores: [{ mensaje: 'Este archivo no es una copia de seguridad de la app.' }] });
  });

  it('rechaza con un mensaje claro una copia de una versión más nueva', () => {
    const copia = cargarEjemplo();
    copia.version_esquema = 2;
    const r = leerCopia(JSON.stringify(copia));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores[0]!.mensaje).toMatch(/más nueva.*Actualiza la app/);
  });

  it('todo o nada: con un error no devuelve datos', () => {
    const copia = cargarEjemplo();
    copia.semanas[0]!.fecha_inicio = '2026-11-24';
    const r = leerCopia(JSON.stringify(copia));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.map((e) => e.ruta)).toContain('semanas[0].fecha_inicio');
  });
});

describe('exportar (11.1)', () => {
  it('nombre del archivo', () => {
    expect(nombreArchivoCopia('2026-12-12')).toBe('entreno-copia-2026-12-12.json');
  });

  it('exportar y volver a leer devuelve lo mismo, campos desconocidos incluidos', () => {
    const datos = datosEjemplo();
    (datos.sesiones[0] as unknown as Record<string, unknown>).campo_futuro = { x: 1 };
    const copia = crearCopia(datos, AHORA);
    expect(copia).toMatchObject({ formato: 'entreno-atletismo', version_esquema: 1, exportado_en: AHORA });
    const r = leerCopia(JSON.stringify(copia));
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.datos).toEqual(datos);
  });
});

describe('reemplazar todo', () => {
  it('vuelve a crear los predefinidos que faltan y mantiene los PR', () => {
    const r = importarReemplazando(datosEjemplo(), AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.datos.ejercicios).toHaveLength(21);
    expect(prs(r.datos)).toEqual(prs(datosEjemplo()));
  });
});

describe('fusionar por id (11.2, punto 3)', () => {
  it('fusionar una copia consigo misma no cambia nada', () => {
    const local = datosEnDispositivo();
    const r = importarFusionando(local, datosEjemplo(), AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(Object.values(r.informe.nuevos).every((n) => n === 0)).toBe(true);
    expect(Object.values(r.informe.actualizados).every((n) => n === 0)).toBe(true);
    expect(r.informe.choques).toEqual([]);
    expect(r.datos).toEqual(local);
  });

  it('gana el actualizado_en más reciente; con empate, lo local', () => {
    const local = datosEnDispositivo();
    const entrante = datosEjemplo();
    entrante.sesiones[0]!.comentario = 'versión de la tableta, más nueva';
    entrante.sesiones[0]!.actualizado_en += 1;
    entrante.sesiones[1]!.comentario = 'versión de la tableta, más vieja';
    entrante.sesiones[1]!.actualizado_en -= 1;
    entrante.sesiones[2]!.comentario = 'versión de la tableta, empate';
    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    const comentario = (i: number) => r.datos.sesiones.find((s) => s.id === local.sesiones[i]!.id)!.comentario;
    expect(comentario(0)).toBe('versión de la tableta, más nueva');
    expect(comentario(1)).toBe('');
    expect(comentario(2)).toBe('');
    expect(r.informe.actualizados.sesiones).toBe(1);
  });
});

describe('choques al fusionar (11.2)', () => {
  it('dos semanas con el mismo lunes: se queda la más reciente', () => {
    const local = datosEnDispositivo();
    const entrante = datosEjemplo();
    entrante.semanas.push({ ...entrante.semanas[1]!, id: 'sem_tableta', tipo: 'Carga 3', actualizado_en: AHORA - 10 });
    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.datos.semanas.filter((s) => s.fecha_inicio === '2026-11-30').map((s) => s.id)).toEqual(['sem_tableta']);
    expect(r.informe.choques).toEqual([{ entidad: 'semanas', ganador: 'sem_tableta', descartado: 'sem_2026-11-30' }]);
  });

  it('dos ejercicios con el mismo nombre: el descartado reasigna sesiones, referencias y variantes', () => {
    const vallasMovil: Ejercicio = {
      id: 'usr:vallas-movil', nombre: 'Saltos de vallas', tipo: 'salto_sin_carrera', descanso_s: 120, predefinido: false,
      archivado: false, base_id: null, apoyos_defecto: 0, creado_en: AHORA - 5000, actualizado_en: AHORA - 5000,
    };
    const local = datosEnDispositivo();
    local.ejercicios.push(vallasMovil, { ...vallasMovil, id: 'usr:vallas-movil-bajas', nombre: 'Saltos de vallas bajas', base_id: 'usr:vallas-movil' });
    // En el móvil, el segundo ejercicio de longitud del 1-dic se anotó como «Saltos de vallas», con una marca a mano.
    const horiz = local.sesiones[5]!.secciones[1]!;
    horiz.ejercicios[1]!.ejercicio_id = 'usr:vallas-movil';
    const ref: Referencia = {
      id: 'ref_vallas', seccion: 'horiz', clave: 'usr:vallas-movil|8|0', valor: 600, metodo: 'manual', reps_test: null,
      serie_id: null, origen: 'entreno', fecha: null, nota: null, creado_en: AHORA - 5000, actualizado_en: AHORA - 5000,
    };
    local.referencias.push(ref);

    const entrante = datosEjemplo();
    entrante.ejercicios.push({ ...vallasMovil, id: 'usr:vallas-tableta', nombre: 'SALTOS DE VALLAS', actualizado_en: AHORA - 100 });

    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.informe.choques).toEqual([{ entidad: 'ejercicios', ganador: 'usr:vallas-tableta', descartado: 'usr:vallas-movil' }]);
    expect(r.datos.ejercicios.some((e) => e.id === 'usr:vallas-movil')).toBe(false);
    const sesion = r.datos.sesiones.find((s) => s.id === local.sesiones[5]!.id)!;
    expect(sesion.secciones[1]!.ejercicios[1]!.ejercicio_id).toBe('usr:vallas-tableta');
    expect(sesion.secciones[1]!.ejercicios[1]!.nombre).toBe('Salto de longitud'); // el nombre copiado no cambia
    expect(r.datos.referencias.find((x) => x.id === 'ref_vallas')!.clave).toBe('usr:vallas-tableta|8|0');
    expect(r.datos.ejercicios.find((e) => e.id === 'usr:vallas-movil-bajas')!.base_id).toBe('usr:vallas-tableta');
  });

  it('si choca con un predefinido, se queda siempre el predefinido', () => {
    const local = datosEnDispositivo();
    const entrante = datosEjemplo();
    entrante.ejercicios.push({ ...entrante.ejercicios[1]!, id: 'usr:mi-sentadilla', nombre: 'sentadilla', predefinido: false, actualizado_en: AHORA - 1 });
    entrante.referencias.push({ ...entrante.referencias[0]!, id: 'ref_mia', clave: 'usr:mi-sentadilla', valor: 115, actualizado_en: AHORA - 1 });
    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.informe.choques).toEqual([{ entidad: 'ejercicios', ganador: 'pre:sentadilla', descartado: 'usr:mi-sentadilla' }]);
    expect(r.datos.referencias.find((x) => x.id === 'ref_mia')!.clave).toBe('pre:sentadilla');
  });

  it('dos borradores: se queda el más reciente; sus referencias de test quedan sin serie', () => {
    const borrador = (base: Sesion, id: string, actualizado_en: number): Sesion => ({
      ...structuredClone(base), id, estado: 'borrador', fecha: '2026-12-03', fin_ms: null, duracion_s: null, actualizado_en,
      secciones: [structuredClone(base.secciones[0]!)],
    });
    const local = datosEnDispositivo();
    const delMovil = borrador(local.sesiones[5]!, 'ses_borrador_movil', AHORA - 300);
    // Cambio los id de serie para que no se repitan con la sesión original.
    for (const c of seriesDeSesion(delMovil)) (c.serie as { id: string }).id += '_m';
    local.sesiones.push(delMovil);
    const idSerieMovil = seriesDeSesion(delMovil)[0]!.serie.id;
    local.referencias.push({ ...local.referencias[0]!, id: 'ref_borrador', serie_id: idSerieMovil, fecha: '2026-12-03', actualizado_en: AHORA - 300 });

    const entrante = datosEjemplo();
    const deLaTableta = borrador(entrante.sesiones[5]!, 'ses_borrador_tableta', AHORA - 200);
    for (const c of seriesDeSesion(deLaTableta)) (c.serie as { id: string }).id += '_t';
    entrante.sesiones.push(deLaTableta);

    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.datos.sesiones.filter((s) => s.estado === 'borrador').map((s) => s.id)).toEqual(['ses_borrador_tableta']);
    expect(r.informe.choques).toEqual([{ entidad: 'sesiones', ganador: 'ses_borrador_tableta', descartado: 'ses_borrador_movil' }]);
    expect(r.datos.referencias.find((x) => x.id === 'ref_borrador')!.serie_id).toBeNull();
  });

  it('tras fusionar se recalculan los PR', () => {
    const local = datosEnDispositivo();
    const entrante = datosEjemplo();
    // La tableta trae una versión más nueva del 30-nov en la que el 7,42 no se llegó a hacer.
    const sec = entrante.sesiones[4]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('se esperaba carrera');
    Object.assign(sec.ejercicios[0]!.bloques[0]!.series[0]!, { estado: 'no_realizada', tiempo_cs: null });
    entrante.sesiones[4]!.actualizado_en += 1;
    const r = importarFusionando(local, entrante, AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(prs(r.datos)).not.toContain('ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893');
    expect(prs(r.datos)).toHaveLength(3); // el mejor 60 m de ese día pasa a ser 7,48: iguala la referencia, no es PR
  });
});

describe('migraciones (sección 13)', () => {
  const v1 = () => cargarEjemplo() as unknown as Record<string, unknown>;

  it('sin migraciones pendientes, la copia v1 no cambia', () => {
    const r = migrarCopia(v1());
    expect(r).toEqual({ ok: true, copia: v1(), desde: 1 });
  });

  it('aplica las migraciones en orden, sube la versión y no toca la copia original', () => {
    const original = v1();
    const migraciones = {
      1: (c: Record<string, unknown>) => ({ ...c, paso_1: true }),
      2: (c: Record<string, unknown>) => ({ ...c, paso_2: c.paso_1 === true }),
    };
    const r = migrarCopia(original, 3, migraciones);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toMatchObject({ version_esquema: 3, paso_1: true, paso_2: true, ajustes: { version_esquema: 3 } });
    expect(original.version_esquema).toBe(1);
    expect('paso_1' in original).toBe(false);
  });

  it('avisa si falta una migración o si la copia es más nueva', () => {
    expect(migrarCopia(v1(), 3, { 1: (c) => c })).toEqual({ ok: false, error: 'Falta la migración de la versión 2 a la 3.' });
    const nueva = { ...v1(), version_esquema: 5 };
    const r = migrarCopia(nueva, 1);
    expect(r.ok).toBe(false);
  });
});
