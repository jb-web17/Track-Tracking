// Las piezas que comparten las secciones de intentos: la fila de uno que se mide
// por distancia (saltos horizontales y lanzamientos), la hoja «+ Intentos» y el
// menú de un intento, que también usa Saltos verticales. Los textos dicen
// «intento»: vale para un salto y para un lanzamiento.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { es } from '../textos/es';
import { moverIntentos, type ColorDeDistancia } from '../dominio/distancias';
import { formatearDecimal, formatearEntero } from '../dominio/formato';
import type { SerieHoriz, SerieLanz } from '../dominio/tipos';
import { Contador, Hoja } from './comunes';
import { textoDistancia } from './distancia';
import { FinalMenuSerie } from './seccion';

const t = es.saltos;

// ---------- La fila de un intento medido por distancia ----------

interface PropsFila {
  serie: SerieHoriz | SerieLanz;
  numero: number;
  ejercicio: string;
  color: ColorDeDistancia | null;
  /** «12 apoyos · clavos · -7 cm». */
  debajo: string;
  /** El mismo intento de la semana anterior; `nota`, qué cambia si no fue igual. */
  anterior: { valor: string; nota: string | null };
  /** Las cifras escritas sin confirmar. */
  escrito: string;
  foco: boolean;
  /** Es el próximo por hacer. */
  siguiente: boolean;
  senalada: boolean;
  alAbrirMenu: () => void;
  alTocarDistancia: () => void;
  alMarcarNulo: () => void;
  alDeshacerNulo: () => void;
}

export function FilaDistancia({ serie, numero, ejercicio, color, debajo, anterior, escrito, foco, siguiente, senalada, alAbrirMenu, alTocarDistancia, alMarcarNulo, alDeshacerNulo }: PropsFila) {
  const { estado } = serie;
  const hecha = estado === 'hecha';
  const clases = ['serie', 'salto'];
  if (hecha) clases.push(color ?? 'hecha');
  if (estado === 'nulo') clases.push('nulo');
  if (estado === 'no_realizada') clases.push('no-realizada');
  if (siguiente) clases.push('siguiente');
  if (senalada) clases.push('senalada');

  const sinConfirmar = foco || (!hecha && escrito !== '');
  let distancia: string = t.nada;
  if (sinConfirmar) distancia = textoDistancia(escrito) || t.nada;
  else if (hecha) distancia = formatearDecimal((serie.distancia_cm ?? 0) / 100, 2);
  else if (estado === 'nulo') distancia = es.estados.nulo;
  else if (estado === 'no_realizada') distancia = t.noRealizado;
  const conCifras = hecha || (sinConfirmar && escrito !== '');

  return (
    <div class={clases.join(' ')} data-serie={serie.id}>
      <div class="serie-fila">
        <button class="serie-numero" aria-label={t.menuAria(ejercicio, numero)} onClick={alAbrirMenu}>
          {formatearEntero(numero)}
        </button>
        <span class="serie-anterior salto-anterior">
          {anterior.valor}
          {anterior.nota && <small>{anterior.nota}</small>}
        </span>
        <button class={`casilla salto-distancia${foco ? ' foco' : ''}${conCifras ? ' escrita' : ''}`} aria-label={t.distanciaAria(numero, distancia)} onClick={alTocarDistancia}>
          {distancia}
        </button>
        {estado === 'pendiente' && (
          <button class="salto-nulo" aria-label={t.nuloAria(numero)} onClick={alMarcarNulo}>
            {es.estados.nulo}
          </button>
        )}
        {estado === 'nulo' && (
          <button class="salto-nulo" aria-label={t.deshacerAria(numero)} onClick={alDeshacerNulo}>
            {t.deshacer}
          </button>
        )}
      </div>
      <div class="serie-debajo">
        <span>{sinConfirmar && !foco ? es.carrera.sinConfirmar : debajo}</span>
        {serie.es_test && hecha && <span class="serie-test">{es.gimnasio.test}</span>}
        <button aria-label={t.menuAria(ejercicio, numero)} onClick={alAbrirMenu}>
          {t.editar}
        </button>
      </div>
    </div>
  );
}

/** Los rótulos de encima de las filas. */
export function ColumnasDistancia({ anterior }: { anterior: string }) {
  return (
    <div class="serie-columnas" aria-hidden="true">
      <span class="serie-numero">{t.columnas.numero}</span>
      <span class="serie-anterior salto-anterior">{anterior}</span>
      <span class="salto-distancia">{t.columnas.distancia}</span>
    </div>
  );
}

/** Al pie del ejercicio, una línea por cada forma de hacerlo: «12 apoyos · clavos» y «mejor 6,38 m · media 6,36 m». */
export function ResumenIntentos({ lineas }: { lineas: readonly { como: string; detalle: string }[] }) {
  return (
    <div class="salto-resumen">
      {lineas.map(({ como, detalle }) => (
        <span key={como}>
          <strong>{como}</strong>
          {detalle}
        </span>
      ))}
    </div>
  );
}

// ---------- «+ Intentos» ----------

interface PropsAnadir {
  titulo: string;
  /** Los que se proponen. */
  intentos: number;
  /** Con qué se harán: apoyos, calzado, peso… */
  children: ComponentChildren;
  alAnadir: (intentos: number) => void;
  alCerrar: () => void;
}

export function HojaAnadirIntentos({ titulo, intentos: partida, children, alAnadir, alCerrar }: PropsAnadir) {
  const [intentos, setIntentos] = useState(partida);
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <div class="plan-fila">
        <span>{t.intentos}</span>
        <Contador nombre={t.intentos} valor={formatearEntero(intentos)} alMover={(n) => setIntentos((x) => moverIntentos(x, n))} />
      </div>
      {children}
      <button class="boton boton-acento" onClick={() => alAnadir(intentos)}>
        {t.anadirIntentos(intentos)}
      </button>
    </Hoja>
  );
}

// ---------- Menú del intento ----------

interface PropsDetras<S extends object> {
  serie: S;
  /** Los pendientes que vienen detrás en el ejercicio. */
  detras: readonly S[];
  que: keyof S;
  /** Lo que se aplica: «12 apoyos». */
  texto: string;
  alAplicar: () => void;
}

/** «12 apoyos, también en los 3 pendientes de detrás», si alguno lo tiene distinto. */
export function AplicarDetras<S extends object>({ serie, detras, que, texto, alAplicar }: PropsDetras<S>) {
  if (!detras.some((s) => s[que] !== serie[que])) return null;
  return (
    <button class="plan-siguientes" onClick={alAplicar}>
      {t.hojaIntento.aplicar(texto, detras.length)}
    </button>
  );
}

interface PropsMenu {
  titulo: string;
  serie: { estado: string; es_test: boolean; nota: string | null };
  /** Con qué se hizo el intento. */
  children: ComponentChildren;
  comentarioEjemplo: string;
  diaTest: boolean;
  /** Es un intento válido, o una altura salvada: puede ser test. */
  puedeSerTest: boolean;
  /** Por qué no puede. */
  testPendiente?: string;
  alComentar: (texto: string) => void;
  alAlternarTest: () => void;
  /** Los saltos verticales no tienen nulos. */
  alMarcarNulo?: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  /** `null`: el intento aún no está guardado. */
  alEliminar: (() => void) | null;
  alCerrar: () => void;
}

export function MenuIntento({ titulo, serie, children, comentarioEjemplo, diaTest, puedeSerTest, testPendiente = t.hojaIntento.testPendiente, ...p }: PropsMenu) {
  return (
    <Hoja titulo={titulo} alCerrar={p.alCerrar}>
      {children}

      <label class="campo">
        <span class="campo-nombre">
          {t.hojaIntento.comentario} <span class="campo-opcional">{es.sesion.opcional}</span>
        </span>
        <input
          class="entrada"
          autocomplete="off"
          placeholder={comentarioEjemplo}
          value={serie.nota ?? ''}
          onInput={(e) => p.alComentar((e.target as HTMLInputElement).value)}
        />
      </label>

      {(diaTest || serie.es_test) && (
        <button class="boton-test" aria-pressed={puedeSerTest && serie.es_test} disabled={!serie.es_test && !puedeSerTest} onClick={p.alAlternarTest}>
          {!puedeSerTest ? testPendiente : serie.es_test ? t.hojaIntento.esTest : es.gimnasio.hojaSerie.marcarTest}
        </button>
      )}
      {p.alMarcarNulo && (
        <button class="boton boton-borde" disabled={serie.estado === 'nulo'} onClick={p.alMarcarNulo}>
          {t.hojaIntento.marcarNulo}
        </button>
      )}

      <FinalMenuSerie textos={t.hojaIntento} estado={serie.estado} alInsertar={p.alInsertar} alDejar={p.alDejar} alEliminar={p.alEliminar} alCerrar={p.alCerrar} />
    </Hoja>
  );
}
