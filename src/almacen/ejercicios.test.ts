import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { cambiarNombre, crearEjercicio, elegirTipo, FORMULARIO_VACIO } from '../dominio/ejercicios';
import type { Ejercicio } from '../dominio/tipos';
import { es } from '../textos/es';
import { abrirAlmacenDePrueba } from './ayuda-pruebas';
import { guardarEjercicioNuevo } from './ejercicios';

const AHORA = 1796300000000;
const nuevo = (nombre: string, id = 'usr:nuevo'): Ejercicio => crearEjercicio(elegirTipo(cambiarNombre(FORMULARIO_VACIO, nombre), 'gym'), id, AHORA)!;

describe('guardar un ejercicio creado por el usuario', () => {
  it('entra en el catálogo, no toca nada más y cuenta como cambio sin copiar', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA, false);
    const antes = (await almacen.cargarDatos())!;

    const r = await guardarEjercicioNuevo(almacen, nuevo('Zancadas'), AHORA);
    if (!r.ok) throw new Error(r.error);
    const despues = (await almacen.cargarDatos())!;
    expect(despues.ejercicios.find((e) => e.id === 'usr:nuevo')).toEqual(nuevo('Zancadas'));
    expect({ ...despues, ejercicios: despues.ejercicios.filter((e) => e.id !== 'usr:nuevo') }).toEqual(antes);
    expect((await almacen.leerMeta()).cambios_sin_copia_desde_ms).toBe(AHORA);
  });

  it('si otra pestaña acaba de crear uno con el mismo nombre, no lo guarda y lo dice', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), AHORA);
    expect((await guardarEjercicioNuevo(almacen, nuevo('Zancadas', 'usr:uno'), AHORA)).ok).toBe(true);

    const r = await guardarEjercicioNuevo(almacen, nuevo('ZANCADAS', 'usr:dos'), AHORA);
    expect(r).toMatchObject({ ok: false, error: es.guardar.ejercicioNoValido });
    expect((await almacen.cargarDatos())!.ejercicios.filter((e) => e.nombre.toLowerCase() === 'zancadas')).toHaveLength(1);
  });

  it('en un dispositivo sin datos no escribe nada', async () => {
    const almacen = await abrirAlmacenDePrueba();
    expect(await guardarEjercicioNuevo(almacen, nuevo('Zancadas'), AHORA)).toEqual({ ok: false, error: es.guardar.sinDatos });
  });
});
