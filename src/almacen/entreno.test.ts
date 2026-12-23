import { es } from '../textos/es';
import { datosDeDemo, datosDelEjemplo, ponerTest } from '../dominio/ayuda-pruebas';
import { instanteLocal } from '../dominio/fechas';
import { aplicarPR } from '../dominio/pr';
import { seriesDeSesion } from '../dominio/series';
import { cambiarDuracion, crearBorradorAPosteriori } from '../dominio/sesion';
import type { Datos, Referencia, SerieGym, Sesion } from '../dominio/tipos';
import { arrancar } from './arranque';
import { crearAutoguardado } from './autoguardado';
import { abrirAlmacenDePrueba, idsPR, ordenadoPorId } from './ayuda-pruebas';
import { borrarEntreno, cambiarMarca, guardarBorrador, guardarEdicion, terminarEntreno } from './entreno';

const AHORA = 1796300000000;

/** El ejemplo con el entreno del 1-dic aún en curso (borrador y sin PR calculados). */
function conBorrador(): { datos: Datos; borrador: Sesion } {
  const datos = datosDelEjemplo();
  const [borrador] = aplicarPR([datos.sesiones[5]!], new Set());
  Object.assign(borrador!, { estado: 'borrador', fin_ms: null, duracion_s: null });
  datos.sesiones[5] = borrador!;
  return { datos, borrador: borrador! };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('terminar el entreno', () => {
  it('guarda la sesión, calcula sus PR y deja el resto igual', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    const fin = borrador.inicio_ms + 72 * 60000;

    const r = await terminarEntreno(almacen, borrador, fin);
    if (!r.ok) throw new Error(r.error);
    expect(r.prsDeLaSesion.sort()).toEqual(['ser_1a4f44f9-a651-1445-b9f3-635cf88c422b', 'ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07']);

    const guardados = (await almacen.cargarDatos())!;
    expect(guardados.sesiones.find((s) => s.id === borrador.id)).toMatchObject({ estado: 'guardada', fin_ms: fin, duracion_s: 4320 });
    expect(await almacen.borradorActual()).toBeNull();
    expect(idsPR(guardados)).toEqual(idsPR(datosDelEjemplo())); // los mismos cuatro PR del archivo
  });

  it('los tests elegidos crean su marca en la misma escritura, y entra en el PR (4.6)', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    const test = ponerTest(borrador, seriesDeSesion(borrador).find((c) => c.seccion === 'gym')!.serie.id);
    test.kg = 105; // 5 × 105 kg: Epley 122,5, más que los 120 de antes
    await almacen.reemplazarDatos(datos, AHORA);
    const escribir = vi.spyOn(almacen, 'aplicarCambios');

    const r = await terminarEntreno(almacen, borrador, borrador.inicio_ms + 3_600_000, { 'pre:sentadilla': { metodo: 'epley', serie_id: test.id } });
    if (!r.ok) throw new Error(r.error);
    expect(escribir).toHaveBeenCalledTimes(1);
    expect(r.prsDeLaSesion).toContain(test.id);

    const enLaBase = (await almacen.cargarDatos())!;
    expect(enLaBase.referencias.find((x) => x.serie_id === test.id)).toMatchObject({ clave: 'pre:sentadilla', valor: 122.5, metodo: 'epley', origen: 'test', fecha: '2026-12-01' });
    expect(idsPR(enLaBase)).toContain(test.id);
  });

  it('un segundo «Terminar» no la vuelve a guardar con otra hora de fin', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    expect((await terminarEntreno(almacen, borrador, AHORA)).ok).toBe(true);
    expect(await terminarEntreno(almacen, borrador, AHORA + 60000)).toEqual({ ok: false, error: es.guardar.yaGuardada });
    expect((await almacen.cargarDatos())!.sesiones.find((s) => s.id === borrador.id)!.fin_ms).toBe(AHORA);
  });

  it('sin título no escribe nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    const r = await terminarEntreno(almacen, { ...borrador, titulo: '' }, AHORA);
    expect(r.ok).toBe(false);
    expect((await almacen.borradorActual())?.id).toBe(borrador.id);
  });

  it('con el primer entreno guardado pide que el navegador no borre los datos', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } });
    const almacen = await abrirAlmacenDePrueba();
    await arrancar(almacen, AHORA); // dispositivo nuevo
    const primero = { ...conBorrador().borrador, id: 'ses_primera' };
    await guardarBorrador(almacen, primero, AHORA);
    expect((await terminarEntreno(almacen, primero, AHORA + 3600000)).ok).toBe(true);
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1)); // se pide sin esperar la respuesta

    const segundo = { ...primero, id: 'ses_segunda', fecha: '2026-12-02', inicio_ms: primero.inicio_ms + 86400000 };
    for (const sec of segundo.secciones) for (const ej of sec.ejercicios) for (const s of 'series' in ej ? ej.series : []) s.id += '_2';
    await guardarBorrador(almacen, segundo, AHORA);
    expect((await terminarEntreno(almacen, segundo, AHORA + 90000000)).ok).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1); // solo la primera vez
  });
});

describe('autoguardado sobre IndexedDB', () => {
  it('el entreno en curso queda guardado con su última versión', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    const auto = crearAutoguardado((s) => guardarBorrador(almacen, s, Date.now()), { retrasoMs: 10 });
    auto.programar({ ...borrador, comentario: 'primera nota' });
    auto.programar({ ...borrador, comentario: 'nota corregida' });
    await auto.vaciar();
    expect((await almacen.borradorActual())?.comentario).toBe('nota corregida');
  });

  it('no acepta una sesión que no es un borrador', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await expect(guardarBorrador(almacen, datosDelEjemplo().sesiones[0]!, AHORA)).rejects.toThrow(/entreno en curso/);
  });

  it('no escribe un borrador encima de una sesión que ya está guardada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const guardada = datosDelEjemplo().sesiones[0]!;
    const escrito = await guardarBorrador(almacen, { ...guardada, estado: 'borrador', comentario: 'copia vieja' }, AHORA);
    expect(escrito).toBe(false);
    const enLaBase = (await almacen.cargarDatos())!.sesiones.find((s) => s.id === guardada.id);
    expect(enLaBase).toEqual(guardada); // ni estado, ni comentario, ni actualizado_en cambian
    expect(await almacen.borradorActual()).toBeNull();
  });

  it('un autoguardado que llega después de «Terminar entreno» no reabre la sesión', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    const auto = crearAutoguardado((s) => guardarBorrador(almacen, s, AHORA), { retrasoMs: 10 });
    auto.programar({ ...borrador, comentario: 'cambio de última hora' });
    expect((await terminarEntreno(almacen, borrador, AHORA)).ok).toBe(true);
    await auto.vaciar(); // la escritura pendiente llega tarde
    const enLaBase = (await almacen.cargarDatos())!.sesiones.find((s) => s.id === borrador.id)!;
    expect(enLaBase.estado).toBe('guardada');
    expect(await almacen.borradorActual()).toBeNull();
  });
});

describe('descartar el entreno', () => {
  it('borra el borrador, con lo que tuviera pendiente de autoguardar, y nada más', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos(datos, AHORA);
    const auto = crearAutoguardado((s) => guardarBorrador(almacen, s, AHORA), { retrasoMs: 10 });
    auto.programar({ ...borrador, comentario: 'cambio sin guardar' });
    // La pantalla vacía el autoguardado antes de borrar: así no queda una escritura que lo resucite.
    await auto.vaciar();
    expect(await almacen.borrarBorrador(borrador.id)).toBe(true);
    const quedan = (await almacen.cargarDatos())!.sesiones;
    expect(await almacen.borradorActual()).toBeNull();
    expect(quedan.map((s) => s.id).sort()).toEqual(datos.sesiones.filter((s) => s.id !== borrador.id).map((s) => s.id).sort());
  });

  it('no borra una sesión guardada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const datos = datosDelEjemplo();
    await almacen.reemplazarDatos(datos, AHORA);
    expect(await almacen.borrarBorrador(datos.sesiones[0]!.id)).toBe(false);
    expect((await almacen.cargarDatos())!.sesiones).toHaveLength(datos.sesiones.length);
  });
});

describe('referencias y PR', () => {
  const marcaAMano: Referencia = {
    id: 'ref_a_mano', seccion: 'carrera', clave: '60|1', valor: 740, metodo: 'manual', reps_test: null, serie_id: null,
    origen: 'competicion', fecha: null, nota: 'Mejor marca de pista cubierta', test_gym: null, elecciones: [], creado_en: AHORA, actualizado_en: AHORA,
  };
  const SERIE_742 = 'ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893';

  it('una marca previa mejor que el 7,42 le quita el PR; al borrarla, lo recupera', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);

    const conMarca = await cambiarMarca(almacen, { guardar: marcaAMano }, AHORA);
    if (!conMarca.ok) throw new Error(conMarca.error);
    expect(idsPR((await almacen.cargarDatos())!)).not.toContain(SERIE_742);
    expect((await almacen.cargarDatos())!.referencias.map((r) => r.id)).toContain('ref_a_mano');

    const sinMarca = await cambiarMarca(almacen, { borrar: 'ref_a_mano' }, AHORA);
    if (!sinMarca.ok) throw new Error(sinMarca.error);
    expect(idsPR((await almacen.cargarDatos())!)).toContain(SERIE_742);
  });

  it('una referencia no válida no se escribe', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const r = await cambiarMarca(almacen, { guardar: { ...marcaAMano, clave: '60 metros' } }, AHORA);
    expect(r.ok).toBe(false);
    expect((await almacen.cargarDatos())!.referencias.map((x) => x.id)).not.toContain('ref_a_mano');
  });
});

describe('editar, añadir a posteriori y borrar entrenos (4.4.1)', () => {
  const HOY = new Date(2026, 11, 13, 21, 0).getTime();
  const TEST_125 = 'ser_f38b2ffc-80a4-df5a-51c9-bc701e7ea419';
  const del9 = (d: Datos) => structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!);
  const serieGym = (s: Sesion, id: string) => seriesDeSesion(s).find((c) => c.serie.id === id)!.serie as SerieGym;

  it('guardar cambios escribe la sesión, su marca y los PR juntos (demo: el test de 125 pasa a 120)', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const d = datosDeDemo();
    await almacen.reemplazarDatos(d, AHORA);
    const copia = del9(d);
    serieGym(copia, TEST_125).kg = 120;
    const r = await guardarEdicion(almacen, copia, HOY);
    if (!r.ok) throw new Error(r.error);

    const enLaBase = (await almacen.cargarDatos())!;
    expect(serieGym(enLaBase.sesiones.find((s) => s.id === copia.id)!, TEST_125)).toMatchObject({ kg: 120, pr: false });
    expect(enLaBase.referencias.find((x) => x.serie_id === TEST_125)!.valor).toBe(120);
    expect(idsPR(enLaBase)).toEqual(idsPR(r.datos));
    expect(await almacen.borradorActual()).toBeNull(); // editar no crea un entreno en curso
  });

  it('un test marcado al editar también crea su marca', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const d = datosDeDemo();
    await almacen.reemplazarDatos(d, AHORA);
    const copia = structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-02')!);
    const press = seriesDeSesion(copia).find((c) => c.ejercicio.ejercicio_id === 'pre:press-banca')!.serie.id; // 5 × 65 kg
    ponerTest(copia, press);
    const r = await guardarEdicion(almacen, copia, HOY, { 'pre:press-banca': { metodo: 'real', serie_id: press } });
    expect(r.ok).toBe(true);
    const refs = (await almacen.cargarDatos())!.referencias;
    expect(refs.find((x) => x.serie_id === press)).toMatchObject({ valor: 65, metodo: 'real', fecha: '2026-12-02' });
    expect(refs.find((x) => x.serie_id === TEST_125)!.valor).toBe(125); // la que ya estaba, igual
  });

  it('si la edición no vale, no escribe nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const d = datosDeDemo();
    await almacen.reemplazarDatos(d, AHORA);
    const r = await guardarEdicion(almacen, { ...del9(d), fecha: '2026-12-20' }, HOY);
    expect(r).toEqual({ ok: false, error: es.guardar.diaFuturo });
    expect(ordenadoPorId((await almacen.cargarDatos())!)).toEqual(ordenadoPorId(d));
  });

  it('borrar quita la sesión y deja suelta su marca, en una escritura', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const d = datosDeDemo();
    await almacen.reemplazarDatos(d, AHORA);
    const id = del9(d).id;
    expect((await borrarEntreno(almacen, id, HOY)).ok).toBe(true);
    const enLaBase = (await almacen.cargarDatos())!;
    expect(enLaBase.sesiones.some((s) => s.id === id)).toBe(false);
    expect(enLaBase.referencias.find((x) => x.valor === 125)).toMatchObject({ serie_id: null, fecha: '2026-12-09' });
  });

  it('un entreno añadido a posteriori se guarda con la duración escrita y crea su semana si falta', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDeDemo(), AHORA); // semanas del 30-nov y del 7-dic
    const inicio = instanteLocal('2026-11-25', 10, 0);
    const b = cambiarDuracion({ ...crearBorradorAPosteriori('ses_pasado', '2026-11-25', inicio, HOY), titulo: 'Técnica' }, 3600);
    await guardarBorrador(almacen, b, HOY);
    const r = await terminarEntreno(almacen, b, HOY + 60_000);
    if (!r.ok) throw new Error(r.error);
    expect(r.sesion).toMatchObject({ estado: 'guardada', duracion_s: 3600, fin_ms: inicio + 3_600_000 });
    expect(r.semanaNueva).toMatchObject({ fecha_inicio: '2026-11-23', tipo: 'Carga 1' });
    const enLaBase = (await almacen.cargarDatos())!;
    expect(enLaBase.semanas.map((s) => s.fecha_inicio).sort()).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    expect(await almacen.borradorActual()).toBeNull();
  });

  it('un entreno en directo sin semana no la crea: la pide Inicio', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const { datos, borrador } = conBorrador();
    await almacen.reemplazarDatos({ ...datos, semanas: [] }, AHORA);
    const r = await terminarEntreno(almacen, borrador, borrador.inicio_ms + 3_600_000);
    if (!r.ok) throw new Error(r.error);
    expect(r.semanaNueva).toBeNull();
    expect((await almacen.cargarDatos())!.semanas).toEqual([]);
  });
});
