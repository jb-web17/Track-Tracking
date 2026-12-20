// Lo que Saltos horizontales dice con palabras, sin interfaz.
import { es } from '../../textos/es';
import { formatearDecimal, formatearDiaMesAnio, formatearDiferenciaMarca, formatearMarca } from '../../dominio/formato';
import type { ComoSeSalta, ObjetivoDeSalto, ResumenSaltos } from '../../dominio/horizontales';
import type { SerieHoriz, TipoEjercicio } from '../../dominio/tipos';
import { textoApoyos } from '../ejercicios/logica';

const t = es.saltos;

/** «12 apoyos · clavos», «5 saltos · zapatillas» o, sin carrera, solo «clavos». */
export const textoComo = (tipo: TipoEjercicio, { apoyos, clavos }: ComoSeSalta): string =>
  t.partes([...textoApoyos(tipo, apoyos), clavos ? es.carrera.clavos : es.carrera.zapatillas]);

/** «-7 cm», «+7 cm» o «en el objetivo»; `null` si no hay objetivo o el intento no es válido. */
export function diferenciaConObjetivo({ estado, distancia_cm }: SerieHoriz, objetivo_cm: number | null): string | null {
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
  if (!anterior || (anterior.estado !== 'hecha' && anterior.estado !== 'nulo')) return { valor: t.nada, nota: null };
  const distinto = [
    ...(anterior.apoyos !== hoy.apoyos ? [t.apoyosCorto(anterior.apoyos)] : []),
    ...(anterior.clavos !== hoy.clavos ? [anterior.clavos ? es.carrera.clavos : es.carrera.zapatillas] : []),
  ];
  return {
    valor: anterior.distancia_cm === null ? t.nulo : formatearDecimal(anterior.distancia_cm / 100, 2),
    nota: distinto.length > 0 ? t.partes(distinto) : null,
  };
}

/** Al pie del ejercicio: «12 apoyos · clavos» y «mejor 6,38 m · media 6,36 m · 1 nulo». La media, desde dos válidos. */
export function textoResumenSaltos(r: ResumenSaltos, tipo: TipoEjercicio): { como: string; detalle: string } {
  return {
    como: textoComo(tipo, r),
    detalle: t.partes([
      ...(r.mejor_cm !== null ? [t.mejor(formatearMarca(r.mejor_cm))] : []),
      ...(r.media_cm !== null && r.validos > 1 ? [t.media(formatearMarca(r.media_cm))] : []),
      ...(r.nulos > 0 ? [t.nulos(r.nulos)] : []),
    ]),
  };
}

/** «Último: 6,40 m · 2 dic». */
export const textoUltimoObjetivo = (u: ObjetivoDeSalto, hoy: string): string => es.carrera.ultimo(formatearMarca(u.objetivo_cm), formatearDiaMesAnio(u.fecha, hoy));
