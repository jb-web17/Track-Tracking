// Pantalla Gimnasio (boceto/Gimnasio.dc.html): las series de cada ejercicio, con
// su teclado y sus hojas. Trabaja sobre el entreno en curso o sobre la copia del
// que se edita; los cálculos están en dominio/gimnasio.ts y lo que dice, en logica.ts.
//
// El teclado y cada hoja ocupan la misma y única entrada del historial: «atrás»
// cierra lo que se vea, y pasar de una cosa a otra no añade entradas (atras.ts).
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import { lunesDe } from '../../dominio/fechas';
import { formatearCifraKg, formatearDuracion, formatearEntero, formatearKg, formatearMinutos } from '../../dominio/formato';
import {
  alternarTest,
  buscarSerie,
  cambiarDescanso,
  confirmarSerie,
  cumplePlan,
  dejarSerie,
  deshacerSerie,
  ejerciciosGym,
  eliminarSerie,
  elegirRpe,
  insertarSeries,
  planDePartida,
  planearSerie,
  puedeSerTest,
  quitarEjercicio,
  rmVigentes,
  siguientePendiente,
  siguienteSinSeries,
  volumenDe,
  type Plan,
} from '../../dominio/gimnasio';
import { pesoPlaneado } from '../../dominio/referencias';
import { semanaAnteriorConEntrenos, semanaDeFecha, seriesDeLaSemanaAnterior } from '../../dominio/resumen';
import { esAPosteriori, progresoSeccion } from '../../dominio/sesion';
import type { Datos, EjercicioGym, SerieGym, Sesion } from '../../dominio/tipos';
import { Cifra, useAtras, useHojas } from '../comunes';
import { colorTipoSemana } from '../inicio/calendario';
import { cuando, minutosDe } from '../sesion/logica';
import { HojaPlan, HojaQuitar, HojaSerie } from './Hojas';
import { alConfirmar, NADA_ESCRITO, textoAnterior, textoHecha, textoPie, textoPlan, textoRM, textoTest, visible, type Escrito } from './logica';
import { escribir, pulsar, valorDe, type Campo, type Tecla } from './teclado';
import { TecladoNumerico } from './TecladoNumerico';

const t = es.gimnasio;

/** Lo escrito sin confirmar de cada serie, por su `id`. */
export type Escritos = Readonly<Record<string, Escrito>>;

interface Props {
  sesion: Sesion;
  /** Es la copia de trabajo de un entreno guardado (4.4.1). */
  editando: boolean;
  datos: Datos;
  ahora: number;
  /** Vive en App, para que ir a la lista de ejercicios y volver no lo borre. */
  escritos: Escritos;
  alEscribir: (serieId: string, escrito: Escrito) => void;
  /** La posición del primer ejercicio recién añadido: al entrar se abre su «+ Series». `null`: no hay ninguno nuevo. */
  nuevosDesde: number | null;
  /** Ya se ha abierto: si la hoja se cierra, no insiste. */
  alVerNuevos: () => void;
  alCambiar: (cambio: (s: Sesion) => Sesion) => void;
  /** Se ha confirmado una serie: empieza el descanso de su ejercicio. */
  alDescansar: (segundos: number) => void;
  alAnadirEjercicio: () => void;
  /** «Escribir RM», donde pone «sin RM»: abre una marca nueva de ese ejercicio. */
  alEscribirRM: (ejercicioId: string) => void;
  /** La serie que se viene a corregir desde Marcas: sale señalada y a la vista. */
  serieSenalada: string | null;
  alTerminar: () => void;
  /** La barra de descanso, si está en marcha. */
  descanso: ComponentChildren;
  /** «Mantener la pantalla encendida», si se puede. */
  opciones: ComponentChildren;
}

type HojaGym =
  | { tipo: 'teclado'; serieId: string; campo: Campo; estreno: boolean }
  | { tipo: 'serie'; serieId: string }
  /** Añadir series a un ejercicio, a partir de la posición `en`. `seguidas`: al añadirlas, pasa al siguiente ejercicio sin series. */
  | { tipo: 'plan'; indice: number; en: number; partida: { series: number; plan: Plan }; seguidas: boolean }
  | { tipo: 'quitar'; indice: number };

export function Gimnasio(p: Props) {
  const { sesion, datos, escritos, alCambiar, alEscribir } = p;
  const atras = useAtras();
  const hojas = useHojas<HojaGym>();
  const { hoja, cerrar } = hojas;
  /** Abre una hoja o el teclado, en la entrada de lo que ya esté abierto. */
  const ver = (h: HojaGym) => (hoja ? hojas.cambiar(h) : hojas.abrir(h));

  const ejercicios = ejerciciosGym(sesion);
  const rmDe = useMemo(() => rmVigentes(datos, sesion), [datos, sesion]);
  const anteriores = useMemo(() => ejerciciosGym(sesion).map((_, i) => seriesDeLaSemanaAnterior(datos, sesion, 'gym', i) as SerieGym[] | null), [datos, sesion]);
  const enCatalogo = (id: string) => datos.ejercicios.find((e) => e.id === id);
  const nombreDe = (id: string) => enCatalogo(id)?.nombre ?? id;
  const ficha = (e: EjercicioGym) => {
    const c = enCatalogo(e.ejercicio_id);
    return {
      modalidad: c?.modalidad ?? null,
      transicion: c?.tipo_gym === 'transicion',
      rm: rmDe(e.rm_de_id),
      /** De quién es el RM, si no es suyo. */
      rmDe: e.rm_de_id === e.ejercicio_id ? null : nombreDe(e.rm_de_id),
    };
  };
  /** Los kg del plan de una serie; `null` en transición o con un % sin RM. */
  const kgPlanDe = (e: EjercicioGym, s: SerieGym) => {
    const { transicion, rm } = ficha(e);
    return transicion ? null : pesoPlaneado(s, rm);
  };

  const lunes = lunesDe(sesion.fecha);
  const semana = semanaDeFecha(datos.semanas, sesion.fecha);
  const semanaAnterior = useMemo(() => semanaAnteriorConEntrenos(datos, lunes)?.tipo ?? t.columnas.anterior, [datos, lunes]);
  const colorSemana = colorTipoSemana(datos.ajustes.tipos_semana, semana?.tipo ?? null);

  const enDirecto = !p.editando && !esAPosteriori(sesion);
  const minutos = minutosDe(sesion, p.ahora, enDirecto);
  const total = progresoSeccion({ tipo: 'gym', ejercicios });
  const siguiente = siguientePendiente(sesion);

  // ---------- Que la serie que toca quede a la vista ----------

  const lista = useRef<HTMLDivElement>(null);
  const llevarA = (serieId: string | null, donde: ScrollLogicalPosition) =>
    serieId && lista.current?.querySelector(`[data-serie="${serieId}"]`)?.scrollIntoView({ block: donde });
  const foco = hoja?.tipo === 'teclado' ? hoja : null;
  const recienAbierta = useRef(true);
  useEffect(() => {
    // Al volver a Gimnasio con el entreno a medias, en el centro; después, solo si no se ve.
    if (recienAbierta.current && p.serieSenalada) llevarA(p.serieSenalada, 'center');
    else llevarA(siguiente, recienAbierta.current && total.hechas > 0 ? 'center' : 'nearest');
    recienAbierta.current = false;
  }, [siguiente]);
  useEffect(() => llevarA(foco?.serieId ?? null, 'nearest') as void, [foco?.serieId]);

  // ---------- Hojas ----------

  const verPlan = (indice: number, seguidas: boolean) => {
    const e = ejercicios[indice];
    if (!e) return;
    const { transicion, rm } = ficha(e);
    ver({ tipo: 'plan', indice, en: e.series.length, partida: planDePartida(e, transicion, rm), seguidas });
  };
  // Los ejercicios recién añadidos entran vacíos: se abre sola su hoja «+ Series».
  useEffect(() => {
    if (p.nuevosDesde === null) return;
    p.alVerNuevos();
    const i = siguienteSinSeries(sesion, p.nuevosDesde);
    if (i !== null) verPlan(i, true);
  }, []);

  const quitar = (indice: number) => {
    if (ejercicios[indice]?.series.some((s) => s.estado === 'hecha')) return ver({ tipo: 'quitar', indice });
    cerrar();
    alCambiar((s) => quitarEjercicio(s, indice));
  };

  // ---------- Hacer las series ----------

  const enfocar = (serieId: string, campo: Campo) => ver({ tipo: 'teclado', serieId, campo, estreno: true });

  const confirmar = (e: EjercicioGym, serie: SerieGym) => {
    const escrito = escritos[serie.id] ?? NADA_ESCRITO;
    const { transicion } = ficha(e);
    const r = alConfirmar(serie, escrito, kgPlanDe(e, serie), transicion);
    if ('falta' in r) return enfocar(serie.id, r.falta);
    alCambiar((s) => confirmarSerie(s, serie.id, { ...r, rpe: escrito.rpe }));
    alEscribir(serie.id, NADA_ESCRITO);
    p.alDescansar(e.descanso_s);
    if (!foco) return;
    // Con el teclado abierto, sigue en la próxima serie por hacer.
    const proxima = buscarSerie(sesion, siguientePendiente(sesion, serie.id) ?? '');
    if (proxima) enfocar(proxima.serie.id, ficha(proxima.ejercicio).transicion ? 'reps' : 'kg');
    else cerrar();
  };

  /** Una serie hecha vuelve a pendiente con sus números, para corregirlos. */
  const deshacer = (serie: SerieGym) => {
    alEscribir(serie.id, { reps: serie.reps === null ? null : escribir(serie.reps), kg: serie.kg === null ? null : escribir(serie.kg), rpe: serie.rpe });
    alCambiar((s) => deshacerSerie(s, serie.id));
  };

  const tocarCasilla = (serie: SerieGym, campo: Campo) => {
    if (serie.estado === 'hecha') deshacer(serie);
    enfocar(serie.id, campo);
  };

  const tocarCheck = (e: EjercicioGym, serie: SerieGym) => {
    if (serie.estado === 'hecha') deshacer(serie);
    else if (serie.estado === 'pendiente') confirmar(e, serie);
    else alCambiar((s) => dejarSerie(s, serie.id, 'pendiente'));
  };

  const enTeclado = foco && buscarSerie(sesion, foco.serieId);
  const enMenu = hoja?.tipo === 'serie' ? buscarSerie(sesion, hoja.serieId) : null;
  const enPlan = hoja?.tipo === 'plan' ? ejercicios[hoja.indice] : null;
  const enQuitar = hoja?.tipo === 'quitar' ? ejercicios[hoja.indice] : null;

  const teclado = () => {
    if (!foco || !enTeclado) return null;
    const { ejercicio, indice, serie, posicion } = enTeclado;
    const { campo } = foco;
    const escrito = escritos[serie.id] ?? NADA_ESCRITO;
    const valor = visible(serie, escrito, kgPlanDe(ejercicio, serie), campo);
    const anterior = textoAnterior(anteriores[indice]?.[posicion], true);
    return (
      <TecladoNumerico
        campo={campo}
        contexto={t.teclado.contexto(ejercicio.nombre, posicion + 1, campo)}
        anterior={anterior === t.nada ? '' : t.teclado.anterior(semanaAnterior, anterior)}
        puedeAvanzar={campo === 'kg' || (valor ?? 0) >= 1}
        alPulsar={(tecla: Tecla) => {
          const casilla = pulsar({ texto: escrito[campo], estreno: foco.estreno }, tecla, campo, valor);
          alEscribir(serie.id, { ...escrito, [campo]: casilla.texto });
          hojas.cambiar({ ...foco, estreno: casilla.estreno });
        }}
        alAvanzar={() => (campo === 'kg' ? enfocar(serie.id, 'reps') : confirmar(ejercicio, serie))}
        alCerrar={cerrar}
      />
    );
  };

  const tests = ejercicios.flatMap((e) => e.series.filter((s) => s.es_test && puedeSerTest(s)).map((s) => ({ id: s.id, nombre: e.nombre, ...textoTest(s.reps ?? 0, s.kg ?? 0) })));

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={t.volver} onClick={() => atras.atras()}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{es.secciones.gym}</div>
          <div class="sesion-sub">
            <span>{cuando(sesion, enDirecto)} ·</span>
            <button class="chip-test" aria-pressed={sesion.es_dia_test} aria-label={es.sesion.diaTestAria} onClick={() => alCambiar((s) => ({ ...s, es_dia_test: !s.es_dia_test }))}>
              {sesion.es_dia_test ? es.sesion.diaTestActivo : es.sesion.diaTest}
            </button>
          </div>
        </div>
        {semana && (
          <span class="chip" style={{ background: colorSemana.fondo, color: colorSemana.texto }}>
            {semana.tipo}
          </span>
        )}
      </div>

      <div class="sesion-cifras">
        <Cifra nombre={es.sesion.duracion} valor={minutos === null ? es.edicion.sinDuracion : formatearMinutos(minutos)} color={enDirecto ? 'var(--acento)' : undefined} />
        <Cifra nombre={t.volumen} valor={formatearKg(ejercicios.reduce((v, e) => v + volumenDe(e), 0))} />
        <Cifra nombre={t.series} valor={t.hechas(total.hechas, total.total)} />
      </div>

      <div class="desplazable gimnasio-lista" ref={lista}>
        {sesion.es_dia_test && (
          <div class="banner-test">
            <strong>{es.sesion.bannerTestNegrita}</strong> {t.bannerTest}
          </div>
        )}

        {ejercicios.map((e, i) => {
          const { modalidad, transicion, rm } = ficha(e);
          const pie = textoPie(e, rm);
          return (
            <section key={i} class="ejercicio" aria-label={e.nombre}>
              <div class="ejercicio-cabecera">
                <span class="ejercicio-nombre">{e.nombre}</span>
                {transicion && <span class="etiqueta-transicion">{es.tiposGym.transicion}</span>}
                <button class="ejercicio-quitar" aria-label={t.quitarAria(e.nombre)} onClick={() => quitar(i)}>
                  ✕
                </button>
              </div>
              <div class="ejercicio-datos">
                {modalidad && <span>{es.modalidades[modalidad]}</span>}
                {!transicion && <span class={rm === null ? undefined : 'ejercicio-rm'}>{textoRM(e, rm, nombreDe)}</span>}
                {/* Al editar un entreno guardado no sale: la marca se guardaría al momento y «Descartar cambios» no la desharía. */}
                {!transicion && rm === null && !p.editando && (
                  <button class="escribir-rm" aria-label={t.escribirRMAria(nombreDe(e.rm_de_id))} onClick={() => p.alEscribirRM(e.rm_de_id)}>
                    {t.escribirRM}
                  </button>
                )}
                <button aria-label={t.descansoAria(formatearDuracion(e.descanso_s))} onClick={() => alCambiar((s) => cambiarDescanso(s, i))}>
                  {t.descanso(formatearDuracion(e.descanso_s))}
                </button>
              </div>

              {e.series.length === 0 ? (
                <span class="ejercicio-vacio">{t.sinSeries}</span>
              ) : (
                <div class="serie-columnas" aria-hidden="true">
                  <span class="serie-numero">{t.columnas.serie}</span>
                  <span class="serie-anterior">{semanaAnterior}</span>
                  {!transicion && <span class="serie-kg">{t.columnas.kg}</span>}
                  <span class="serie-reps">{t.columnas.reps}</span>
                  <span class="serie-check">{t.columnas.hecha}</span>
                </div>
              )}

              {e.series.map((s, j) => (
                <Fila
                  key={s.id}
                  serie={s}
                  numero={j + 1}
                  ejercicio={e.nombre}
                  transicion={transicion}
                  kgPlan={kgPlanDe(e, s)}
                  escrito={escritos[s.id] ?? NADA_ESCRITO}
                  anterior={textoAnterior(anteriores[i]?.[j])}
                  foco={foco?.serieId === s.id ? foco.campo : null}
                  siguiente={s.id === siguiente}
                  senalada={s.id === p.serieSenalada}
                  alAbrirMenu={() => ver({ tipo: 'serie', serieId: s.id })}
                  alTocar={(campo) => tocarCasilla(s, campo)}
                  alPulsarCheck={() => tocarCheck(e, s)}
                />
              ))}

              <div class="ejercicio-pie">
                <button onClick={() => verPlan(i, false)}>{t.masSeries}</button>
                <span>{pie}</span>
              </div>
            </section>
          );
        })}

        {ejercicios.length === 0 && (
          <div class="vacia">
            <span class="vacia-titulo">{t.vacio}</span>
            <span class="vacia-texto">{t.vacioSub}</span>
          </div>
        )}

        {sesion.es_dia_test && (
          <div class="tests-hoy">
            <strong>{t.tests.titulo}</strong>
            {tests.length === 0 && <span class="plan-nota">{t.tests.ninguno}</span>}
            {tests.map((x) => (
              <div key={x.id} class="tests-hoy-fila">
                <span>
                  <strong>{x.nombre}</strong> · {x.hecho}
                </span>
                <span class="tests-hoy-rm">{x.rm}</span>
              </div>
            ))}
          </div>
        )}

        {p.opciones}
      </div>

      {p.descanso}
      {enTeclado ? (
        teclado()
      ) : (
        <div class="pie">
          <button class="boton boton-borde" onClick={p.alAnadirEjercicio}>
            {es.sesion.anadirEjercicio}
          </button>
          <button class="boton boton-acento" onClick={p.alTerminar}>
            {p.editando ? es.edicion.terminarEdicion : es.sesion.terminar}
          </button>
        </div>
      )}

      {enMenu && (
        <HojaSerie
          titulo={t.hojaSerie.titulo(enMenu.ejercicio.nombre, enMenu.posicion + 1, enMenu.ejercicio.series.length)}
          serie={enMenu.serie}
          {...ficha(enMenu.ejercicio)}
          diaTest={sesion.es_dia_test}
          alPlanear={(cambio, siguientes) => alCambiar((s) => planearSerie(s, enMenu.serie.id, cambio, siguientes))}
          alElegirRpe={(rpe) => alCambiar((s) => elegirRpe(s, enMenu.serie.id, rpe))}
          alAlternarTest={() => alCambiar((s) => alternarTest(s, enMenu.serie.id))}
          alInsertar={() => {
            const { reps_plan, modo_plan, valor_plan } = enMenu.serie;
            ver({ tipo: 'plan', indice: enMenu.indice, en: enMenu.posicion + 1, partida: { series: 1, plan: { reps_plan, modo_plan, valor_plan } }, seguidas: false });
          }}
          alDejar={(estado) => {
            alCambiar((s) => dejarSerie(s, enMenu.serie.id, estado));
            alEscribir(enMenu.serie.id, NADA_ESCRITO);
            cerrar();
          }}
          alEliminar={() => {
            alCambiar((s) => eliminarSerie(s, enMenu.serie.id));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'plan' && enPlan && (
        <HojaPlan
          key={hoja.indice}
          titulo={hoja.en >= enPlan.series.length ? t.hojaPlan.titulo(enPlan.nombre) : t.hojaPlan.insertar(enPlan.nombre, hoja.en)}
          partida={hoja.partida}
          {...ficha(enPlan)}
          alAnadir={(series, plan) => {
            const ids = Array.from({ length: series }, () => crypto.randomUUID());
            alCambiar((s) => insertarSeries(s, hoja.indice, hoja.en, plan, ids));
            const otro = hoja.seguidas ? siguienteSinSeries(sesion, hoja.indice + 1) : null;
            if (otro === null) cerrar();
            else verPlan(otro, true);
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'quitar' && enQuitar && (
        <HojaQuitar
          nombre={enQuitar.nombre}
          hechas={enQuitar.series.filter((s) => s.estado === 'hecha').length}
          alQuitar={() => {
            alCambiar((s) => quitarEjercicio(s, hoja.indice));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}

// ---------- Una serie ----------

interface PropsFila {
  serie: SerieGym;
  numero: number;
  ejercicio: string;
  transicion: boolean;
  kgPlan: number | null;
  escrito: Escrito;
  /** Lo que se hizo la semana anterior en la misma serie: «5 × 90» o «–». */
  anterior: string;
  /** La casilla que tiene el teclado. */
  foco: Campo | null;
  /** Es la próxima por hacer. */
  siguiente: boolean;
  /** Es la que se viene a corregir desde Marcas. */
  senalada: boolean;
  alAbrirMenu: () => void;
  alTocar: (campo: Campo) => void;
  alPulsarCheck: () => void;
}

function Fila({ serie, numero, ejercicio, transicion, kgPlan, escrito, anterior, foco, siguiente, senalada, alAbrirMenu, alTocar, alPulsarCheck }: PropsFila) {
  const { estado } = serie;
  const cumple = cumplePlan(serie, kgPlan);
  let tono = '';
  if (estado === 'no_realizada') tono = ' no-realizada';
  else if (estado === 'hecha') tono = cumple === null ? ' hecha' : cumple ? ' hecha cumple' : ' hecha no-cumple';
  else if (siguiente) tono = ' siguiente';

  const formatear = (campo: Campo, n: number) => (campo === 'kg' ? formatearCifraKg(n) : formatearEntero(n));
  /** Lo hecho; si está pendiente, lo escrito (tal cual mientras se escribe) o lo del plan. */
  const valor = (campo: Campo): string => {
    if (estado === 'hecha') return serie[campo] === null ? t.sinPeso : formatear(campo, serie[campo]);
    const texto = escrito[campo];
    if (texto !== null && foco === campo) return texto;
    const n = texto === null ? visible(serie, escrito, kgPlan, campo) : valorDe(texto, campo);
    return n === null ? t.sinPeso : formatear(campo, n);
  };
  const casilla = (campo: Campo) => (
    <button
      class={`casilla serie-${campo}${foco === campo ? ' foco' : ''}${estado === 'hecha' || escrito[campo] !== null ? ' escrita' : ''}`}
      aria-label={t.valorAria(campo === 'kg' ? t.kgAria(numero) : t.repsAria(numero), valor(campo))}
      onClick={() => alTocar(campo)}
    >
      {valor(campo)}
    </button>
  );
  const check = { pendiente: t.confirmarAria, hecha: t.deshacerAria, no_realizada: t.recuperarAria }[estado];

  return (
    <div class={`serie${tono}${senalada ? ' senalada' : ''}`} data-serie={serie.id}>
      <div class="serie-fila">
        <button class="serie-numero" aria-label={t.menuAria(ejercicio, numero)} onClick={alAbrirMenu}>
          {formatearEntero(numero)}
        </button>
        <span class="serie-anterior">{anterior}</span>
        {estado === 'no_realizada' ? (
          <span class="serie-no">{es.estados.no_realizada}</span>
        ) : (
          <>
            {!transicion && casilla('kg')}
            {casilla('reps')}
          </>
        )}
        <button class="serie-check" aria-label={check(numero)} aria-pressed={estado === 'hecha'} onClick={alPulsarCheck}>
          {estado === 'no_realizada' ? '×' : '✓'}
        </button>
      </div>
      <div class="serie-debajo">
        <span>{estado === 'hecha' ? textoHecha(serie, kgPlan, transicion) : textoPlan(serie, kgPlan, transicion)}</span>
        {serie.es_test && estado === 'hecha' && <span class="serie-test">{t.test}</span>}
        <button aria-label={t.editarPlanAria(numero)} onClick={alAbrirMenu}>
          {t.editarPlan}
        </button>
      </div>
    </div>
  );
}
