// El detalle de una marca de carrera, saltos o lanzamientos, día a día (8), sin
// interfaz: qué periodo se mira y un punto por cada día, con los tests aparte.
// Lo que suma cada semana o cada mes está en detalle.ts.
import { ritmo } from './carrera';
import { ciclosHasta } from './ciclos';
import { contar, marcaDeTests, medidaDe, periodoDeCiclo, periodoDeTemporada, seriesDe, ultimoMes, type Cuenta, type Dias, type Periodo, type SerieMirada, type Vista } from './detalle';
import { inicioDeTemporada, limitesDelMes, primeroDelMes, sumarDias } from './fechas';
import { leerClave } from './marcas';
import { semanaDeFecha } from './resumen';
import { marcaDeSerie, type Marca } from './series';
import type { Datos, Fecha, SemanaCarga, SerieCarrera, SerieVert, Sesion } from './tipos';

// ---------- Qué periodo se mira ----------

export type TipoDePeriodo = 'cargas' | 'temporada';

export interface PeriodoMirado {
  periodo: Periodo;
  /** El puesto de su ciclo en `ciclosHasta`. `null` si no es uno. */
  ciclo: number | null;
  /** Hay algo de esta marca en un periodo de antes: la flecha ‹ sale. */
  hayAntes: boolean;
  hayDespues: boolean;
}

/**
 * El ciclo o la temporada de hace `atras` veces: 0 es el de ahora. Sin ningún
 * ciclo, en su lugar van las últimas cuatro semanas. Hacia atrás se llega hasta
 * el primer periodo que tiene algo de esta marca.
 */
export function mirarPeriodo(datos: Datos, vista: Vista, hoy: Fecha, tipo: TipoDePeriodo, atras: number): PeriodoMirado {
  const primera = seriesDe(datos.sesiones, vista)[0]?.fecha ?? null;
  const desde = (fecha: Fecha) => primera !== null && primera < fecha;
  if (tipo === 'temporada') {
    const mesInicio = datos.ajustes.temporada_mes_inicio;
    const inicio = primeroDelMes(inicioDeTemporada(hoy, mesInicio), -12 * atras);
    return { periodo: periodoDeTemporada(inicio, mesInicio), ciclo: null, hayAntes: desde(inicio), hayDespues: atras > 0 };
  }
  const ciclos = ciclosHasta(hoy, datos);
  if (ciclos.length === 0) return { periodo: ultimoMes(datos.semanas, hoy), ciclo: null, hayAntes: false, hayDespues: false };
  const i = Math.max(0, ciclos.length - 1 - atras);
  const anterior = ciclos[i - 1] ?? null;
  return {
    periodo: periodoDeCiclo(ciclos[i]!, anterior),
    ciclo: i,
    hayAntes: anterior !== null && desde(sumarDias(anterior.semanas.at(-1)!.fecha_inicio, 7)),
    hayDespues: i < ciclos.length - 1,
  };
}

// ---------- Un punto por día ----------

export interface SerieDeDia {
  id: string;
  /** Centésimas o cm. `null`: un nulo, un fallo o una carrera sin su tiempo. */
  valor: number | null;
  /** Solo en carrera. */
  distancia_m: number | null;
  /** En la medida del gráfico: el ritmo desde 1000 m y en Rodajes. */
  enGrafico: number | null;
}

export interface DiaDeMarca {
  /** El mismo mientras exista el día: con él se recuerda cuál se había tocado. */
  id: string;
  fecha: Fecha;
  /** Los entrenos de los que sale: casi siempre, uno. */
  sesiones: string[];
  /** El tipo de su semana de carga. */
  semana: string | null;
  /** Lo que enseña el punto: la media, el ritmo o la mejor altura; en un test, su marca. */
  valor: number;
  /** Solo en un test: la mejor del día (en Rodajes, la del más largo). */
  test: Marca | null;
  cuenta: Cuenta;
  /** Todas las de ese día, en orden. En un test, también las otras de su misma clave. */
  series: SerieDeDia[];
  /** Solo en saltos verticales: cada altura con cada pértiga y agarre, en el orden en que se probó, y si se salvó cada vez. */
  alturas: { altura_cm: number; pertiga: string | null; agarre: number | null; salvados: boolean[] }[];
}

export interface DiaADia extends Dias {
  /** Por fecha. El mismo día puede haber un entreno normal y un test: son dos puntos. */
  dias: DiaDeMarca[];
  /** Nunca se ha hecho fuera de un test: los tests se unen con una línea. */
  soloTests: boolean;
}

/** El valor de un punto. Sin marca (solo nulos, solo fallos o ningún tiempo), `null`: ese día no sale. */
function valorDelDia(vista: Vista, cuenta: Cuenta, test: Marca | null): number | null {
  const medida = medidaDe(vista);
  if (test) return medida === 'ritmo' ? ritmo(test.valor, leerClave('carrera', test.clave).distancia_m!) : test.valor;
  return medida === 'ritmo' ? (cuenta.carrera?.ritmo_s ?? null) : cuenta[medida];
}

function serieDeDia(s: SerieMirada, vista: Vista): SerieDeDia {
  const valor = marcaDeSerie(s)?.valor ?? null;
  const distancia_m = s.seccion === 'carrera' ? (s.serie as SerieCarrera).distancia_m : null;
  const enGrafico = valor !== null && medidaDe(vista) === 'ritmo' ? ritmo(valor, distancia_m!) : valor;
  return { id: s.serie.id, valor, distancia_m, enGrafico };
}

function alturasDe(series: readonly SerieVert[]): DiaDeMarca['alturas'] {
  const alturas: DiaDeMarca['alturas'] = [];
  for (const { altura_cm, pertiga, agarre, estado } of series) {
    if (altura_cm === null) continue;
    const fila = alturas.find((a) => a.altura_cm === altura_cm && a.pertiga === pertiga && a.agarre === agarre);
    if (fila) fila.salvados.push(estado === 'salvado');
    else alturas.push({ altura_cm, pertiga, agarre, salvados: [estado === 'salvado'] });
  }
  return alturas;
}

export function diaADia({ sesiones, semanas }: { sesiones: readonly Sesion[]; semanas: readonly SemanaCarga[] }, vista: Vista, periodo: Periodo): DiaADia {
  const todas = seriesDe(sesiones, vista);
  const grupos = new Map<string, SerieMirada[]>();
  for (const s of todas) {
    if (!periodo.tramos.some((t) => t.desde <= s.fecha && s.fecha <= t.hasta)) continue;
    const id = s.conTest ? `${s.fecha}#test` : s.fecha;
    grupos.set(id, [...(grupos.get(id) ?? []), s]);
  }
  const dias = [...grupos].flatMap(([id, series]): DiaDeMarca[] => {
    const { fecha, conTest } = series[0]!;
    const cuenta = contar(series, vista);
    const test = conTest ? marcaDeTests(series, vista) : null;
    const valor = valorDelDia(vista, cuenta, test);
    if (valor === null) return [];
    return [
      {
        id,
        fecha,
        sesiones: [...new Set(series.map((s) => s.sesion_id))],
        semana: semanaDeFecha(semanas, fecha)?.tipo ?? null,
        valor,
        test,
        cuenta,
        series: series.map((s) => serieDeDia(s, vista)),
        alturas: vista !== 'rodajes' && vista.seccion === 'vert' ? alturasDe(series.map((s) => s.serie as SerieVert)) : [],
      },
    ];
  });
  return { dias, soloTests: todas.length > 0 && todas.every((s) => s.conTest), ...extremos(periodo, dias) };
}

/** Lo que abarca el gráfico: el ciclo entero o, en Temporada, del primer mes con algo al último. */
function extremos({ tipo, tramos }: Periodo, dias: readonly DiaDeMarca[]): Dias {
  const [primero, ultimo] = [dias[0], dias.at(-1)];
  if (tipo !== 'temporada' || !primero || !ultimo) return { desde: tramos[0]!.desde, hasta: tramos.at(-1)!.hasta };
  return { desde: primeroDelMes(primero.fecha), hasta: limitesDelMes(ultimo.fecha).ultimo };
}
