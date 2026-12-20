// Lo que Saltos horizontales dice con palabras, sin interfaz.
import { es } from '../../textos/es';
import { formatearDecimal, formatearDiferenciaMarca, formatearMarca } from '../../dominio/formato';
import type { ResumenDistancias } from '../../dominio/distancias';
import type { ComoSeSalta, ResumenSaltos } from '../../dominio/horizontales';
import type { SerieHoriz, SerieLanz, TipoEjercicio } from '../../dominio/tipos';
import { textoApoyos } from '../ejercicios/logica';

const t = es.saltos;

/** «12 apoyos · clavos», «5 saltos · zapatillas» o, sin carrera, solo «clavos». */
export const textoComo = (tipo: TipoEjercicio, { apoyos, clavos }: ComoSeSalta): string =>
  t.partes([...textoApoyos(tipo, apoyos), clavos ? es.carrera.clavos : es.carrera.zapatillas]);

/** «-7 cm», «+7 cm» o «en el objetivo»; `null` si no hay objetivo o el intento no es válido. */
export function diferenciaConObjetivo({ estado, distancia_cm }: SerieHoriz | SerieLanz, objetivo_cm: number | null): string | null {
  if (estado !== 'hecha' || distancia_cm === null || objetivo_cm === null) return null;
  return distancia_cm === objetivo_cm ? t.enElObjetivo : formatearDiferenciaMarca(distancia_cm - objetivo_cm);
}

/** Debajo de un intento: «12 apoyos · clavos · -7 cm · Pisé la tabla». */
export function textoIntento(serie: SerieHoriz, tipo: TipoEjercicio, objetivo_cm: number | null): string {
  const diferencia = diferenciaConObjetivo(serie, objetivo_cm);
  return t.partes([textoComo(tipo, serie), ...(diferencia ? [diferencia] : []), ...(serie.nota ? [serie.nota] : [])]);
}

/**
 * Lo que se hizo la semana anterior en el mismo intento: «6,25», «nulo» o «–».
 * `nota` dice qué cambia si fue con otros apoyos u otro calzado: no son comparables (9).
 */
export function textoAnteriorSalto(anterior: SerieHoriz | undefined, hoy: ComoSeSalta): { valor: string; nota: string | null } {
  return textoAnterior(anterior, (a) => [
    ...(a.apoyos !== hoy.apoyos ? [t.apoyosCorto(a.apoyos)] : []),
    ...(a.clavos !== hoy.clavos ? [a.clavos ? es.carrera.clavos : es.carrera.zapatillas] : []),
  ]);
}

/** Lo mismo, con lo que cada sección mira para saber si son comparables. */
export function textoAnterior<S extends SerieHoriz | SerieLanz>(anterior: S | undefined, distinto: (a: S) => string[]): { valor: string; nota: string | null } {
  if (!anterior || (anterior.estado !== 'hecha' && anterior.estado !== 'nulo')) return { valor: t.nada, nota: null };
  const partes = distinto(anterior);
  return {
    valor: anterior.distancia_cm === null ? t.nulo : formatearDecimal(anterior.distancia_cm / 100, 2),
    nota: partes.length > 0 ? t.partes(partes) : null,
  };
}

/** «mejor 6,38 m · media 6,36 m · 1 nulo». La media, desde dos válidos. */
export const textoDistancias = ({ mejor_cm, media_cm, validos, nulos }: Omit<ResumenDistancias<unknown>, 'clave' | 'primero'>): string =>
  t.partes([
    ...(mejor_cm !== null ? [t.mejor(formatearMarca(mejor_cm))] : []),
    ...(media_cm !== null && validos > 1 ? [t.media(formatearMarca(media_cm))] : []),
    ...(nulos > 0 ? [t.nulos(nulos)] : []),
  ]);

/** Al pie del ejercicio: «12 apoyos · clavos» y sus distancias. */
export const textoResumenSaltos = (r: ResumenSaltos, tipo: TipoEjercicio): { como: string; detalle: string } => ({ como: textoComo(tipo, r), detalle: textoDistancias(r) });
