// Lo que Saltos verticales dice con palabras, sin interfaz.
import { es } from '../../textos/es';
import { formatearAgarre, formatearDiaMesAnio, formatearMarca } from '../../dominio/formato';
import type { Ajustes, SerieVert } from '../../dominio/tipos';
import type { ComoSeSaltaVert, GrupoAltura, PartidaPropuesta, ResumenVert } from '../../dominio/verticales';

const t = es.verticales;

export const textoCalzado = (clavos: boolean): string => (clavos ? es.carrera.clavos : es.carrera.zapatillas);

/** «14 apoyos · clavos · 4,40 m · 140 lb · 14,5 puños». La pértiga y el agarre, si los hay. */
export const textoComoVert = ({ apoyos, clavos, pertiga, agarre }: ComoSeSaltaVert, unidad: Ajustes['unidad_agarre']): string =>
  t.partes([es.sesion.detalle.apoyos(apoyos), textoCalzado(clavos), ...(pertiga ? [pertiga] : []), ...(agarre !== null ? [formatearAgarre(agarre, unidad)] : [])]);

/** Debajo de un intento: cómo se salta, si cumple el objetivo y el comentario. */
export function textoIntentoVert(serie: SerieVert, objetivo_cm: number | null, unidad: Ajustes['unidad_agarre']): string {
  const cumple = serie.estado === 'salvado' && objetivo_cm !== null && (serie.altura_cm ?? 0) >= objetivo_cm;
  return t.partes([
    ...(serie.estado === 'no_realizada' ? [t.noRealizado] : []),
    textoComoVert(serie, unidad),
    ...(cumple ? [t.objetivo] : []),
    ...(serie.nota ? [serie.nota] : []),
  ]);
}

/** «1,75 m XO · 1,80 m XXO», como se apunta en una competición. */
export const textoNotacion = (grupos: readonly GrupoAltura[]): string =>
  t.partes(grupos.map((g) => t.grupo(formatearMarca(g.altura_cm), g.resultados.map((r) => t.simbolos[r]).join(''))));

/** «mejor 1,80 m en 11 intentos» o, sin ninguna, «ninguna altura salvada en 2 intentos». */
const textoMejor = ({ mejor_cm, salvados, fallos }: ResumenVert): string =>
  t.enIntentos(mejor_cm === null ? t.ninguna : t.mejor(formatearMarca(mejor_cm)), salvados + fallos);

/** «Carga 1: mejor 1,80 m en 11 intentos», y con qué calzado si no es el de hoy. */
export const textoAnteriorVert = (r: ResumenVert, semana: string, clavosHoy: boolean): string =>
  t.partes([t.anterior(semana, textoMejor(r)), ...(r.clavos === clavosHoy ? [] : [textoCalzado(r.clavos)])]);

/** Al pie del ejercicio: «clavos» y «mejor 1,85 m en 14 intentos · 7 fallos». */
export const textoResumenVert = (r: ResumenVert): { como: string; detalle: string } => ({
  como: textoCalzado(r.clavos),
  detalle: t.partes([textoMejor(r), ...(r.fallos > 0 ? [t.fallos(r.fallos)] : [])]),
});

/** De dónde sale la altura con la que se propone empezar. */
export function textoPartida({ apoyos, altura_cm, fecha }: PartidaPropuesta, hoy: string): string {
  const con = es.sesion.detalle.apoyos(apoyos);
  return fecha === null ? t.hojaEmpezar.delCatalogo(con) : t.hojaEmpezar.ultima(con, formatearMarca(altura_cm), formatearDiaMesAnio(fecha, hoy));
}
