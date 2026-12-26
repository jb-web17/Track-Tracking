// Pantalla Sesión (boceto/Sesion.dc.html): el panel del entreno, «Terminar
// entreno» y la pantalla final. Sirve para tres cosas (4.4.1):
// - el entreno en curso, en directo: cada cambio llega a `alCambiar`, que lo
//   autoguarda (sección 10), y la duración la cuenta el reloj;
// - un entreno añadido a posteriori: igual, pero sin reloj; la duración, la
//   fecha y la hora se escriben al terminar;
// - el modo edición de un entreno guardado (`edicion`): los cambios van a una
//   copia de trabajo que no se autoguarda; «Guardar cambios», «Descartar
//   cambios» y «Borrar entreno».
// La vista «Terminar» y cada hoja tienen su entrada en el historial: «atrás»
// las cierra (atras.ts). En modo edición con cambios sin guardar, «atrás» desde
// el panel pregunta «¿Salir sin guardar?».
import type { ComponentChildren } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { ResultadoTerminarEntreno } from '../../almacen/entreno';
import { normalizarNombre } from '../../dominio/catalogo';
import { hayCambios, hayCambiosFuera, type ResultadoEdicion } from '../../dominio/edicion';
import { esFechaValida, horaLocal, instanteLocal } from '../../dominio/fechas';
import { formatearEntero, formatearFechaMedia, formatearHace, formatearMinutos } from '../../dominio/formato';
import { eleccionesDePartida, testsSinMarca, type EleccionesTest } from '../../dominio/marcasDeTest';
import { prsDeGimnasio } from '../../dominio/pr';
import { semanaDeFecha } from '../../dominio/resumen';
import { seriesDeSesion } from '../../dominio/series';
import {
  cambiarDuracion,
  contarPendientes,
  errorDeMomento,
  esAPosteriori,
  moverInicio,
  progresoSeccion,
  progresoSesion,
  prsProvisionales,
  tituloDe,
  titulosUsados,
} from '../../dominio/sesion';
import type { Datos, Fecha, SeccionId, Sesion as TipoSesion } from '../../dominio/tipos';
import type { Capa } from '../atras';
import { Cifra, COLOR_SECCION, Hoja, useAtras, useHojas } from '../comunes';
import { leerHora, leerMinutos, lineaSemanaNueva, lineasRepercusion, valorHora, valorMinutos } from './edicion';
import { cuando, describirPR, escribirTitulo, estadoDeSeccion, minutosDe, resumenEjercicios, textoInicialTitulo, usarTitulo } from './logica';
import { Tests } from './Tests';

export type EstadoGuardado = 'guardado' | 'guardando' | 'error';

/** Lo que la pantalla necesita para editar un entreno guardado (4.4.1). */
export interface AccionesEdicion {
  /** La versión guardada: con ella se sabe si hay cambios sin guardar. */
  original: TipoSesion;
  /** Lo que haría guardar o borrar, sin escribir nada: para avisar antes (sección 7, regla 5). Las elecciones, solo al guardar. */
  preparar: (accion: 'guardar' | 'borrar', elecciones?: EleccionesTest) => ResultadoEdicion;
  guardar: (elecciones: EleccionesTest) => Promise<ResultadoEdicion>;
  borrar: () => Promise<ResultadoEdicion>;
  /**
   * «Atrás» quiso salir con cambios sin guardar y el navegador ya retrocedió:
   * se enseña «¿Salir sin guardar?» sin entrada en el historial.
   */
  preguntaSalir: boolean;
  alCerrarPregunta: () => void;
}

/** Una pantalla a la que se vuelve. */
export interface Destino {
  /** `null`: Inicio. */
  capa: Capa | null;
  /** Lo que dice el botón de la pantalla final: «Volver al entreno». */
  boton: string;
}

const A_INICIO: Destino = { capa: null, boton: es.sesion.fin.volverInicio };

interface Props {
  /** El entreno en curso o, en modo edición, la copia de trabajo; `null` cuando ya se guardó o se descartó. */
  sesion: TipoSesion | null;
  /** Solo en modo edición. */
  edicion?: AccionesEdicion | undefined;
  datos: Datos;
  hoy: Fecha;
  ahora: number;
  guardado: EstadoGuardado;
  alCambiar: (cambio: (s: TipoSesion) => TipoSesion) => void;
  alTerminar?: (elecciones: EleccionesTest) => Promise<ResultadoTerminarEntreno>;
  alDescartar?: () => Promise<void>;
  alAbrirSeccion: (tipo: SeccionId) => void;
  alAnadirEjercicio: () => void;
  /** La pantalla desde la que se abrió, si no fue Inicio: al acabar o salir se vuelve a ella (el entreno que se veía, o Marcas). */
  desde?: Destino | undefined;
  /** A dónde se vuelve si se borra: el entreno que se veía ya no está. */
  trasBorrar?: Destino | undefined;
  /** Se abre en «Terminar entreno», porque viene de Gimnasio: «atrás» vuelve allí, no al panel. */
  soloTerminar?: boolean | undefined;
  /** La barra de descanso, si está en marcha. */
  descanso?: ComponentChildren;
  /** «Mantener la pantalla encendida», si se puede. */
  opciones?: ComponentChildren;
}

type Fin =
  | { modo: 'guardado' | 'editado'; sesion: TipoSesion; prs: string[]; lineas: string[] }
  | { modo: 'descartado' }
  | { modo: 'borrado'; titulo: string; fecha: Fecha };

/** `salir`: «¿Salir sin guardar?» abierta con el enlace «Descartar cambios» (con entrada). La que abre «atrás» la decide App. */
type HojaSesion =
  | { tipo: 'titulo' | 'descartar' | 'salir' }
  | { tipo: 'borrar'; lineas: string[] }
  | { tipo: 'confirmar'; lineas: string[]; elecciones: EleccionesTest };

export function Sesion(props: Props) {
  const { sesion, datos, hoy, ahora, edicion } = props;
  const [vista, setVista] = useState<'panel' | 'terminar' | 'tests'>(props.soloTerminar ? 'terminar' : 'panel');
  const hojas = useHojas<HojaSesion>();
  const { hoja } = hojas;
  const [fin, setFin] = useState<Fin | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const atras = useAtras();
  const capaVista = useRef<Capa>({ alQuitar: () => setVista('panel') });
  const capaTests = useRef<Capa>({ alQuitar: () => setVista('terminar') });
  /** Lo que se ha cambiado en «Tus tests», por el `id` de cada test: se conserva si se vuelve atrás. */
  const [elegidas, setElegidas] = useState<EleccionesTest>({});

  /** Sale del entreno de una vez, a la pantalla desde la que se abrió o, si se ha borrado, a la de antes. */
  const destino = (fin?.modo === 'borrado' ? props.trasBorrar : props.desde) ?? A_INICIO;
  const salir = (opciones?: { sinPreguntar?: boolean }) => (destino.capa ? atras.volverA(destino.capa, opciones) : atras.volverAlInicio(opciones));

  const cambiada = edicion && sesion ? hayCambios(edicion.original, sesion) : false;
  /** «¿Salir sin guardar?» abierta por «atrás»: el historial ya está en la entrada de debajo. */
  const preguntaSinEntrada = edicion?.preguntaSalir ?? false;

  /** La pantalla final ocupa la entrada de arriba; «atrás» o su botón salen del entreno de una vez. */
  const acabar = (f: Fin) => {
    hojas.cambiar(null);
    setFin(f);
    atras.finalizar({ alQuitar: () => setFin(null) }, ((f.modo === 'borrado' ? props.trasBorrar : props.desde) ?? A_INICIO).capa);
  };

  if (fin) return <PantallaFin fin={fin} datos={datos} volverA={destino.boton} alVolver={() => salir()} />;
  if (!sesion) return null;

  const enDirecto = !edicion && !esAPosteriori(sesion);
  const minutos = minutosDe(sesion, ahora, enDirecto);
  const cerrarHoja = hojas.cerrar;
  const abrirTitulo = () => hojas.abrir({ tipo: 'titulo' });
  /** Elegir un título de la lista o pulsar «Usar»: se pone y se cierra la hoja. */
  const elegirTitulo = (titulo: string) => {
    props.alCambiar((s) => ({ ...s, titulo }));
    hojas.cerrar();
  };
  /** Lo escrito en «Título nuevo» pasa al entreno tal cual, sin esperar a «Usar». */
  const escribirTituloNuevo = (texto: string) => props.alCambiar((s) => ({ ...s, titulo: texto }));
  /** «Salir sin guardar». */
  const salirSinGuardar = () => {
    if (preguntaSinEntrada) atras.soltar(); // no apila nada
    else salir({ sinPreguntar: true });
  };
  /** «Seguir editando» (también Esc y el velo). Si «atrás» ya quitó la entrada, este toque la vuelve a apilar. */
  const seguirEditando = () => {
    if (preguntaSinEntrada) {
      atras.reponer();
      edicion?.alCerrarPregunta();
    } else hojas.cerrar();
  };
  /** «Descartar este entreno» o, en modo edición, «Descartar cambios». */
  const pedirDescartar = () => {
    if (!edicion) hojas.abrir({ tipo: 'descartar' });
    else if (cambiada) hojas.abrir({ tipo: 'salir' });
    else salir();
  };

  /** Un error se enseña en «Terminar»: si había una hoja encima, se cierra. */
  const fallar = (mensaje: string) => {
    hojas.cerrar();
    setError(mensaje);
  };

  /** Los tests por decidir (4.6). Un entreno guardado que no se ha tocado no pregunta nada. */
  const tests = vista === 'panel' || (edicion && !cambiada) ? [] : testsSinMarca(sesion, datos);
  const elecciones: EleccionesTest = { ...eleccionesDePartida(tests), ...elegidas };
  /** «Guardar entreno» y «Guardar cambios» o, si hay tests, «Siguiente». */
  const pedirGuardar = () => {
    if (edicion && !cambiada) return salir();
    if (tests.length === 0) return guardar({});
    setError(null);
    setVista('tests');
    atras.abrir(capaTests.current);
  };
  const guardar = (elecciones: EleccionesTest) => void (edicion ? guardarEdicion(elecciones, false) : terminar(elecciones));

  const terminar = async (elecciones: EleccionesTest) => {
    if (!props.alTerminar) return;
    setError(null);
    setOcupado(true);
    const r = await props.alTerminar(elecciones);
    setOcupado(false);
    if (!r.ok) return fallar(r.error);
    acabar({ modo: 'guardado', sesion: r.sesion, prs: r.prsDeLaSesion, lineas: soloTextos([lineaSemanaNueva(r.semanaNueva)]) });
  };

  /** «Guardar cambios»: si cambia algo fuera del entreno, se enseña y se pide confirmación (sección 7, regla 5). */
  const guardarEdicion = async (elecciones: EleccionesTest, confirmado: boolean) => {
    if (!edicion) return;
    setError(null);
    if (!confirmado) {
      const previa = edicion.preparar('guardar', elecciones);
      if (!previa.ok) return fallar(previa.error);
      if (hayCambiosFuera(previa.repercusion)) {
        const confirmar: HojaSesion = { tipo: 'confirmar', lineas: lineasRepercusion(previa.repercusion, datos), elecciones };
        return hojas.abrir(confirmar);
      }
    }
    // La hoja «Sí, guardar» sigue a la vista mientras se escribe; si falla, se cierra y se ve el error.
    setOcupado(true);
    const r = await edicion.guardar(elecciones);
    setOcupado(false);
    if (!r.ok) return fallar(r.error);
    const prs = r.sesion ? seriesDeSesion(r.sesion).filter((c) => c.serie.pr).map((c) => c.serie.id) : [];
    acabar({ modo: 'editado', sesion: r.sesion ?? sesion, prs, lineas: soloTextos([lineaSemanaNueva(r.repercusion.semanaNueva)]) });
  };

  const pedirBorrar = () => {
    if (!edicion) return;
    const previa = edicion.preparar('borrar');
    hojas.abrir({ tipo: 'borrar', lineas: previa.ok ? lineasRepercusion(previa.repercusion, datos) : [] });
  };

  const borrar = async () => {
    if (!edicion) return;
    const { titulo, fecha } = edicion.original;
    setError(null);
    setOcupado(true);
    const r = await edicion.borrar();
    setOcupado(false);
    if (!r.ok) return fallar(r.error);
    acabar({ modo: 'borrado', titulo, fecha });
  };

  const descartar = async () => {
    setOcupado(true);
    await props.alDescartar?.();
    setOcupado(false);
    acabar({ modo: 'descartado' });
  };

  return (
    <>
      {vista === 'panel' ? (
        <Panel
          {...props}
          sesion={sesion}
          minutos={minutos}
          enDirecto={enDirecto}
          cambiada={cambiada}
          alVolver={() => atras.atras()}
          alElegirTitulo={abrirTitulo}
          alIrATerminar={() => {
            setVista('terminar');
            atras.abrir(capaVista.current);
          }}
        />
      ) : vista === 'tests' ? (
        <Tests
          sesion={sesion}
          datos={datos}
          deHoy={sesion.fecha === hoy}
          tests={tests}
          elecciones={elecciones}
          alElegir={(id, e) => setElegidas((x) => ({ ...x, [id]: e }))}
          boton={edicion ? es.edicion.guardarCambios : es.sesion.guardar}
          ocupado={ocupado}
          error={error}
          alGuardar={() => guardar(elecciones)}
          alVolver={() => atras.atras()}
        />
      ) : (
        <Terminar
          {...props}
          conTests={tests.length > 0}
          sesion={sesion}
          minutos={minutos}
          enDirecto={enDirecto}
          ocupado={ocupado}
          error={error}
          alSeguir={() => atras.atras()}
          alElegirTitulo={abrirTitulo}
          alPedirDescartar={pedirDescartar}
          alPedirBorrar={pedirBorrar}
          alGuardar={pedirGuardar}
        />
      )}

      {hoja?.tipo === 'titulo' && (
        <HojaTitulo actual={tituloDe(sesion)} sesiones={datos.sesiones} hoy={hoy} alElegir={elegirTitulo} alEscribir={escribirTituloNuevo} alCerrar={cerrarHoja} />
      )}

      {hoja?.tipo === 'descartar' && (
        <Hoja titulo={es.sesion.hojaDescartar.titulo} sub={es.sesion.hojaDescartar.aviso(progresoSesion(sesion).hechas)} alCerrar={cerrarHoja} sinCruz>
          <button class="boton boton-peligro" disabled={ocupado} onClick={() => void descartar()}>
            {es.sesion.hojaDescartar.boton}
          </button>
          <button class="boton boton-borde" disabled={ocupado} onClick={cerrarHoja}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}

      {(hoja?.tipo === 'salir' || preguntaSinEntrada) && edicion && (
        <Hoja titulo={es.edicion.hojaSalir.titulo} sub={es.edicion.hojaSalir.sub} alCerrar={seguirEditando} sinCruz>
          <button class="boton boton-peligro" onClick={salirSinGuardar}>
            {es.edicion.hojaSalir.salir}
          </button>
          <button class="boton boton-borde" onClick={seguirEditando}>
            {es.edicion.hojaSalir.seguir}
          </button>
        </Hoja>
      )}

      {hoja?.tipo === 'borrar' && edicion && (
        <Hoja
          titulo={es.edicion.hojaBorrar.titulo}
          sub={es.edicion.hojaBorrar.sub(edicion.original.titulo, formatearFechaMedia(edicion.original.fecha))}
          alCerrar={cerrarHoja}
          sinCruz
          peligro
        >
          {hoja.lineas.map((l) => (
            <p key={l} class="hoja-texto">
              {l}
            </p>
          ))}
          <button class="boton boton-peligro" disabled={ocupado} onClick={() => void borrar()}>
            {es.edicion.hojaBorrar.boton}
          </button>
          <button class="boton boton-borde" disabled={ocupado} onClick={cerrarHoja}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}

      {hoja?.tipo === 'confirmar' && (
        <Hoja titulo={es.edicion.hojaConfirmar.titulo} sub={es.edicion.hojaConfirmar.sub} alCerrar={cerrarHoja} sinCruz>
          {hoja.lineas.map((l) => (
            <p key={l} class="hoja-texto">
              {l}
            </p>
          ))}
          <button class="boton boton-acento" disabled={ocupado} onClick={() => void guardarEdicion(hoja.elecciones, true)}>
            {es.edicion.hojaConfirmar.guardar}
          </button>
          <button class="boton boton-borde" disabled={ocupado} onClick={cerrarHoja}>
            {es.edicion.hojaConfirmar.volver}
          </button>
        </Hoja>
      )}
    </>
  );
}

const soloTextos = (l: (string | null)[]): string[] => l.filter((x): x is string => x !== null);

// ---------- Panel del entreno ----------

interface PropsPanel extends Props {
  sesion: TipoSesion;
  minutos: number | null;
  enDirecto: boolean;
  cambiada: boolean;
  alVolver: () => void;
  alElegirTitulo: () => void;
  alIrATerminar: () => void;
}

function Panel(p: PropsPanel) {
  const { sesion, datos, hoy, guardado, minutos, enDirecto, edicion, alCambiar, alAbrirSeccion, alAnadirEjercicio } = p;
  const total = progresoSesion(sesion);
  const prs = useMemo(() => prsProvisionales(datos.sesiones, datos.referencias, sesion), [datos, sesion]);
  const titulo = tituloDe(sesion);
  const nombre = edicion ? es.edicion.titulo : !enDirecto ? es.edicion.entrenoPasado : sesion.fecha === hoy ? es.sesion.entrenoDeHoy : es.sesion.entrenoEnCurso;

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={es.sesion.volverInicio} onClick={p.alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{nombre}</div>
          <div class="sesion-sub">
            <span>{cuando(sesion, enDirecto)} ·</span>
            <button
              class="chip-test"
              aria-pressed={sesion.es_dia_test}
              aria-label={es.sesion.diaTestAria}
              onClick={() => alCambiar((s) => ({ ...s, es_dia_test: !s.es_dia_test }))}
            >
              {sesion.es_dia_test ? es.sesion.diaTestActivo : es.sesion.diaTest}
            </button>
          </div>
        </div>
      </div>

      <div class="sesion-titulo-fila">
        <button class={`chip-titulo${titulo ? '' : ' vacio'}`} onClick={p.alElegirTitulo}>
          {titulo ? es.sesion.editarTitulo(titulo) : es.sesion.elegirTitulo}
        </button>
        {edicion ? (
          p.cambiada && (
            <span class="estado-guardado sin-guardar" role="status">
              ● {es.edicion.sinGuardar}
            </span>
          )
        ) : (
          <span class={`estado-guardado${guardado === 'error' ? ' error' : ''}`} role="status">
            ● {es.sesion.guardado[guardado]}
          </span>
        )}
      </div>

      <div class="sesion-cifras">
        <Cifra nombre={es.sesion.duracion} valor={minutos === null ? es.edicion.sinDuracion : formatearMinutos(minutos)} color={enDirecto ? 'var(--acento)' : undefined} />
        <Cifra nombre={es.sesion.hecho} valor={`${formatearEntero(total.hechas)} / ${formatearEntero(total.total)}`} />
        <Cifra nombre={es.sesion.pr} valor={formatearEntero(prs.length)} color={prs.length > 0 ? 'var(--acento-oscuro)' : undefined} />
      </div>

      <div class="desplazable sesion-lista">
        {sesion.es_dia_test && (
          <div class="banner-test">
            <strong>{es.sesion.bannerTestNegrita}</strong> {es.sesion.bannerTest}
          </div>
        )}

        {sesion.secciones.map((sec) => {
          const pr = progresoSeccion(sec);
          const estado = estadoDeSeccion(sec);
          const color = COLOR_SECCION[sec.tipo];
          return (
            <button
              key={sec.tipo}
              class="tarjeta-seccion"
              style={estado === 'en_curso' ? { borderColor: color } : undefined}
              onClick={() => alAbrirSeccion(sec.tipo)}
            >
              <span class="tarjeta-seccion-fila">
                <span class="punto" style={{ background: color, width: '10px', height: '10px' }} />
                <span class="tarjeta-seccion-nombre">{es.secciones[sec.tipo]}</span>
                <span class={`estado-seccion ${estado}`}>{es.sesion.estadoSeccion[estado]}</span>
                <span style={{ color: '#B4B2A9', fontSize: '18px', lineHeight: 1 }} aria-hidden="true">
                  ›
                </span>
              </span>
              <span class="tarjeta-seccion-ejercicios">{resumenEjercicios(sec)}</span>
              <span class="tarjeta-seccion-fila">
                <span class="barra-fina">
                  <span style={{ width: `${pr.total ? Math.round((pr.hechas / pr.total) * 100) : 0}%`, background: color }} />
                </span>
                <span class="tarjeta-seccion-cuenta">{es.sesion.contador(pr.hechas, pr.total, sec.tipo)}</span>
              </span>
            </button>
          );
        })}

        {sesion.secciones.length === 0 && (
          <div class="vacia">
            <span class="vacia-titulo">{es.sesion.vacia}</span>
            <span class="vacia-texto">{es.sesion.vaciaSub}</span>
          </div>
        )}

        {p.opciones}
      </div>

      {p.descanso}
      <div class="pie">
        <button class="boton boton-borde" onClick={alAnadirEjercicio}>
          {es.sesion.anadirEjercicio}
        </button>
        <button class="boton boton-acento" onClick={p.alIrATerminar}>
          {edicion ? es.edicion.terminarEdicion : es.sesion.terminar}
        </button>
      </div>
    </div>
  );
}

// ---------- Terminar entreno / guardar cambios ----------

interface PropsTerminar extends Props {
  sesion: TipoSesion;
  minutos: number | null;
  enDirecto: boolean;
  ocupado: boolean;
  error: string | null;
  alSeguir: () => void;
  alElegirTitulo: () => void;
  alPedirDescartar: () => void;
  alPedirBorrar: () => void;
  /** Antes de guardar queda «Tus tests». */
  conTests: boolean;
  alGuardar: () => void;
}

function Terminar(p: PropsTerminar) {
  const { sesion, minutos, enDirecto, edicion, hoy, ahora, alCambiar } = p;
  // El texto del campo de duración, tal cual se escribe; se guarda solo si vale.
  const [textoDuracion, setTextoDuracion] = useState(() => valorMinutos(sesion.duracion_s));
  const pendientes = contarPendientes(sesion);
  const titulo = tituloDe(sesion);
  const duracionMal = !enDirecto && leerMinutos(textoDuracion) === undefined;
  const momentoMal = enDirecto ? null : errorDeMomento(sesion.fecha, sesion.inicio_ms, ahora);
  const donde = sesion.secciones
    .map((sec) => ({ sec, pr: progresoSeccion(sec) }))
    .filter(({ pr }) => pr.total > pr.hechas)
    .map(({ sec, pr }) => es.sesion.pendientesDeSeccion(es.secciones[sec.tipo], pr.total - pr.hechas));
  // Sin el tipo de semana: una semana tiene muchos entrenos y no es un tipo de sesión.
  const partesCabecera = [cuando(sesion, enDirecto), minutos === null ? es.edicion.sinDuracion : formatearMinutos(minutos)];

  const cambiarFecha = (fecha: string) => {
    if (!esFechaValida(fecha)) return;
    alCambiar((s) => {
      const { horas, minutos: mm } = horaLocal(s.inicio_ms);
      return moverInicio(s, fecha, instanteLocal(fecha, horas, mm));
    });
  };
  const cambiarHora = (texto: string) => {
    const h = leerHora(texto);
    if (h) alCambiar((s) => moverInicio(s, s.fecha, instanteLocal(s.fecha, h.horas, h.minutos)));
  };
  const cambiarTextoDuracion = (texto: string) => {
    setTextoDuracion(texto);
    const d = leerMinutos(texto);
    if (d !== undefined) alCambiar((s) => cambiarDuracion(s, d));
  };

  return (
    <div class="pantalla">
      <div class="sesion-cabecera" style={{ paddingBottom: '10px' }}>
        <button class="boton-volver" aria-label={es.sesion.seguirEntrenando} onClick={p.alSeguir}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{edicion ? es.edicion.terminarEdicion : es.sesion.terminar}</div>
          <div class="sesion-sub">{es.sesion.cabeceraTerminar(partesCabecera)}</div>
        </div>
      </div>

      <div class="desplazable terminar-lista">
        {pendientes > 0 && (
          <div class="aviso-pendientes">
            <strong>{es.sesion.quedanPendientes(pendientes)}</strong>
            <span>
              {es.sesion.avisoPendientes} {donde.length > 0 && es.sesion.pendientesEn(donde.join(', '))}
            </span>
          </div>
        )}

        <div class="campo">
          <span class="campo-nombre">{es.sesion.tituloSesion}</span>
          <button class={`campo-titulo${titulo ? '' : ' vacio'}`} onClick={p.alElegirTitulo}>
            <span>{titulo || es.sesion.elegirTituloCampo}</span>
            <span style={{ color: 'var(--apagado)', fontSize: '18px' }} aria-hidden="true">
              ›
            </span>
          </button>
          <span class="campo-ayuda">{es.sesion.ayudaTitulo}</span>
        </div>

        {/* Fecha, hora y duración: en un entreno añadido a posteriori y al editar uno guardado (4.4.1). */}
        {!enDirecto && (
          <>
            <div class="campos-fila">
              <label class="campo">
                <span class="campo-nombre">{es.edicion.fecha}</span>
                <input class="entrada" type="date" max={hoy} value={sesion.fecha} onChange={(e) => cambiarFecha((e.target as HTMLInputElement).value)} />
              </label>
              <label class="campo">
                <span class="campo-nombre">{es.edicion.hora}</span>
                <input class="entrada" type="time" value={valorHora(sesion.inicio_ms)} onChange={(e) => cambiarHora((e.target as HTMLInputElement).value)} />
              </label>
            </div>
            {momentoMal && (
              <span class="error-texto" role="alert">
                {momentoMal}
              </span>
            )}
            <label class="campo">
              <span class="campo-nombre">
                {es.edicion.duracion} <span class="campo-opcional">{es.sesion.opcional}</span>
              </span>
              <span class="campo-con-unidad">
                <input
                  class={`entrada${duracionMal ? ' aviso' : ''}`}
                  type="text"
                  inputMode="numeric"
                  value={textoDuracion}
                  onInput={(e) => cambiarTextoDuracion((e.target as HTMLInputElement).value)}
                />
                <span>{es.edicion.minutos}</span>
              </span>
              <span class={duracionMal ? 'error-texto' : 'campo-ayuda'}>{duracionMal ? es.edicion.duracionNoValida : es.edicion.duracionAyuda}</span>
            </label>
          </>
        )}

        <label class="campo">
          <span class="campo-nombre">
            {es.sesion.comentario} <span class="campo-opcional">{es.sesion.opcional}</span>
          </span>
          <textarea
            class="area-texto"
            rows={3}
            value={sesion.comentario}
            placeholder={es.sesion.comentarioEjemplo}
            onInput={(e) => {
              const comentario = (e.target as HTMLTextAreaElement).value;
              alCambiar((s) => ({ ...s, comentario }));
            }}
          />
        </label>

        <div class="campo" style={{ gap: '8px' }}>
          <span class="campo-nombre">
            {es.sesion.esfuerzo} <span class="campo-opcional">{es.sesion.rpeOpcional}</span>
          </span>
          <div class="rpe">
            {es.sesion.rpeNotas.map((_, i) => {
              const n = i + 1;
              return (
                <button key={n} aria-pressed={sesion.rpe === n} onClick={() => alCambiar((s) => ({ ...s, rpe: s.rpe === n ? null : n }))}>
                  {formatearEntero(n)}
                </button>
              );
            })}
          </div>
          <span class="campo-ayuda">{sesion.rpe ? es.sesion.rpeElegido(sesion.rpe, es.sesion.rpeNotas[sesion.rpe - 1] ?? '') : es.sesion.rpeAyuda}</span>
        </div>

        {edicion ? (
          <div class="terminar-enlaces">
            <button class="boton-texto" onClick={p.alPedirDescartar}>
              {es.edicion.descartarCambios}
            </button>
            <button class="enlace-peligro" onClick={p.alPedirBorrar}>
              {es.edicion.borrar}
            </button>
          </div>
        ) : (
          <button class="enlace-peligro" onClick={p.alPedirDescartar}>
            {es.sesion.descartar}
          </button>
        )}
      </div>

      <div class="pie pie-columna">
        {!titulo && <span class="pista">{es.sesion.pistaTitulo}</span>}
        {p.error && (
          <span class="error-texto" role="alert">
            {p.error}
          </span>
        )}
        <button
          class="boton boton-acento"
          style={{ fontSize: '15px' }}
          disabled={!titulo || p.ocupado || duracionMal || momentoMal !== null}
          onClick={p.alGuardar}
        >
          {p.ocupado ? es.sesion.guardandoEntreno : p.conTests ? es.sesion.tests.siguiente : edicion ? es.edicion.guardarCambios : es.sesion.guardar}
        </button>
      </div>
    </div>
  );
}

// ---------- Título de la sesión ----------

interface PropsHojaTitulo {
  actual: string;
  sesiones: readonly TipoSesion[];
  hoy: Fecha;
  /** Un título de la lista o «Usar»: se pone y se cierra la hoja. */
  alElegir: (titulo: string) => void;
  /** Cada letra escrita en «Título nuevo»: el título pasa a ser ese texto, tal cual. */
  alEscribir: (texto: string) => void;
  alCerrar: () => void;
}

/**
 * Títulos ya usados (para comparar sesiones) o uno nuevo. Lo escrito se queda
 * aunque la hoja se cierre con «atrás», la ✕ o el velo. Uno casi igual a otro
 * usado solo avisa: se cambia por ese al pulsar «Usar» (decisión 11).
 */
function HojaTitulo({ actual, sesiones, hoy, alElegir, alEscribir, alCerrar }: PropsHojaTitulo) {
  const titulos = useMemo(() => titulosUsados(sesiones), [sesiones]);
  const [nuevo, setNuevo] = useState(() => textoInicialTitulo(titulos, actual));
  const parecido = escribirTitulo(titulos, nuevo).aviso;
  const valido = normalizarNombre(nuevo).length >= 2;
  const usar = () => {
    if (valido) alElegir(usarTitulo(titulos, nuevo));
  };
  const escribir = (texto: string) => {
    setNuevo(texto);
    alEscribir(escribirTitulo(titulos, texto).titulo);
  };

  return (
    <Hoja titulo={es.sesion.hojaTitulo.titulo} sub={titulos.length > 0 ? es.sesion.hojaTitulo.ayuda : undefined} alCerrar={alCerrar}>
      {titulos.map((t) => (
        <button key={t.titulo} class="opcion" aria-pressed={t.titulo === actual} onClick={() => alElegir(t.titulo)}>
          <span style={{ fontWeight: 600 }}>{t.titulo}</span>
          <span class="opcion-nota">{formatearHace(t.fecha, hoy)}</span>
        </button>
      ))}
      <div class="titulo-nuevo" style={titulos.length === 0 ? { borderTop: 'none', paddingTop: 0 } : undefined}>
        <span style={{ fontSize: '12.5px', fontWeight: 700 }}>{es.sesion.hojaTitulo.nuevo}</span>
        <form
          class="titulo-nuevo-fila"
          onSubmit={(e) => {
            e.preventDefault();
            usar();
          }}
        >
          <input
            class={`entrada${parecido ? ' aviso' : ''}`}
            value={nuevo}
            placeholder={es.sesion.hojaTitulo.ejemplo}
            aria-label={es.sesion.hojaTitulo.nuevo}
            onInput={(e) => escribir((e.target as HTMLInputElement).value)}
          />
          <button class="boton-usar" type="submit" disabled={!valido}>
            {es.sesion.hojaTitulo.usar}
          </button>
        </form>
        {parecido && <span class="titulo-nuevo-aviso">{es.sesion.hojaTitulo.yaExiste(parecido)}</span>}
      </div>
    </Hoja>
  );
}

// ---------- Fin ----------

function PantallaFin({ fin, datos, volverA, alVolver }: { fin: Fin; datos: Datos; volverA: string; alVolver: () => void }) {
  const volver = (
    <button class="boton boton-borde" style={{ padding: '13px 26px' }} onClick={alVolver}>
      {volverA}
    </button>
  );
  if (fin.modo === 'descartado' || fin.modo === 'borrado') {
    return (
      <div class="pantalla">
        <div class="centro">
          <span class="fin-icono descartado" aria-hidden="true">
            ×
          </span>
          <span class="fin-titulo">{fin.modo === 'borrado' ? es.edicion.fin.borrado : es.sesion.fin.descartado}</span>
          <span class="fin-sub">{fin.modo === 'borrado' ? es.edicion.fin.subBorrado(fin.titulo, formatearFechaMedia(fin.fecha)) : es.sesion.fin.subDescartado}</span>
          {volver}
        </div>
      </div>
    );
  }
  const { sesion, prs } = fin;
  const duracion = sesion.duracion_s === null ? es.edicion.sinDuracion : formatearMinutos(Math.round(sesion.duracion_s / 60));
  const conSemana = semanaDeFecha(datos.semanas, sesion.fecha) !== null;
  const deGimnasio = prsDeGimnasio(datos.sesiones, datos.referencias);
  const lista = seriesDeSesion(sesion)
    .filter((c) => prs.includes(c.serie.id))
    .map((c) => ({ id: c.serie.id, ...describirPR(c, datos.ejercicios, deGimnasio.get(c.serie.id)) }));
  let sub: string;
  if (fin.modo === 'editado') sub = es.edicion.fin.sub(sesion.titulo, formatearFechaMedia(sesion.fecha));
  else sub = conSemana ? es.sesion.fin.subGuardado(sesion.titulo, duracion) : es.sesion.fin.subSinSemana(sesion.titulo, duracion);
  return (
    <div class="pantalla">
      <div class="centro">
        <span class="fin-icono" aria-hidden="true">
          ✓
        </span>
        <span class="fin-titulo">{fin.modo === 'editado' ? es.edicion.fin.guardado : es.sesion.fin.guardado}</span>
        <span class="fin-sub">{sub}</span>
        {fin.lineas.map((l) => (
          <span key={l} class="fin-sub">
            {l}
          </span>
        ))}
        {fin.modo === 'guardado' && lista.length > 0 && (
          <div class="fin-prs">
            {lista.map((pr) => (
              <span key={pr.id}>
                <strong>{es.sesion.fin.pr(pr.insignia)}</strong> <span style={{ fontWeight: 600 }}>{pr.ejercicio}</span> · {pr.detalle}
              </span>
            ))}
          </div>
        )}
        {volver}
      </div>
    </div>
  );
}
