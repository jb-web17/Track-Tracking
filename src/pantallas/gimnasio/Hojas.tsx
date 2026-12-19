// Las hojas de Gimnasio (boceto/Gimnasio.dc.html): el menú de una serie,
// «+ Series» y la pregunta antes de quitar un ejercicio con series hechas.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { formatearEntero, formatearKg, formatearPorcentaje } from '../../dominio/formato';
import { cambiarModo, LIMITE_SERIES, moverReps, moverValor, puedeSerTest, type Plan } from '../../dominio/gimnasio';
import { pesoPlaneado } from '../../dominio/referencias';
import type { SerieGym } from '../../dominio/tipos';
import { Contador, Hoja } from '../comunes';
import { textoAnadir, textoOrigen, textoVistaPrevia } from './logica';

const t = es.gimnasio;

interface PropsPlan {
  nombreReps: string;
  plan: Plan;
  transicion: boolean;
  rm: number | null;
  /** El nombre del ejercicio del que sale el RM, si no es el suyo. */
  rmDe: string | null;
  alCambiar: (cambio: (plan: Plan) => Plan) => void;
}

/** Reps, «% del RM» o «Peso en kg», y el valor. En transición, solo las reps. */
function CamposPlan({ nombreReps, plan, transicion, rm, rmDe, alCambiar }: PropsPlan) {
  const modo = plan.modo_plan;
  return (
    <>
      <div class="plan-fila">
        <span>{nombreReps}</span>
        <Contador nombre={nombreReps} valor={formatearEntero(plan.reps_plan)} alMover={(n) => alCambiar((p) => moverReps(p, n))} />
      </div>
      {transicion ? (
        <span class="plan-nota">{t.hojaSerie.transicion}</span>
      ) : (
        <>
          {/* Sin RM solo hay kg; un % que se quedó sin RM se puede pasar a kg. */}
          {(rm !== null || modo === 'pct') && (
            <div class="opciones">
              {(['pct', 'kg'] as const).map((m) => (
                <button key={m} aria-pressed={modo === m} onClick={() => alCambiar((p) => cambiarModo(p, m, rm))}>
                  {t.modo[m]}
                </button>
              ))}
            </div>
          )}
          <div class="plan-fila">
            <span>{t.valor[modo]}</span>
            <Contador
              nombre={t.valor[modo]}
              valor={modo === 'pct' ? formatearPorcentaje(plan.valor_plan / 100) : formatearKg(plan.valor_plan)}
              alMover={(n) => alCambiar((p) => moverValor(p, n))}
            />
          </div>
          <span class="plan-nota">{textoOrigen(plan, rm, pesoPlaneado(plan, rm), rmDe)}</span>
        </>
      )}
    </>
  );
}

// ---------- Menú de la serie ----------

interface PropsHojaSerie {
  titulo: string;
  serie: SerieGym;
  transicion: boolean;
  rm: number | null;
  rmDe: string | null;
  diaTest: boolean;
  alPlanear: (cambio: (plan: Plan) => Plan, siguientes: boolean) => void;
  alElegirRpe: (rpe: number) => void;
  alAlternarTest: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  alEliminar: () => void;
  alCerrar: () => void;
}

export function HojaSerie(p: PropsHojaSerie) {
  const { serie, transicion } = p;
  const [siguientes, setSiguientes] = useState(true);
  const hecha = serie.estado === 'hecha';
  let test: string = t.hojaSerie.marcarTest;
  if (!hecha) test = t.hojaSerie.testPendiente;
  else if (serie.es_test) test = t.hojaSerie.esTest;
  else if (!puedeSerTest(serie)) test = t.hojaSerie.testSinKg;

  return (
    <Hoja titulo={p.titulo} alCerrar={p.alCerrar}>
      <div class="plan-serie">
        <span class="plan-serie-titulo">{t.hojaSerie.plan}</span>
        <CamposPlan nombreReps={t.repeticiones} plan={serie} transicion={transicion} rm={p.rm} rmDe={p.rmDe} alCambiar={(cambio) => p.alPlanear(cambio, siguientes)} />
        <button class="plan-siguientes" aria-pressed={siguientes} onClick={() => setSiguientes(!siguientes)}>
          {siguientes ? t.hojaSerie.siguientes : t.hojaSerie.soloEsta}
        </button>
      </div>

      <span class="plan-nota">{hecha ? t.hojaSerie.rpe : t.hojaSerie.rpePendiente}</span>
      <div class="rpe rpe-serie">
        {es.sesion.rpeNotas.map((_, i) => {
          const n = i + 1;
          return (
            <button key={n} class={n <= 5 ? 'suave' : n <= 7 ? 'medio' : 'duro'} disabled={!hecha} aria-pressed={serie.rpe === n} onClick={() => p.alElegirRpe(n)}>
              {formatearEntero(n)}
            </button>
          );
        })}
      </div>

      {!transicion && (p.diaTest || serie.es_test) && (
        <button class="boton-test" aria-pressed={hecha && serie.es_test} disabled={!hecha || (!serie.es_test && !puedeSerTest(serie))} onClick={p.alAlternarTest}>
          {test}
        </button>
      )}

      <button class="enlace-acento" onClick={p.alInsertar}>
        {t.hojaSerie.insertar}
      </button>
      <div class="serie-enlaces">
        <button class="boton-texto" disabled={serie.estado === 'no_realizada'} onClick={() => p.alDejar('no_realizada')}>
          {t.hojaSerie.noRealizada}
        </button>
        <button class="boton-texto" disabled={serie.estado === 'pendiente'} onClick={() => p.alDejar('pendiente')}>
          {t.hojaSerie.pendiente}
        </button>
        <button class="boton-texto peligro" onClick={p.alEliminar}>
          {t.hojaSerie.eliminar}
        </button>
      </div>
      <button class="boton boton-acento" onClick={p.alCerrar}>
        {t.hojaSerie.listo}
      </button>
    </Hoja>
  );
}

// ---------- «+ Series» ----------

interface PropsHojaPlan {
  titulo: string;
  partida: { series: number; plan: Plan };
  transicion: boolean;
  rm: number | null;
  rmDe: string | null;
  alAnadir: (series: number, plan: Plan) => void;
  alCerrar: () => void;
}

export function HojaPlan({ titulo, partida, transicion, rm, rmDe, alAnadir, alCerrar }: PropsHojaPlan) {
  const [series, setSeries] = useState(partida.series);
  const [plan, setPlan] = useState(partida.plan);
  const mover = (pasos: number) => setSeries((n) => Math.min(LIMITE_SERIES.max, Math.max(LIMITE_SERIES.min, n + pasos)));
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <div class="plan-fila">
        <span>{t.hojaPlan.series}</span>
        <Contador nombre={t.hojaPlan.series} valor={formatearEntero(series)} alMover={mover} />
      </div>
      <CamposPlan nombreReps={t.hojaPlan.repeticiones} plan={plan} transicion={transicion} rm={rm} rmDe={rmDe} alCambiar={setPlan} />
      <div class="plan-vista">{textoVistaPrevia(series, plan, rm, pesoPlaneado(plan, rm), transicion)}</div>
      <button class="boton boton-acento" onClick={() => alAnadir(series, plan)}>
        {textoAnadir(series, plan, transicion)}
      </button>
    </Hoja>
  );
}

// ---------- Quitar un ejercicio con series hechas ----------

export function HojaQuitar({ nombre, hechas, alQuitar, alCerrar }: { nombre: string; hechas: number; alQuitar: () => void; alCerrar: () => void }) {
  return (
    <Hoja titulo={t.hojaQuitar.titulo(nombre)} sub={t.hojaQuitar.sub(hechas)} alCerrar={alCerrar} sinCruz>
      <button class="boton boton-peligro" onClick={alQuitar}>
        {t.hojaQuitar.boton}
      </button>
      <button class="boton boton-borde" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}
