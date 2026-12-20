import { es } from '../textos/es';
import { datosDelEjemplo, ejemploV1 } from '../dominio/ayuda-pruebas';
import { VERSION_ESQUEMA, type Datos, type EjercicioGym } from '../dominio/tipos';
import { validarDatos } from '../dominio/validacion';
import { arrancar } from './arranque';
import { abrirAlmacenDePrueba, ordenadoPorId } from './ayuda-pruebas';

const AHORA = 1796300000000;

describe('abrir la app', () => {
  it('la primera vez crea los ajustes y los 121 predefinidos, sin pedir copia', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.nueva).toBe(true);
    expect((await almacen.cargarDatos())!.ejercicios).toHaveLength(121);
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
    expect((await almacen.cargarDatos())!.ejercicios).toHaveLength(121); // el ejemplo traía 8
  });

  it('no toca datos de una versión más nueva de la app', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    datos.ajustes.version_esquema = VERSION_ESQUEMA + 1;
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await arrancar(almacen, AHORA);
    expect(r).toEqual({ ok: false, error: es.importar.datosMasNuevos(VERSION_ESQUEMA + 1) });
    expect((await almacen.cargarDatos())!.ajustes.version_esquema).toBe(VERSION_ESQUEMA + 1);
  });

  it('un predefinido nuevo que se llama como uno tuyo: se queda con tus entrenos y tus marcas, y antes se guarda una copia', async () => {
    // Como si «Press banca» llegara en un catálogo nuevo y el usuario ya la tuviera creada.
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    Object.assign(datos.ejercicios.find((e) => e.id === 'pre:press-banca')!, { id: 'usr:press', nombre: 'press banca', predefinido: false });
    Object.assign(datos.sesiones[2]!.secciones[0]!.ejercicios[0] as EjercicioGym, { ejercicio_id: 'usr:press', rm_de_id: 'usr:press' });
    datos.referencias.find((x) => x.clave === 'pre:press-banca')!.clave = 'usr:press';
    await almacen.reemplazarDatos(datos, AHORA);

    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    const guardados = (await almacen.cargarDatos())!;
    expect(guardados).toEqual(ordenadoPorId(r.datos));
    expect(guardados.ejercicios).toHaveLength(121);
    expect(validarDatos(guardados)).toEqual([]);
    const del26nov = guardados.sesiones.find((s) => s.fecha === '2026-11-26')!;
    expect(del26nov.secciones[0]!.ejercicios[0]).toMatchObject({ ejercicio_id: 'pre:press-banca', rm_de_id: 'pre:press-banca' });
    expect(guardados.referencias.map((x) => x.clave)).toContain('pre:press-banca');
    expect((await almacen.copiasAutomaticas()).map((c) => c.motivo)).toEqual([es.importar.motivoCopiaCatalogo]);
  });
});

describe('migrar al abrir (sección 13)', () => {
  /** Los datos de un dispositivo con la v1 de la app y un entreno a medias. */
  function datosV1(): Datos {
    const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = ejemploV1() as unknown as Datos & Record<'formato' | 'version_esquema' | 'exportado_en', unknown>;
    Object.assign(datos.sesiones[5]!, { estado: 'borrador', fin_ms: null, duracion_s: null });
    return datos;
  }

  it('guarda antes una copia automática de lo anterior y después migra, también el entreno en curso', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosV1(), AHORA);
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.migradaDesde).toBe(1);

    const guardados = (await almacen.cargarDatos())!;
    expect(guardados.ajustes.version_esquema).toBe(VERSION_ESQUEMA);
    expect(guardados).toEqual(ordenadoPorId(r.datos));
    expect(validarDatos(guardados)).toEqual([]);
    expect(r.borrador!.secciones[0]!.ejercicios[0]).toMatchObject({ ejercicio_id: 'pre:sentadilla', rm_de_id: 'pre:sentadilla' });

    const [copia, ...otras] = await almacen.copiasAutomaticas();
    expect(otras).toEqual([]);
    expect(copia!.motivo).toBe(es.importar.motivoCopiaMigracion(1, VERSION_ESQUEMA));
    const contenido = JSON.parse(copia!.texto);
    expect(contenido.version_esquema).toBe(1);
    expect(contenido).toMatchObject({ ...ordenadoPorId(datosV1()) });

    // Abrirla otra vez no vuelve a migrar ni a guardar copia.
    const otra = await arrancar(almacen, AHORA + 1000);
    expect(otra.ok && otra.migradaDesde).toBeNull();
    expect(await almacen.copiasAutomaticas()).toHaveLength(1);
  });

  it('con el borrador del esquema 2 (nunca publicado): guarda copia, lo pone al día y solo una vez', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    for (const e of datos.ejercicios as unknown as Record<string, unknown>[]) {
      if (e.tipo !== 'gym') continue;
      delete e.tipo_gym;
      delete e.rm_propio;
      Object.assign(e, { rol: 'principal', rm_de_id: null, base_id: null });
    }
    datos.ajustes.version_esquema = 2;
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    const guardados = (await almacen.cargarDatos())!;
    expect(validarDatos(guardados)).toEqual([]);
    expect(guardados.ejercicios.find((e) => e.id === 'pre:peso-muerto-rumano')).toMatchObject({ tipo_gym: 'carga', base_id: 'pre:peso-muerto' });
    expect(await almacen.copiasAutomaticas()).toHaveLength(1);
    const otra = await arrancar(almacen, AHORA + 1000);
    expect(otra.ok && otra.migradaDesde).toBeNull();
  });

  it('de la 3 a la 4, los PR de altura se recalculan por apoyos, sin tocar `actualizado_en`', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    datos.ajustes.version_esquema = 3;
    const salvada = (d: Datos, fecha: string, cm: number) => {
      const sesion = d.sesiones.find((s) => s.fecha === fecha && s.secciones.some((x) => x.tipo === 'vert'))!;
      const serie = sesion.secciones.flatMap((x) => (x.tipo === 'vert' ? x.ejercicios.flatMap((e) => e.series) : [])).find((s) => s.altura_cm === cm && s.estado === 'salvado')!;
      return { sesion, serie };
    };
    salvada(datos, '2026-11-24', 160).serie.apoyos = 5;
    const antes = salvada(datos, '2026-12-01', 170);
    antes.serie.apoyos = 5;
    expect(antes.serie.pr).toBe(false); // sin apoyos en la clave, el 1,80 del 24 nov era mejor
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await arrancar(almacen, AHORA);
    if (!r.ok) throw new Error(r.error);
    const despues = salvada((await almacen.cargarDatos())!, '2026-12-01', 170);
    expect(despues.serie.pr).toBe(true);
    expect(despues.sesion.actualizado_en).toBe(antes.sesion.actualizado_en);
  });

  it('si la migración falla, los datos se quedan como estaban', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const desde = VERSION_ESQUEMA;
    const r = await arrancar(almacen, AHORA, { version: desde + 2, migraciones: { [desde]: (c) => c } }); // falta la segunda
    expect(r).toEqual({ ok: false, error: es.importar.faltaMigracion(desde + 1) });
    expect(await almacen.cargarDatos()).toEqual(ordenadoPorId(datosDelEjemplo()));
  });
});
