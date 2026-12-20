// Resumen semanal (boceto/Resumen.dc.html; contrato, 9): cada semana de carga,
// comparada con la anterior que tenga entrenos. El cálculo está en
// dominio/resumen.ts y lo que dice, en logica.ts. Cada sección es un desplegable,
// plegado al abrir: así se ve la semana de un vistazo. Las filas no llevan flecha: su
// detalle llega en la v1.1 (decisión 13). Los entrenos sí se abren, como en Inicio.
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import { lunesDe, sumarDias } from '../../dominio/fechas';
import { cifraParaCampo, formatearFechaCorta, formatearMinutos, formatearRangoDias, mayusculaInicial } from '../../dominio/formato';
import { resumenSemanal, semanasConEntrenos, sesionesDeSemana, type ResumenSeccion, type ResumenSemanal } from '../../dominio/resumen';
import { cicloDeFecha } from '../../dominio/semanas';
import type { Datos, Ejercicio, Fecha, SeccionId, Sesion } from '../../dominio/tipos';
import { COLOR_SECCION } from '../comunes';
import { cifrasDeCabecera, escribirFila, prsDeLaSemana, textoContexto, type FilaEscrita } from './logica';

const t = es.resumen;

interface Props {
  datos: Datos;
  hoy: Fecha;
  // Los tres viven en App: al abrir un entreno y volver, el Resumen sigue donde estaba.
  /** El lunes de la semana elegida; `null`, la última con entrenos. */
  semana: Fecha | null;
  alElegirSemana: (lunes: Fecha) => void;
  /** Cuánto se ha bajado, en píxeles. */
  posicion: { current: number };
  /** Las secciones desplegadas. */
  abiertas: readonly SeccionId[];
  alDesplegar: (seccion: SeccionId) => void;
  alAbrirEntreno: (sesion: Sesion) => void;
  /** A Inicio, con esa semana a la vista en el calendario, para darle un tipo. */
  alDefinirSemana: (lunes: Fecha) => void;
}

const rango = (lunes: Fecha) => formatearRangoDias(lunes, sumarDias(lunes, 6));

export function Resumen({ datos, hoy, semana, alElegirSemana, posicion, abiertas, alDesplegar, alAbrirEntreno, alDefinirSemana }: Props) {
  const semanas = useMemo(() => semanasConEntrenos(datos.sesiones), [datos.sesiones]);
  const lunes = semana && semanas.includes(semana) ? semana : semanas.at(-1);
  const r = useMemo(() => (lunes ? resumenSemanal(datos, lunes) : null), [datos, lunes]);

  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = posicion.current;
  }, []);

  if (!lunes) {
    return (
      <div class="pantalla">
        <Cabecera />
        <div class="centro">
          <span class="vacia-titulo">{t.vacio}</span>
          <span class="vacia-texto">{t.vacioSub}</span>
        </div>
      </div>
    );
  }

  const i = semanas.indexOf(lunes);
  const irA = (otra: Fecha) => {
    alElegirSemana(otra);
    if (lista.current) lista.current.scrollTop = 0;
  };
  const enCurso = lunes === lunesDe(hoy);
  const ciclo = (r?.semana.ciclo_id && datos.ciclos.find((c) => c.id === r.semana.ciclo_id)) || cicloDeFecha(datos.ciclos, lunes);

  return (
    <div class="pantalla">
      <Cabecera />
      <div class="resumen-semana">
        <button class="resumen-flecha" aria-label={t.semanaAnterior} disabled={i === 0} onClick={() => irA(semanas[i - 1]!)}>
          ‹
        </button>
        <div class="resumen-semana-textos" aria-live="polite">
          <span class="resumen-semana-tipo">{r?.semana.tipo ?? t.sinDefinir}</span>
          <span class="resumen-semana-fechas">{t.partes([rango(lunes), ...(ciclo ? [ciclo.nombre] : [])])}</span>
        </div>
        <button class="resumen-flecha" aria-label={t.semanaSiguiente} disabled={i === semanas.length - 1} onClick={() => irA(semanas[i + 1]!)}>
          ›
        </button>
      </div>

      <div class="desplazable resumen-lista" ref={lista} onScroll={(e) => (posicion.current = (e.currentTarget as HTMLElement).scrollTop)}>
        <div class="resumen-estado">
          <span class={`resumen-pastilla ${enCurso ? 'peor' : 'mejor'}`}>{enCurso ? t.enCurso : t.completa}</span>
          {r && <span>{r.anterior ? t.frente(r.semana.tipo, r.anterior.tipo, rango(r.anterior.fecha_inicio)) : t.primera}</span>}
        </div>

        {r ? (
          <Comparacion r={r} ejercicios={datos.ejercicios} abiertas={abiertas} alDesplegar={alDesplegar} />
        ) : (
          <div class="tarjeta">
            <span class="tarjeta-titulo">{t.definir}</span>
            <span class="vacia-texto">{t.definirSub}</span>
            <button class="boton boton-acento" onClick={() => alDefinirSemana(lunes)}>
              {t.definirBoton}
            </button>
          </div>
        )}

        <Entrenos sesiones={r?.sesiones ?? sesionesDeSemana(datos.sesiones, lunes)} alAbrir={alAbrirEntreno} />
        {r && <span class="resumen-nota">{t.nota}</span>}
      </div>
    </div>
  );
}

function Cabecera() {
  return (
    <div class="sesion-cabecera">
      <div class="sesion-cabecera-textos">
        <div class="sesion-titulo">{es.navegacion.resumen}</div>
        <div class="sesion-sub">{t.sub}</div>
      </div>
    </div>
  );
}

interface PropsComparacion extends Pick<Props, 'abiertas' | 'alDesplegar'> {
  r: ResumenSemanal;
  ejercicios: readonly Ejercicio[];
}

function Comparacion({ r, ejercicios, abiertas, alDesplegar }: PropsComparacion) {
  const prs = prsDeLaSemana(r, ejercicios);
  return (
    <>
      <div class="resumen-cifras">
        {cifrasDeCabecera(r).map((c) => (
          <div key={c.nombre}>
            <span class="resumen-cifra-nombre">{c.nombre}</span>
            <span class="resumen-cifra-valor">{c.valor}</span>
            {c.diferencia && <span class="resumen-pastilla">{c.diferencia}</span>}
          </div>
        ))}
      </div>

      {prs.length > 0 && (
        <div class="resumen-prs">
          <strong>{t.prs(prs.length)}</strong>
          {prs.map((p) => (
            <span key={p.id}>
              <strong>{p.ejercicio}</strong> · {p.detalle}
            </span>
          ))}
        </div>
      )}

      {r.secciones.map((s) => (
        <Seccion key={s.seccion} resumen={s} ejercicios={ejercicios} abierta={abiertas.includes(s.seccion)} alDesplegar={() => alDesplegar(s.seccion)} />
      ))}
    </>
  );
}

interface PropsSeccion {
  resumen: ResumenSeccion;
  ejercicios: readonly Ejercicio[];
  abierta: boolean;
  alDesplegar: () => void;
}

function Seccion({ resumen, ejercicios, abierta, alDesplegar }: PropsSeccion) {
  const { seccion, filas } = resumen;
  const cabecera = (
    <>
      <span class="resumen-punto" style={{ background: COLOR_SECCION[seccion] }} />
      <span class="resumen-seccion-nombre">{es.secciones[seccion]}</span>
      <span class="resumen-contexto">{textoContexto(resumen)}</span>
    </>
  );
  return (
    <section class="resumen-seccion plegable" aria-label={es.secciones[seccion]}>
      {filas.length === 0 ? (
        // Todas las series de carrera sin tiempo: hay metros, pero nada que desplegar.
        <div class="resumen-seccion-cabecera">{cabecera}</div>
      ) : (
        <button class="resumen-seccion-cabecera" aria-expanded={abierta} onClick={alDesplegar}>
          {cabecera}
          <span class="resumen-seccion-flecha" aria-hidden="true">
            ▾
          </span>
        </button>
      )}
      {abierta && filas.map((fila) => <Fila key={fila.clave} {...escribirFila(fila, ejercicios)} />)}
    </section>
  );
}

/** Lo mejor de cada ejercicio, a la derecha; debajo, en gris, lo de antes y la media (8: la media se enseña siempre). */
function Fila({ nombre, detalle, nueva, mejor, media }: FilaEscrita) {
  return (
    <div class="resumen-fila">
      <div class="resumen-fila-textos">
        <span class="resumen-fila-nombre">{nombre}</span>
        <span class="resumen-contexto">{detalle}</span>
      </div>
      <div class="resumen-fila-mejor">
        <strong aria-label={t.cifra(mejor.nombre, mejor.valor)}>{mejor.valor}</strong>
        {nueva ? <span class="resumen-pastilla peor">{t.nuevo}</span> : <Diferencia {...mejor} />}
      </div>
      <span class="resumen-fila-pie resumen-contexto">
        {mejor.antes && <span>{t.antes(mejor.antes)}</span>}
        <span>
          {t.cifra(media.nombre, media.valor)} <Diferencia {...media} />
        </span>
      </span>
    </div>
  );
}

const Diferencia = ({ diferencia, juicio }: Pick<FilaEscrita['mejor'], 'diferencia' | 'juicio'>) =>
  diferencia === null ? null : <span class={`resumen-diferencia ${juicio ?? ''}`}>{diferencia}</span>;

function Entrenos({ sesiones, alAbrir }: { sesiones: readonly Sesion[]; alAbrir: (sesion: Sesion) => void }) {
  return (
    <section class="resumen-seccion" aria-label={t.entrenosDeLaSemana}>
      <span class="resumen-seccion-nombre">{t.entrenosDeLaSemana}</span>
      {sesiones.map((s) => {
        const titulo = s.titulo.trim() || es.inicio.sinTitulo;
        return (
          <button key={s.id} class="resumen-entreno" aria-label={es.edicion.editarAria(titulo)} onClick={() => alAbrir(s)}>
            <span class="resumen-fila-textos">
              <span class="resumen-fila-nombre">{titulo}</span>
              <span class="resumen-contexto">
                {t.partes([mayusculaInicial(formatearFechaCorta(s.fecha)), ...(s.duracion_s === null ? [] : [formatearMinutos(Math.round(s.duracion_s / 60))])])}
              </span>
            </span>
            {s.rpe !== null && <span class="resumen-pastilla">{t.rpeDe(cifraParaCampo(s.rpe, 1))}</span>}
            <span class="dia-entreno-flecha" aria-hidden="true">
              ›
            </span>
          </button>
        );
      })}
    </section>
  );
}
