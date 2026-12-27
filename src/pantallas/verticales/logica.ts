// Lo que Saltos verticales dice con palabras, sin interfaz.
import { es } from '../../textos/es';
import { formatearAgarre, formatearDiaMesAnio, formatearMarca } from '../../dominio/formato';
import type { Ajustes, SerieVert } from '../../dominio/tipos';
import type { CarreraVert, ComoSeSaltaVert, GrupoAltura, PartidaPropuesta, ResumenVert } from '../../dominio/verticales';

const t = es.verticales;

/** «9 apoyos · clavos»: lo que separa una marca de otra en el mismo ejercicio. */
export const textoCarreraVert = ({ apoyos, clavos }: CarreraVert): string => t.partes([es.sesion.detalle.apoyos(apoyos), clavos ? es.carrera.clavos : es.carrera.zapatillas]);

/** «4,40 m · 140 lb · agarre 14,5 puños». Vacío si no se apuntó ninguno de los dos. */
export const textoPertiga = ({ pertiga, agarre }: Pick<ComoSeSaltaVert, 'pertiga' | 'agarre'>, unidad: Ajustes['unidad_agarre']): string =>
  t.partes([...(pertiga ? [pertiga] : []), ...(agarre !== null ? [t.conAgarre(formatearAgarre(agarre, unidad))] : [])]);

/** «14 apoyos · clavos · 4,40 m · 140 lb · 14,5 puños». La pértiga y el agarre, si los hay. */
export const textoComoVert = ({ pertiga, agarre, ...carrera }: ComoSeSaltaVert, unidad: Ajustes['unidad_agarre']): string =>
  t.partes([textoCarreraVert(carrera), ...(pertiga ? [pertiga] : []), ...(agarre !== null ? [formatearAgarre(agarre, unidad)] : [])]);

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

/** «Carga 1: mejor 1,80 m en 11 intentos», y con qué apoyos y calzado si no son los de hoy. */
export const textoAnteriorVert = (r: ResumenVert, semana: string, hoy: CarreraVert): string =>
  t.partes([t.anterior(semana, textoMejor(r)), ...(r.apoyos === hoy.apoyos && r.clavos === hoy.clavos ? [] : [textoCarreraVert(r)])]);

/** Al pie del ejercicio: «9 apoyos · clavos» y «mejor 1,85 m en 14 intentos · 7 fallos». */
export const textoResumenVert = (r: ResumenVert): { como: string; detalle: string } => ({
  como: textoCarreraVert(r),
  detalle: t.partes([textoMejor(r), ...(r.fallos > 0 ? [t.fallos(r.fallos)] : [])]),
});

/** De dónde sale la altura con la que se propone empezar. */
export function textoPartida({ apoyos, altura_cm, fecha }: PartidaPropuesta, hoy: string): string {
  const con = es.sesion.detalle.apoyos(apoyos);
  return fecha === null ? t.hojaEmpezar.delCatalogo(con) : t.hojaEmpezar.ultima(con, formatearMarca(altura_cm), formatearDiaMesAnio(fecha, hoy));
}
