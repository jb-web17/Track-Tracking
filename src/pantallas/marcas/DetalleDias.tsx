// El detalle de carrera, saltos y lanzamientos (contrato, 8): la mejor marca, el
// gráfico día a día con el día elegido debajo y la tabla de cada semana o cada
// mes. El cálculo está en dominio/diaADia.ts y detalle.ts, y lo que dice, en dias.ts.
import { useMemo } from 'preact/hooks';
import { es } from '../../textos/es';
import { ciclosHasta, nombreDeCiclo } from '../../dominio/ciclos';
import { detalleDe, medidaDe, rodajeMasLargo, type DetalleDeMarca, type Vista } from '../../dominio/detalle';
import { diaADia, mirarPeriodo, type DiaADia, type DiaDeMarca, type TipoDePeriodo } from '../../dominio/diaADia';
import { temporadaDe } from '../../dominio/fechas';
import {
  formatearAgarre,
  formatearDiaMes,
  formatearDistancia,
  formatearHora,
  formatearMarca,
  formatearMesCorto,
  formatearPorcentaje,
  formatearTiempoLargo,
} from '../../dominio/formato';
import type { TarjetaMarcas } from '../../dominio/marcas';
import type { Datos, Fecha, SeccionId, Sesion } from '../../dominio/tipos';
import { dibujarDias } from '../graficos/dias';
import { GraficoDias } from '../graficos/GraficoDias';
import { escribirDia, escribirFilas, escribirMasLargo, escribirMejor, escribirPeriodo, textoMedida, type FilaEscrita } from './dias';

const t = es.marcas.dias;

/** Lo elegido en el detalle de una marca. No se guarda: dura mientras no se vuelve a la lista. */
export interface EstadoDetalle {
  /** `null`: la usada más recientemente. */
  clave: string | null;
  tipo: TipoDePeriodo;
  /** Cuántos ciclos o temporadas hacia atrás. Cada uno, el suyo. */
  atras: Record<TipoDePeriodo, number>;
  /** `null`, o uno que ya no está: el último. */
  dia: string | null;
  /** «Marcas guardadas», desplegado. */
  guardadas: boolean;
}

export const DETALLE_AL_ABRIR: EstadoDetalle = { clave: null, tipo: 'cargas', atras: { cargas: 0, temporada: 0 }, dia: null, guardadas: false };

interface Props {
  seccion: SeccionId;
  /** `null` en Rodajes, que no son una clave. */
  tarjeta: TarjetaMarcas | null;
  datos: Datos;
  hoy: Fecha;
  estado: EstadoDetalle;
  alCambiar: (cambio: Partial<EstadoDetalle>) => void;
  alVer: (sesion: Sesion) => void;
}

export function DetalleDias({ seccion, tarjeta, datos, hoy, estado, alCambiar, alVer }: Props) {
  const clave = tarjeta?.clave ?? null;
  const { tipo, atras } = estado;
  const mesInicio = datos.ajustes.temporada_mes_inicio;
  const ciclos = useMemo(() => ciclosHasta(hoy, datos), [hoy, datos]);
  const x = useMemo(() => {
    const vista: Vista = clave === null ? 'rodajes' : { seccion: seccion as Exclude<SeccionId, 'gym'>, clave };
    const mirado = mirarPeriodo(datos, vista, hoy, tipo, atras[tipo]);
    return { vista, mirado, detalle: detalleDe(datos.sesiones, vista, mirado.periodo), graficoDe: diaADia(datos, vista, mirado.periodo) };
  }, [datos, seccion, clave, hoy, tipo, atras]);
  const { vista, mirado, detalle, graficoDe } = x;
  const masLargo = useMemo(() => (clave === null ? rodajeMasLargo(datos.sesiones) : null), [datos, clave]);
  const mejor = tarjeta ? escribirMejor(tarjeta, hoy) : masLargo && escribirMasLargo(masLargo, hoy);

  const mover = (pasos: number) => alCambiar({ atras: { ...atras, [tipo]: atras[tipo] + pasos } });
  // El nombre del que toca en cada pestaña, y el de al lado, para las flechas.
  const nombreDeCargas = (n: number) => (ciclos.length === 0 ? t.ultimoMes : nombreDeCiclo(ciclos, Math.max(0, ciclos.length - 1 - n), hoy));
  const nombreDeTemporada = (n: number) => (n === 0 ? t.temporada : temporadaDe(mirarPeriodo(datos, vista, hoy, 'temporada', n).periodo.tramos[0]!.desde, mesInicio));
  const nombres: Record<TipoDePeriodo, (n: number) => string> = { cargas: nombreDeCargas, temporada: nombreDeTemporada };

  const filas = escribirFilas(detalle.filas, vista, mirado.periodo);
  const { titulo, vacio } = escribirPeriodo(mirado, detalle.filas, { ciclos, hoy, mesInicio });
  return (
    <>
      {mejor && (
        <div class="detalle-mejor">
          <div>
            <h2>{mejor.titulo}</h2>
            <span>{mejor.detalle}</span>
          </div>
          <strong>{mejor.valor}</strong>
        </div>
      )}

      <div class="detalle-periodos" role="group" aria-label={t.periodo}>
        {(['cargas', 'temporada'] as const).map((p) => (
          <button key={p} aria-pressed={p === tipo} onClick={() => alCambiar({ tipo: p })}>
            {nombres[p](atras[p])}
          </button>
        ))}
      </div>

      {medidaDe(vista) === 'ritmo' && detalle.filas.length > 0 && <Totales detalle={detalle} vista={vista} />}
      {graficoDe.dias.length > 0 && <TarjetaDias graficoDe={graficoDe} vista={vista} porMeses={tipo === 'temporada'} datos={datos} hoy={hoy} dia={estado.dia} alElegir={(dia) => alCambiar({ dia })} alVer={alVer} />}

      <div class="detalle-seccion">
        <div class="detalle-periodo">
          {mirado.hayAntes && (
            <button aria-label={t.periodoAnterior(nombres[tipo](atras[tipo] + 1))} onClick={() => mover(1)}>
              ‹
            </button>
          )}
          <h2>{filas.length > 0 ? titulo : vacio}</h2>
          {mirado.hayDespues && (
            <button aria-label={t.periodoSiguiente(nombres[tipo](atras[tipo] - 1))} onClick={() => mover(-1)}>
              ›
            </button>
          )}
        </div>
        {filas.length > 0 && (
          <div class="marcas-tarjeta">
            {filas.map((f, i) => (
              <Fila key={detalle.filas[i]!.tramo.desde} {...f} />
            ))}
          </div>
        )}
      </div>

      {detalle.vertical && <Vertical vertical={detalle.vertical} unidad={datos.ajustes.unidad_agarre} />}
    </>
  );
}

function Fila({ nombre, detalle, valor, deTest, diferencia, juicio }: FilaEscrita) {
  return (
    <div class="detalle-fila">
      <span>
        <strong>{nombre}</strong>
        <span>{detalle}</span>
      </span>
      <span>
        <span class={deTest ? 'fila-de-test' : 'fila-valor'}>{valor}</span>
        {diferencia && <span class={`resumen-diferencia ${juicio ?? ''}`}>{diferencia}</span>}
      </span>
    </div>
  );
}

/** En carrera desde 1000 m y en Rodajes: lo que suma todo el periodo, sin los tests. */
function Totales({ detalle: { total }, vista }: { detalle: DetalleDeMarca; vista: Vista }) {
  const { distancia_m, tiempo_cs, ritmo_s } = total.carrera!;
  if (distancia_m === 0) return null;
  const cifras = [
    ...(ritmo_s === null ? [] : [[t.ritmo, textoMedida(vista, ritmo_s)]]),
    [t.distancia, formatearDistancia(distancia_m)],
    ...(tiempo_cs === null ? [] : [[t.tiempo, formatearTiempoLargo(tiempo_cs)]]),
  ];
  return (
    <dl class="ver-cifras">
      {cifras.map(([nombre, valor]) => (
        <div key={nombre}>
          <dt>{nombre}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- El gráfico y el día elegido ----------

interface PropsDias {
  graficoDe: DiaADia;
  vista: Vista;
  porMeses: boolean;
  datos: Datos;
  hoy: Fecha;
  dia: string | null;
  alElegir: (id: string) => void;
  alVer: (sesion: Sesion) => void;
}

function TarjetaDias({ graficoDe, vista, porMeses, datos, hoy, dia, alElegir, alVer }: PropsDias) {
  const { dias, soloTests } = graficoDe;
  const elegido = dias.find((d) => d.id === dia) ?? dias.at(-1)!;
  const i = dias.indexOf(elegido);
  const medida = medidaDe(vista);
  const deCarrera = vista === 'rodajes' || vista.seccion === 'carrera';
  const dibujo = dibujarDias({
    ...graficoDe,
    elegido: elegido.id,
    mejorEs: deCarrera ? 'menor' : 'mayor',
    conSeries: medida !== 'mejor',
    // Un rodaje de 5 km y otro de 12 no se comparan por ritmo.
    conMejores: medida !== 'mejor' && vista !== 'rodajes',
    porMeses,
    escribir: (d) => textoMedida(vista, d.valor),
    escribirDia: formatearDiaMes,
    escribirMes: formatearMesCorto,
  });
  const unidad = datos.ajustes.unidad_agarre;
  const escrito = escribirDia(elegido, vista, hoy, unidad);
  const enFrase = (d: DiaDeMarca) => {
    const e = escribirDia(d, vista, hoy, unidad);
    return `${e.fecha}: ${e.detalle}`;
  };
  const cadaUna = deCarrera ? t.leyenda.serie : vista.seccion === 'lanz' ? t.leyenda.lanzamiento : t.leyenda.salto;
  const sesiones = elegido.sesiones.flatMap((id) => datos.sesiones.find((s) => s.id === id) ?? []);
  return (
    <section class="detalle-dias">
      <GraficoDias dibujo={dibujo} elegido={elegido.id} descripcion={t.graficoAria(dias.map(enFrase))} alElegir={alElegir} />
      <div class="dias-leyenda" aria-hidden="true">
        {dibujo.medias.length > 0 && <span class="de-media">{t.leyenda[medida]}</span>}
        {dibujo.mejores.length > 0 && <span class="de-mejor">{t.leyenda.mejor}</span>}
        {dibujo.series.length > 0 && <span class="de-serie">{cadaUna}</span>}
        {(dibujo.tests.length > 0 || soloTests) && <span class="de-test">{t.leyenda.test}</span>}
      </div>
      <div class="dia-mirado">
        <button aria-label={t.diaAnterior} disabled={i === 0} onClick={() => alElegir(dias[i - 1]!.id)}>
          ‹
        </button>
        <div aria-live="polite">
          <strong>{escrito.fecha}</strong>
          <span>{escrito.detalle}</span>
        </div>
        <button aria-label={t.diaSiguiente} disabled={i === dias.length - 1} onClick={() => alElegir(dias[i + 1]!.id)}>
          ›
        </button>
      </div>
      {escrito.series && <p class="dia-series">{escrito.series}</p>}
      {escrito.porPertiga.map(({ con, saltos }) => (
        <p key={con} class="dia-series">
          {con && <span>{con}</span>}
          {saltos}
        </p>
      ))}
      {sesiones.map((s) => (
        <button key={s.id} class="boton boton-borde dia-ver" onClick={() => alVer(s)}>
          {sesiones.length === 1 ? t.ver : t.verVarios(formatearHora(s.inicio_ms))}
        </button>
      ))}
    </section>
  );
}

// ---------- Saltos verticales ----------

function Vertical({ vertical: { porAltura, porPertiga }, unidad }: { vertical: NonNullable<DetalleDeMarca['vertical']>; unidad: Datos['ajustes']['unidad_agarre'] }) {
  return (
    <>
      {porAltura.length > 0 && (
        <div class="detalle-seccion">
          <h2>{t.porAltura}</h2>
          <div class="marcas-tarjeta por-altura">
            {porAltura.map(({ altura_cm, salvados, intentos }) => (
              <div key={altura_cm}>
                <strong>{formatearMarca(altura_cm)}</strong>
                <span class="barra-altura" aria-hidden="true">
                  <span style={{ width: `${(100 * salvados) / intentos}%` }} />
                </span>
                <span>
                  <strong>{formatearPorcentaje(salvados / intentos)}</strong> {es.verEntreno.salvadosDe(salvados, intentos)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {porPertiga.length > 0 && (
        <div class="detalle-seccion">
          <h2>{t.porPertiga}</h2>
          <div class="marcas-tarjeta">
            {porPertiga.map(({ pertiga, altura_cm, agarre }) => (
              <Fila key={pertiga} nombre={pertiga} detalle={agarre === null ? '' : t.agarre(formatearAgarre(agarre, unidad))} valor={formatearMarca(altura_cm)} deTest={false} diferencia="" juicio={null} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
