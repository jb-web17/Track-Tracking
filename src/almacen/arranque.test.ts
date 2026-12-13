import { es } from '../textos/es';
import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import type { Sesion } from '../dominio/tipos';
import { arrancar } from './arranque';
import { abrirAlmacenDePrueba, ordenadoPorId } from './ayuda-pruebas';

const AHORA = 1796300000000;

describe('abrir la app', () => {
  it('la primera vez crea los ajustes y los 21 predefinidos, sin pedir copia', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.nueva).toBe(true);
    expect((await almacen.cargarDatos())!.ejercicios).toHaveLength(21);
    expect(await almacen.leerMeta()).toEqual({ ultima_copia_ms: null, cambios_sin_copia_desde_ms: null, aviso_copia_pospuesto_hasta_ms: null });
  });

  it('guarda y lee los datos tal cual', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    expect(await almacen.cargarDatos()).toEqual(ordenadoPorId(datosDelEjemplo()));
  });

  it('ofrece continuar el entreno en curso y completa los predefinidos que falten', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    Object.assign(datos.sesiones[5]!, { estado: 'borrador', fin_ms: null, duracion_s: null });
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.nueva).toBe(false);
    expect(r.borrador?.id).toBe(datos.sesiones[5]!.id);
    expect((await almacen.borradorActual())?.id).toBe(datos.sesiones[5]!.id);
    expect((await almacen.cargarDatos())!.ejercicios).toHaveLength(21); // el ejemplo traía 8
  });

  it('no toca datos de una versión más nueva de la app', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    datos.ajustes.version_esquema = 2;
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await arrancar(almacen, AHORA);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(es.importar.datosMasNuevos(2));
    expect((await almacen.cargarDatos())!.ajustes.version_esquema).toBe(2);
  });
});

describe('migrar al abrir (sección 13)', () => {
  /** Una migración de prueba de la v1 a la v2: añade un campo a cada sesión. */
  const migraciones = {
    1: (c: Record<string, unknown>) => ({ ...c, sesiones: (c.sesiones as Sesion[]).map((s) => ({ ...s, campo_v2: 'nuevo' })) }),
  };

  it('guarda antes una copia automática de lo anterior y después migra', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const r = await arrancar(almacen, AHORA, { version: 2, migraciones });
    if (!r.ok) throw new Error(r.error);
    expect(r.migradaDesde).toBe(1);

    const guardados = (await almacen.cargarDatos())!;
    expect(guardados.ajustes.version_esquema).toBe(2);
    expect(guardados.sesiones.every((s) => (s as unknown as Record<string, unknown>).campo_v2 === 'nuevo')).toBe(true);

    const [copia, ...otras] = await almacen.copiasAutomaticas();
    expect(otras).toEqual([]);
    expect(copia!.motivo).toBe(es.importar.motivoCopiaMigracion(1, 2));
    const contenido = JSON.parse(copia!.texto);
    expect(contenido.version_esquema).toBe(1);
    expect(contenido.sesiones).toEqual(ordenadoPorId(datosDelEjemplo()).sesiones);
  });

  it('si la migración falla, los datos se quedan como estaban', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const r = await arrancar(almacen, AHORA, { version: 3, migraciones }); // falta la de 2 a 3
    expect(r).toEqual({ ok: false, error: es.importar.faltaMigracion(2) });
    expect(await almacen.cargarDatos()).toEqual(ordenadoPorId(datosDelEjemplo()));
  });
});
