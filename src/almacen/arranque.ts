// Al abrir la app: crear los datos iniciales, migrar si hace falta (con copia
// automática antes, sección 13) y ofrecer continuar el entreno (sección 10).
import { datosIniciales } from '../dominio/ajustes';
import { completarPredefinidos } from '../dominio/catalogo';
import { crearCopia } from '../dominio/copia';
import { migrarCopia, MIGRACIONES, type Migracion } from '../dominio/migraciones';
import { VERSION_ESQUEMA, type Datos, type Instante, type Sesion } from '../dominio/tipos';
import { validarCopia } from '../dominio/validacion';
import type { Almacen } from './bd';

export type ResultadoArranque =
  | {
      ok: true;
      datos: Datos;
      /** El entreno en curso, para ofrecer «continuar el entreno». */
      borrador: Sesion | null;
      /** Si los datos se acaban de migrar, desde qué versión. */
      migradaDesde: number | null;
      /** `true` la primera vez que se abre la app en este dispositivo. */
      nueva: boolean;
    }
  | { ok: false; error: string };

export interface OpcionesArranque {
  version?: number;
  migraciones?: Readonly<Record<number, Migracion>>;
}

export async function arrancar(almacen: Almacen, ahora: Instante, opciones: OpcionesArranque = {}): Promise<ResultadoArranque> {
  const version = opciones.version ?? VERSION_ESQUEMA;
  let datos = await almacen.cargarDatos();

  if (!datos) {
    const iniciales = datosIniciales(ahora);
    await almacen.reemplazarDatos(iniciales, ahora, false);
    return { ok: true, datos: iniciales, borrador: null, migradaDesde: null, nueva: true };
  }

  const v = datos.ajustes.version_esquema;
  let migradaDesde: number | null = null;
  if (v > version) {
    return { ok: false, error: `Los datos de este dispositivo son de una versión más nueva de la app (esquema ${v}). Actualiza la app.` };
  }
  if (v < version) {
    // Antes de migrar, una copia automática de lo que había (sección 13).
    const copia = crearCopia(datos, ahora);
    await almacen.guardarCopiaAutomatica({
      id: crypto.randomUUID(),
      creado_en: ahora,
      motivo: `antes de migrar del esquema ${v} al ${version}`,
      texto: JSON.stringify(copia),
    });
    const migrada = migrarCopia(copia as unknown as Record<string, unknown>, version, opciones.migraciones ?? MIGRACIONES);
    if (!migrada.ok) return { ok: false, error: migrada.error };
    const errores = validarCopia(migrada.copia);
    if (errores.length > 0) {
      return { ok: false, error: `La migración dejó datos no válidos: ${errores[0]!.ruta}: ${errores[0]!.mensaje}` };
    }
    const { formato: _f, version_esquema: _v, exportado_en: _e, ...resto } = migrada.copia;
    datos = resto as unknown as Datos;
    await almacen.reemplazarDatos(datos, ahora, false);
    migradaDesde = v;
  }

  // Si falta algún predefinido (por ejemplo, tras importar una copia antigua), se vuelve a crear.
  const completos = completarPredefinidos(datos.ejercicios, ahora);
  if (completos.length > datos.ejercicios.length) {
    await almacen.guardar('ejercicios', completos.slice(datos.ejercicios.length), ahora, false);
    datos = { ...datos, ejercicios: completos };
  }

  const borrador = datos.sesiones.find((s) => s.estado === 'borrador') ?? null;
  return { ok: true, datos, borrador, migradaDesde, nueva: false };
}
