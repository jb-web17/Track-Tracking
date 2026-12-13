import { es } from '../textos/es';
import { cargarEjemplo, datosDelEjemplo, textoEjemplo } from '../dominio/ayuda-pruebas';
import { leerCopia } from '../dominio/copia';
import { arrancar } from './arranque';
import { abrirAlmacenDePrueba, idsPR } from './ayuda-pruebas';
import { exportarCopia, importarCopia, necesitaAvisoCopia } from './copias';
import { guardarBorrador } from './entreno';

const AHORA = 1796300000000;
const DIA = 86400000;

describe('exportar la copia de seguridad', () => {
  it('da el archivo con su nombre, se puede volver a leer y ya no hay datos sin copiar', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    expect((await almacen.leerMeta()).cambios_sin_copia_desde_ms).toBe(AHORA);

    const { nombre, texto } = await exportarCopia(almacen, AHORA + DIA, '2026-12-12');
    expect(nombre).toBe('entreno-copia-2026-12-12.json');
    expect(leerCopia(texto).ok).toBe(true);
    expect(await almacen.leerMeta()).toEqual({ ultima_copia_ms: AHORA + DIA, cambios_sin_copia_desde_ms: null });
  });
});

describe('importar una copia de seguridad', () => {
  it('reemplazar todo en un dispositivo nuevo', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await arrancar(almacen, AHORA);
    const r = await importarCopia(almacen, textoEjemplo(), 'reemplazar', AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r));
    const guardados = (await almacen.cargarDatos())!;
    expect(guardados.sesiones).toHaveLength(6);
    expect(guardados.ejercicios).toHaveLength(21);
    expect(idsPR(guardados)).toEqual(idsPR(datosDelEjemplo()));
  });

  it('fusionar conserva lo del dispositivo y añade lo de la copia', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await arrancar(almacen, AHORA);
    await almacen.guardar('semanas', [{ id: 'sem_local', ciclo_id: null, fecha_inicio: '2026-12-07', tipo: 'Descarga', nota: null, creado_en: AHORA, actualizado_en: AHORA }], AHORA);
    const r = await importarCopia(almacen, textoEjemplo(), 'fusionar', AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r));
    const guardados = (await almacen.cargarDatos())!;
    expect(guardados.semanas.map((s) => s.id).sort()).toEqual(['sem_2026-11-23', 'sem_2026-11-30', 'sem_local']);
    expect(guardados.sesiones).toHaveLength(6);
  });

  it('un archivo con errores no toca nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const copia = cargarEjemplo();
    copia.semanas[0]!.fecha_inicio = '2026-11-24'; // martes
    copia.sesiones = [];
    const r = await importarCopia(almacen, JSON.stringify(copia), 'reemplazar', AHORA);
    expect(r.ok).toBe(false);
    expect((await almacen.cargarDatos())!.sesiones).toHaveLength(6);
  });
});

describe('reemplazar todo con un entreno en curso (11.2)', () => {
  /** Un dispositivo nuevo con un entreno a medias (el del 1-dic del ejemplo, con otros id para no chocar con la copia). */
  async function conEntrenoEnCurso() {
    const almacen = await abrirAlmacenDePrueba();
    await arrancar(almacen, AHORA);
    const borrador = { ...datosDelEjemplo().sesiones[5]!, id: 'ses_en_curso', estado: 'borrador' as const, fin_ms: null, duracion_s: null };
    for (const sec of borrador.secciones) for (const ej of sec.ejercicios) for (const s of 'series' in ej ? ej.series : []) s.id += '_en_curso';
    await guardarBorrador(almacen, borrador, AHORA);
    return { almacen, borrador };
  }

  it('sin confirmación no escribe nada y dice qué entreno se perdería', async () => {
    const { almacen, borrador } = await conEntrenoEnCurso();
    const r = await importarCopia(almacen, textoEjemplo(), 'reemplazar', AHORA);
    expect(r.ok).toBe(false);
    if (r.ok || !('pideConfirmacion' in r)) throw new Error('debía pedir confirmación');
    expect(r.pideConfirmacion.entrenoEnCurso.id).toBe('ses_en_curso');
    expect((await almacen.borradorActual())?.titulo).toBe(borrador.titulo);
    expect((await almacen.cargarDatos())!.sesiones).toHaveLength(1);
  });

  it('con la confirmación reemplaza y el entreno en curso desaparece', async () => {
    const { almacen } = await conEntrenoEnCurso();
    const r = await importarCopia(almacen, textoEjemplo(), 'reemplazar', AHORA, { confirmaPerderEntreno: true });
    expect(r.ok).toBe(true);
    expect(await almacen.borradorActual()).toBeNull();
    expect((await almacen.cargarDatos())!.sesiones).toHaveLength(6);
  });

  it('fusionar no pide confirmación y conserva el entreno en curso', async () => {
    const { almacen } = await conEntrenoEnCurso();
    const r = await importarCopia(almacen, textoEjemplo(), 'fusionar', AHORA);
    if (!r.ok) throw new Error(JSON.stringify(r).slice(0, 600));
    expect((await almacen.borradorActual())?.id).toBe('ses_en_curso');
  });

  it('un archivo con errores da sus errores antes de pedir confirmación', async () => {
    const { almacen } = await conEntrenoEnCurso();
    const r = await importarCopia(almacen, '{"formato":"otra-app"}', 'reemplazar', AHORA);
    expect(r).toEqual({ ok: false, errores: [{ ruta: 'archivo', mensaje: es.importar.noEsCopia }] });
  });
});

describe('copias automáticas', () => {
  it('se guardan solo las tres últimas', async () => {
    const almacen = await abrirAlmacenDePrueba();
    for (let i = 1; i <= 4; i++) {
      await almacen.guardarCopiaAutomatica({ id: `copia_${i}`, creado_en: AHORA + i * DIA, motivo: `prueba ${i}`, texto: '{}' });
    }
    expect((await almacen.copiasAutomaticas()).map((c) => c.id)).toEqual(['copia_2', 'copia_3', 'copia_4']);
  });
});

describe('aviso de copia (sección 10)', () => {
  it('solo avisa si hay datos nuevos y han pasado más de 14 días', () => {
    expect(necesitaAvisoCopia({ ultima_copia_ms: AHORA - 30 * DIA, cambios_sin_copia_desde_ms: null }, AHORA)).toBe(false);
    expect(necesitaAvisoCopia({ ultima_copia_ms: AHORA - 10 * DIA, cambios_sin_copia_desde_ms: AHORA - DIA }, AHORA)).toBe(false);
    expect(necesitaAvisoCopia({ ultima_copia_ms: AHORA - 15 * DIA, cambios_sin_copia_desde_ms: AHORA - DIA }, AHORA)).toBe(true);
  });

  it('si nunca se hizo copia, cuenta desde el primer cambio', () => {
    expect(necesitaAvisoCopia({ ultima_copia_ms: null, cambios_sin_copia_desde_ms: AHORA - 3 * DIA }, AHORA)).toBe(false);
    expect(necesitaAvisoCopia({ ultima_copia_ms: null, cambios_sin_copia_desde_ms: AHORA - 15 * DIA }, AHORA)).toBe(true);
  });
});
