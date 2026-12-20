// Lo que Lanzamientos dice con palabras, sin interfaz. Lo que es igual que en
// Saltos horizontales (la diferencia con el objetivo, el resumen) sale de allí.
import { es, IDIOMA } from '../../textos/es';
import { formatearMarca, formatearPesoArtefacto } from '../../dominio/formato';
import { objetivoDeLanz, type ComoSeLanza, type ResumenLanz } from '../../dominio/lanzamientos';
import type { EjercicioLanz, Gesto, SerieLanz } from '../../dominio/tipos';
import { diferenciaConObjetivo, textoAnterior, textoDistancias } from '../saltos/logica';

const { partes } = es.saltos;

export const textoPeso = (peso_g: number | null): string => (peso_g === null ? es.saltos.nada : formatearPesoArtefacto(peso_g));
export const textoGesto = (gesto: Gesto): string => es.gestos[gesto].toLocaleLowerCase(IDIOMA);

/** «6 kg · completo». */
export const textoComoLanz = ({ peso_g, gesto }: ComoSeLanza): string => partes([textoPeso(peso_g), textoGesto(gesto)]);

/** «Objetivo 15,00 m con 6 kg». */
export const textoObjetivoLanz = ({ objetivo_cm, objetivo_peso_g }: EjercicioLanz): string =>
  objetivo_cm === null ? es.carrera.ponerObjetivo : es.lanzamientos.objetivo(formatearMarca(objetivo_cm), textoPeso(objetivo_peso_g));

/** Debajo de un lanzamiento: «6 kg · completo · -7 cm · Solté tarde». La diferencia, solo si el objetivo es de su peso. */
export function textoLanzamiento(serie: SerieLanz, ejercicio: EjercicioLanz): string {
  const diferencia = diferenciaConObjetivo(serie, objetivoDeLanz(ejercicio, serie));
  return partes([textoComoLanz(serie), ...(diferencia ? [diferencia] : []), ...(serie.nota ? [serie.nota] : [])]);
}

/** Lo que se hizo la semana anterior en el mismo intento. `nota`, si fue con otro peso u otro gesto: no son comparables (9). */
export const textoAnteriorLanz = (anterior: SerieLanz | undefined, hoy: ComoSeLanza): { valor: string; nota: string | null } =>
  textoAnterior(anterior, (a) => [...(a.peso_g !== hoy.peso_g ? [textoPeso(a.peso_g)] : []), ...(a.gesto !== hoy.gesto ? [textoGesto(a.gesto)] : [])]);

/** Al pie del ejercicio: «6 kg · completo» y «mejor 14,81 m · media 14,46 m · 1 nulo». */
export const textoResumenLanz = (r: ResumenLanz): { como: string; detalle: string } => ({ como: textoComoLanz(r), detalle: textoDistancias(r) });
