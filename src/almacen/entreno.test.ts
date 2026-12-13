import { es } from '../textos/es';
import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { aplicarPR } from '../dominio/pr';
import type { Datos, Referencia, Sesion } from '../dominio/tipos';
import { arrancar } from './arranque';
import { crearAutoguardado } from './autoguardado';
import { abrirAlmacenDePrueba, idsPR } from './ayuda-pruebas';
import { borrarReferencia, guardarBorrador, guardarReferencia, terminarEntreno } from './entreno';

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
    origen: 'competicion', fecha: null, nota: 'Mejor marca de pista cubierta', creado_en: AHORA, actualizado_en: AHORA,
  };
  const SERIE_742 = 'ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893';

  it('una marca previa mejor que el 7,42 le quita el PR; al borrarla, lo recupera', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);

    const conMarca = await guardarReferencia(almacen, marcaAMano, AHORA);
    if (!conMarca.ok) throw new Error(conMarca.error);
    expect(idsPR((await almacen.cargarDatos())!)).not.toContain(SERIE_742);
    expect((await almacen.cargarDatos())!.referencias.map((r) => r.id)).toContain('ref_a_mano');

    const sinMarca = await borrarReferencia(almacen, 'ref_a_mano', AHORA);
    if (!sinMarca.ok) throw new Error(sinMarca.error);
    expect(idsPR((await almacen.cargarDatos())!)).toContain(SERIE_742);
  });

  it('una referencia no válida no se escribe', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const r = await guardarReferencia(almacen, { ...marcaAMano, clave: '60 metros' }, AHORA);
    expect(r.ok).toBe(false);
    expect((await almacen.cargarDatos())!.referencias.map((x) => x.id)).not.toContain('ref_a_mano');
  });
});
