// Las hojas de Saltos verticales (boceto/Vertical.dc.html): con qué se empieza
// un ejercicio y el menú de un intento.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { formatearAgarre, formatearCentimetros, formatearEntero, formatearMarca } from '../../dominio/formato';
import type { Ajustes, SerieVert } from '../../dominio/tipos';
import {
  anadirPertiga,
  MAX_PERTIGA,
  moverAgarre,
  moverAltura,
  moverApoyosVert,
  PASOS_CM,
  puedeSerTestVert,
  type ComoSeSaltaVert,
  type PartidaPropuesta,
  type PartidaVert,
} from '../../dominio/verticales';
import { Atajos, CampoCalzado } from '../carrera/campos';
import { Contador, Hoja } from '../comunes';
import { FinalMenuSerie } from '../seccion';
import { textoCalzado, textoPartida } from './logica';

const t = es.verticales;

interface PropsAltura {
  nombre: string;
  altura_cm: number;
  /** El salto grande: 5 cm o, si el listón sube más, lo que suba. */
  grande: number;
  alCambiar: (altura_cm: number) => void;
}

/** «−5 −1 1,80 m +1 +5». */
function CampoAltura({ nombre, altura_cm, grande, alCambiar }: PropsAltura) {
  const boton = (cm: number) => (
    <button type="button" aria-label={t.moverAltura(nombre, formatearCentimetros(Math.abs(cm)), cm > 0)} onClick={() => alCambiar(moverAltura(altura_cm, cm))}>
      {cm < 0 ? '−' : '+'}
      {formatearEntero(Math.abs(cm))}
    </button>
  );
  return (
    <div class="campo">
      <span class="campo-nombre">{nombre}</span>
      <div class="campo-altura">
        {boton(-grande)}
        {boton(-1)}
        <span role="status">{formatearMarca(altura_cm)}</span>
        {boton(1)}
        {boton(grande)}
      </div>
    </div>
  );
}

/** Lo que tiene un ejercicio de pértiga y no uno de altura. */
export interface DatosPertiga {
  /** La lista del usuario (4.1). */
  pertigas: readonly string[];
  unidad: Ajustes['unidad_agarre'];
  alGuardarPertigas: (pertigas: string[]) => void;
}

interface PropsPertiga extends DatosPertiga {
  pertiga: string | null;
  agarre: number | null;
  alCambiar: (cambio: Partial<Pick<SerieVert, 'pertiga' | 'agarre'>>) => void;
}

/** La pértiga, de la lista del usuario o una nueva, y el agarre. */
function CamposPertiga({ pertigas, unidad, pertiga, agarre, alCambiar, alGuardarPertigas }: PropsPertiga) {
  /** Lo escrito en «Nueva pértiga»; `null` si no está abierta. */
  const [nueva, setNueva] = useState<string | null>(null);
  const guardar = () => {
    const r = anadirPertiga(pertigas, nueva ?? '');
    if (!r) return;
    if (r.pertigas.length > pertigas.length) alGuardarPertigas(r.pertigas);
    alCambiar({ pertiga: r.pertiga });
    setNueva(null);
  };
  // La del intento se ve aunque ya no esté en la lista.
  const visibles = pertiga !== null && !pertigas.includes(pertiga) ? [...pertigas, pertiga] : pertigas;
  return (
    <>
      <div class="campo">
        <span class="campo-nombre">{t.pertiga}</span>
        {visibles.length === 0 && nueva === null && <span class="campo-ayuda">{t.ningunaPertiga}</span>}
        {visibles.length > 0 && (
          <div class="atajos">
            {visibles.map((x) => (
              <button key={x} aria-pressed={x === pertiga} onClick={() => alCambiar({ pertiga: x === pertiga ? null : x })}>
                {x}
              </button>
            ))}
          </div>
        )}
        {nueva === null ? (
          <div class="serie-enlaces">
            <button class="boton-texto" onClick={() => setNueva('')}>
              {t.nuevaPertiga}
            </button>
            {pertiga !== null && pertigas.includes(pertiga) && (
              <button
                class="boton-texto peligro"
                onClick={() => {
                  alGuardarPertigas(pertigas.filter((x) => x !== pertiga));
                  alCambiar({ pertiga: null });
                }}
              >
                {t.quitarPertiga}
              </button>
            )}
          </div>
        ) : (
          <form
            class="titulo-nuevo-fila"
            onSubmit={(e) => {
              e.preventDefault();
              guardar();
            }}
          >
            <input
              class="entrada"
              autocomplete="off"
              aria-label={t.nuevaPertiga}
              placeholder={t.pertigaEjemplo}
              maxLength={MAX_PERTIGA}
              value={nueva}
              onInput={(e) => setNueva((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="boton-usar" disabled={nueva.trim() === ''}>
              {t.guardarPertiga}
            </button>
          </form>
        )}
      </div>
      <div class="plan-fila">
        <span>{t.agarre}</span>
        <Contador nombre={t.agarre} valor={agarre === null ? t.sinAgarre : formatearAgarre(agarre, unidad)} alMover={(n) => alCambiar({ agarre: moverAgarre(agarre, n) })} />
      </div>
    </>
  );
}

function CampoApoyos({ apoyos, alCambiar }: { apoyos: number; alCambiar: (apoyos: number) => void }) {
  return (
    <div class="plan-fila">
      <span>{es.marcas.apoyos}</span>
      <Contador nombre={es.marcas.apoyos} valor={formatearEntero(apoyos)} alMover={(n) => alCambiar(moverApoyosVert(apoyos, n))} />
    </div>
  );
}

// ---------- «Empezar» ----------

interface PropsEmpezar {
  nombre: string;
  /** Con qué se propone empezar con esos apoyos; sin decirlos, con los del catálogo. */
  proponer: (apoyos?: number) => PartidaPropuesta;
  /** `null`: no es de pértiga. */
  pertiga: DatosPertiga | null;
  hoy: string;
  alEmpezar: (partida: PartidaVert) => void;
  alCerrar: () => void;
}

export function HojaEmpezar({ nombre, proponer, pertiga, hoy, alEmpezar, alCerrar }: PropsEmpezar) {
  // Lo que toca el usuario se queda; lo demás se propone otra vez al cambiar los apoyos.
  const [tocado, setTocado] = useState<Partial<PartidaVert>>({});
  const { fecha, ...propuesta } = proponer(tocado.apoyos);
  const partida: PartidaVert = { ...propuesta, ...tocado };
  const tocar = (cambio: Partial<PartidaVert>) => setTocado((x) => ({ ...x, ...cambio }));
  return (
    <Hoja titulo={t.hojaEmpezar.titulo(nombre)} alCerrar={alCerrar}>
      <CampoApoyos apoyos={partida.apoyos} alCambiar={(apoyos) => tocar({ apoyos })} />
      <CampoAltura nombre={t.alturaInicial} altura_cm={partida.altura_cm} grande={Math.max(5, partida.paso_cm)} alCambiar={(altura_cm) => tocar({ altura_cm })} />
      {tocado.altura_cm === undefined && <span class="plan-nota">{textoPartida({ ...propuesta, fecha }, hoy)}</span>}
      <div class="campo">
        <span class="campo-nombre">{t.paso}</span>
        <Atajos valores={PASOS_CM} texto={formatearCentimetros} valor={partida.paso_cm} alElegir={(paso_cm) => tocar({ paso_cm })} />
      </div>
      <CampoCalzado clavos={partida.clavos} alCambiar={(clavos) => tocar({ clavos })} />
      {pertiga && <CamposPertiga {...pertiga} pertiga={partida.pertiga} agarre={partida.agarre} alCambiar={tocar} />}
      <button class="boton boton-acento" onClick={() => alEmpezar(partida)}>
        {t.hojaEmpezar.empezar(formatearMarca(partida.altura_cm))}
      </button>
    </Hoja>
  );
}

// ---------- Menú del intento ----------

interface PropsIntento {
  titulo: string;
  serie: SerieVert;
  paso_cm: number;
  /** `null`: no es de pértiga. */
  pertiga: DatosPertiga | null;
  diaTest: boolean;
  /** La mejor marca anterior con su calzado. */
  marca_cm: number | null;
  /** Los pendientes que vienen detrás en el ejercicio. */
  detras: readonly SerieVert[];
  alCambiarAltura: (altura_cm: number) => void;
  alCambiar: (cambio: Partial<ComoSeSaltaVert>) => void;
  alAplicar: (que: keyof ComoSeSaltaVert) => void;
  alComentar: (texto: string) => void;
  alAlternarTest: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  /** `null`: es el propuesto, que aún no está guardado. */
  alEliminar: (() => void) | null;
  alCerrar: () => void;
}

export function HojaIntentoVert(p: PropsIntento) {
  const { serie, pertiga } = p;
  const salvado = serie.estado === 'salvado';
  /** «Con clavos, también en los 3 pendientes de detrás», si alguno lo tiene distinto. */
  const aplicar = (que: keyof ComoSeSaltaVert, texto: string) =>
    p.detras.some((s) => s[que] !== serie[que]) && (
      <button class="plan-siguientes" onClick={() => p.alAplicar(que)}>
        {t.hojaIntento.aplicar(texto, p.detras.length)}
      </button>
    );
  const calzado = textoCalzado(serie.clavos);
  return (
    <Hoja titulo={p.titulo} alCerrar={p.alCerrar}>
      <CampoAltura nombre={t.altura} altura_cm={serie.altura_cm ?? 0} grande={Math.max(5, p.paso_cm)} alCambiar={p.alCambiarAltura} />
      {pertiga && (
        <div class="plan-serie">
          <CamposPertiga {...pertiga} pertiga={serie.pertiga} agarre={serie.agarre} alCambiar={p.alCambiar} />
          {aplicar('pertiga', serie.pertiga ?? t.sinPertiga)}
          {aplicar('agarre', serie.agarre === null ? t.agarre : formatearAgarre(serie.agarre, pertiga.unidad))}
        </div>
      )}
      <div class="plan-serie">
        <CampoApoyos apoyos={serie.apoyos} alCambiar={(apoyos) => p.alCambiar({ apoyos })} />
        {aplicar('apoyos', es.sesion.detalle.apoyos(serie.apoyos))}
      </div>
      <div class="plan-serie">
        <CampoCalzado clavos={serie.clavos} alCambiar={(clavos) => p.alCambiar({ clavos })} />
        {aplicar('clavos', es.marcas.calzados[serie.clavos ? 'clavos' : 'zapatillas'])}
      </div>
      <span class="plan-nota">{p.marca_cm === null ? t.hojaIntento.sinMarca(calzado) : t.hojaIntento.marca(calzado, formatearMarca(p.marca_cm))}</span>

      <label class="campo">
        <span class="campo-nombre">
          {t.hojaIntento.comentario} <span class="campo-opcional">{es.sesion.opcional}</span>
        </span>
        <input
          class="entrada"
          autocomplete="off"
          placeholder={t.hojaIntento.comentarioEjemplo}
          value={serie.nota ?? ''}
          onInput={(e) => p.alComentar((e.target as HTMLInputElement).value)}
        />
      </label>

      {(p.diaTest || serie.es_test) && (
        <button class="boton-test" aria-pressed={salvado && serie.es_test} disabled={!serie.es_test && !puedeSerTestVert(serie)} onClick={p.alAlternarTest}>
          {!salvado ? t.hojaIntento.testPendiente : serie.es_test ? t.hojaIntento.esTest : es.gimnasio.hojaSerie.marcarTest}
        </button>
      )}

      <FinalMenuSerie textos={t.hojaIntento} estado={serie.estado} alInsertar={p.alInsertar} alDejar={p.alDejar} alEliminar={p.alEliminar} alCerrar={p.alCerrar} />
    </Hoja>
  );
}
