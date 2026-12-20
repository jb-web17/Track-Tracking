import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { completarPredefinidos } from '../dominio/catalogo';
import { cambiarNombre, crearEjercicio, elegirTipo, FORMULARIO_VACIO } from '../dominio/ejercicios';
import { anadirEjercicios, crearBorrador } from '../dominio/sesion';
import type { Ejercicio } from '../dominio/tipos';
import { es } from '../textos/es';
import { abrirAlmacenDePrueba } from './ayuda-pruebas';
import { borrarEjercicio, guardarEjercicioNuevo } from './ejercicios';

const AHORA = 1796300000000;
const nuevo = (nombre: string, id = 'usr:nuevo'): Ejercicio => crearEjercicio(elegirTipo(cambiarNombre(FORMULARIO_VACIO, nombre), 'gym'), id, AHORA)!;

describe('guardar un ejercicio creado por el usuario', () => {
  it('entra en el catálogo, no toca nada más y cuenta como cambio sin copiar', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA, false);
    const antes = (await almacen.cargarDatos())!;

    const r = await guardarEjercicioNuevo(almacen, nuevo('Comba'), AHORA);
    if (!r.ok) throw new Error(r.error);
    const despues = (await almacen.cargarDatos())!;
    expect(despues.ejercicios.find((e) => e.id === 'usr:nuevo')).toEqual(nuevo('Comba'));
    expect({ ...despues, ejercicios: despues.ejercicios.filter((e) => e.id !== 'usr:nuevo') }).toEqual(antes);
    expect((await almacen.leerMeta()).cambios_sin_copia_desde_ms).toBe(AHORA);
  });

  it('si otra pestaña acaba de crear uno con el mismo nombre, no lo guarda y lo dice', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    expect((await guardarEjercicioNuevo(almacen, nuevo('Comba', 'usr:uno'), AHORA)).ok).toBe(true);

    const r = await guardarEjercicioNuevo(almacen, nuevo('COMBA', 'usr:dos'), AHORA);
    expect(r).toMatchObject({ ok: false, error: es.guardar.ejercicioNoValido });
    expect((await almacen.cargarDatos())!.ejercicios.filter((e) => e.nombre.toLowerCase() === 'comba')).toHaveLength(1);
  });

  it('en un dispositivo sin datos no escribe nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    expect(await guardarEjercicioNuevo(almacen, nuevo('Comba'), AHORA)).toEqual({ ok: false, error: es.guardar.sinDatos });
  });
});

describe('borrar un ejercicio creado por error', () => {
  it('se va del todo y su nombre queda libre', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    const antes = await almacen.cargarDatos();
    await guardarEjercicioNuevo(almacen, nuevo('Comba'), AHORA);
    const r = await borrarEjercicio(almacen, 'usr:nuevo', [], AHORA);
    expect(r).toMatchObject({ ok: true });
    expect(await almacen.cargarDatos()).toEqual(antes);
    expect(r.ok && r.datos).toEqual(antes);
    expect((await guardarEjercicioNuevo(almacen, nuevo('Comba', 'usr:dos'), AHORA)).ok).toBe(true);
  });

  it('si otra pestaña lo acaba de poner en el entreno en curso, no', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    await guardarEjercicioNuevo(almacen, nuevo('Comba'), AHORA);
    const enCurso = anadirEjercicios(crearBorrador('ses_nueva', AHORA, '2026-12-08'), [nuevo('Comba')], datosDelEjemplo().ejercicios);
    await almacen.guardarBorradorSiSigueEnCurso(enCurso, AHORA);
    expect(await borrarEjercicio(almacen, 'usr:nuevo', [], AHORA)).toEqual({ ok: false, error: es.guardar.ejercicioUsado });
  });

  it('uno usado o predefinido, no: lo dice y no cambia nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    const ejemplo = datosDelEjemplo();
    await almacen.reemplazarDatos({ ...ejemplo, ejercicios: completarPredefinidos(ejemplo.ejercicios, AHORA) }, AHORA);
    const antes = await almacen.cargarDatos();
    for (const id of ['pre:sentadilla', 'pre:martillo']) expect(await borrarEjercicio(almacen, id, [], AHORA)).toEqual({ ok: false, error: es.guardar.ejercicioUsado });
    expect(await almacen.cargarDatos()).toEqual(antes);
  });
});
