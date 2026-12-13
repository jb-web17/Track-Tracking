// Pantalla Sesión (boceto/Sesion.dc.html): el panel del entreno, «Terminar
// entreno» y la pantalla final. Sirve para tres cosas (4.4.1):
// - el entreno en curso, en directo: cada cambio llega a `alCambiar`, que lo
//   autoguarda (sección 10), y la duración la cuenta el reloj;
// - un entreno añadido a posteriori: igual, pero sin reloj; la duración, la
//   fecha y la hora se escriben al terminar;
// - el modo edición de un entreno guardado (`edicion`): los cambios van a una
//   copia de trabajo que no se autoguarda; «Guardar cambios», «Descartar
//   cambios» y «Borrar entreno».
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { ResultadoTerminarEntreno } from '../../almacen/entreno';
import { normalizarNombre } from '../../dominio/catalogo';
import { hayCambios, hayCambiosFuera, type ResultadoEdicion } from '../../dominio/edicion';
import { esFechaValida, horaLocal, instanteLocal } from '../../dominio/fechas';
import { formatearEntero, formatearFechaMedia, formatearHace, formatearHora, formatearMinutos, mayusculaInicial } from '../../dominio/formato';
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
  tituloParecido,
  titulosUsados,
} from '../../dominio/sesion';
import type { Datos, Fecha, SeccionId, Sesion as TipoSesion } from '../../dominio/tipos';
import { COLOR_SECCION, Hoja } from '../comunes';
import { leerHora, leerMinutos, lineaSemanaNueva, lineasRepercusion, valorHora, valorMinutos } from './edicion';
import { describirPR, estadoDeProgreso, resumenEjercicios } from './logica';

export type EstadoGuardado = 'guardado' | 'guardando' | 'error';

/** Lo que la pantalla necesita para editar un entreno guardado (4.4.1). */
export interface AccionesEdicion {
  /** La versión guardada: con ella se sabe si hay cambios sin guardar. */
  original: TipoSesion;
  /** Lo que haría guardar o borrar, sin escribir nada: para avisar antes (sección 7, regla 5). */
  preparar: (accion: 'guardar' | 'borrar') => ResultadoEdicion;
  guardar: () => Promise<ResultadoEdicion>;
  borrar: () => Promise<ResultadoEdicion>;
  /** Tira la copia de trabajo y vuelve al inicio. */
  salir: () => void;
}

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
  alTerminar?: () => Promise<ResultadoTerminarEntreno>;
  alDescartar?: () => Promise<void>;
  alVolverInicio: () => void;
  alAbrirSeccion: (tipo: SeccionId) => void;
  alAnadirEjercicio: () => void;
}

type Fin =
  | { modo: 'guardado' | 'editado'; sesion: TipoSesion; prs: string[]; lineas: string[] }
  | { modo: 'descartado' }
  | { modo: 'borrado'; titulo: string; fecha: Fecha };

type HojaSesion = null | { tipo: 'titulo' | 'descartar' | 'salir' } | { tipo: 'borrar' | 'confirmar'; lineas: string[] };

/** Minutos que enseña la cifra «Duración»: en directo, el reloj; si no, la duración escrita (o `null`, «—»). */
function minutosDe(sesion: TipoSesion, ahora: number, conReloj: boolean): number | null {
  if (conReloj) return Math.max(0, Math.floor((ahora - sesion.inicio_ms) / 60_000));
  return sesion.duracion_s === null ? null : Math.round(sesion.duracion_s / 60);
}

export function Sesion(props: Props) {
  const { sesion, datos, hoy, ahora, edicion } = props;
  const [vista, setVista] = useState<'panel' | 'terminar'>('panel');
  const [hoja, setHoja] = useState<HojaSesion>(null);
  const [fin, setFin] = useState<Fin | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (fin) return <PantallaFin fin={fin} datos={datos} alVolverInicio={props.alVolverInicio} />;
  if (!sesion) return null;

  const enDirecto = !edicion && !esAPosteriori(sesion);
  const minutos = minutosDe(sesion, ahora, enDirecto);
  const cambiada = edicion ? hayCambios(edicion.original, sesion) : false;
  const cerrarHoja = () => setHoja(null);
  const cambiarTitulo = (titulo: string) => {
    props.alCambiar((s) => ({ ...s, titulo }));
    setHoja(null);
  };
  /** Salir de la pantalla: en modo edición, con cambios sin guardar, se pregunta antes. */
  const volver = () => {
    if (!edicion) props.alVolverInicio();
    else if (cambiada) setHoja({ tipo: 'salir' });
    else edicion.salir();
  };

  const terminar = async () => {
    if (!props.alTerminar) return;
    setError(null);
    setOcupado(true);
    const r = await props.alTerminar();
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    setFin({ modo: 'guardado', sesion: r.sesion, prs: r.prsDeLaSesion, lineas: soloTextos([lineaSemanaNueva(r.semanaNueva)]) });
  };

  /** «Guardar cambios»: si cambia algo fuera del entreno, se enseña y se pide confirmación (sección 7, regla 5). */
  const guardarEdicion = async (confirmado: boolean) => {
    if (!edicion) return;
    if (!cambiada) return edicion.salir();
    setError(null);
    if (!confirmado) {
      const previa = edicion.preparar('guardar');
      if (!previa.ok) return setError(previa.error);
      if (hayCambiosFuera(previa.repercusion)) return setHoja({ tipo: 'confirmar', lineas: lineasRepercusion(previa.repercusion, datos) });
    }
    setHoja(null);
    setOcupado(true);
    const r = await edicion.guardar();
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    const prs = r.sesion ? seriesDeSesion(r.sesion).filter((c) => c.serie.pr).map((c) => c.serie.id) : [];
    setFin({ modo: 'editado', sesion: r.sesion ?? sesion, prs, lineas: soloTextos([lineaSemanaNueva(r.repercusion.semanaNueva)]) });
  };

  const pedirBorrar = () => {
    if (!edicion) return;
    const previa = edicion.preparar('borrar');
    setHoja({ tipo: 'borrar', lineas: previa.ok ? lineasRepercusion(previa.repercusion, datos) : [] });
  };

  const borrar = async () => {
    if (!edicion) return;
    const { titulo, fecha } = edicion.original;
    setHoja(null);
    setError(null);
    setOcupado(true);
    const r = await edicion.borrar();
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    setFin({ modo: 'borrado', titulo, fecha });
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
          alVolver={volver}
          alElegirTitulo={() => setHoja({ tipo: 'titulo' })}
          alIrATerminar={() => setVista('terminar')}
        />
      ) : (
        <Terminar
          {...props}
          sesion={sesion}
          minutos={minutos}
          enDirecto={enDirecto}
          ocupado={ocupado}
          error={error}
          alSeguir={() => setVista('panel')}
          alElegirTitulo={() => setHoja({ tipo: 'titulo' })}
          alPedirDescartar={() => (edicion ? volver() : setHoja({ tipo: 'descartar' }))}
          alPedirBorrar={pedirBorrar}
          alGuardar={() => void (edicion ? guardarEdicion(false) : terminar())}
        />
      )}

      {hoja?.tipo === 'titulo' && <HojaTitulo actual={sesion.titulo} sesiones={datos.sesiones} hoy={hoy} alElegir={cambiarTitulo} alCerrar={cerrarHoja} />}

      {hoja?.tipo === 'descartar' && (
        <Hoja titulo={es.sesion.hojaDescartar.titulo} sub={es.sesion.hojaDescartar.aviso(progresoSesion(sesion).hechas)} alCerrar={cerrarHoja} sinCruz>
          <button
            class="boton boton-peligro"
            onClick={async () => {
              setHoja(null);
              await props.alDescartar?.();
              setFin({ modo: 'descartado' });
            }}
          >
            {es.sesion.hojaDescartar.boton}
          </button>
          <button class="boton boton-borde" onClick={cerrarHoja}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}

      {hoja?.tipo === 'salir' && edicion && (
        <Hoja titulo={es.edicion.hojaSalir.titulo} sub={es.edicion.hojaSalir.sub} alCerrar={cerrarHoja} sinCruz>
          <button class="boton boton-peligro" onClick={edicion.salir}>
            {es.edicion.hojaSalir.descartar}
          </button>
          <button class="boton boton-borde" onClick={cerrarHoja}>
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
          <button class="boton boton-peligro" onClick={() => void borrar()}>
            {es.edicion.hojaBorrar.boton}
          </button>
          <button class="boton boton-borde" onClick={cerrarHoja}>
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
          <button class="boton boton-acento" onClick={() => void guardarEdicion(true)}>
            {es.edicion.hojaConfirmar.guardar}
          </button>
          <button class="boton boton-borde" onClick={cerrarHoja}>
            {es.edicion.hojaConfirmar.volver}
          </button>
        </Hoja>
      )}
    </>
  );
}

const soloTextos = (l: (string | null)[]): string[] => l.filter((x): x is string => x !== null);

/** «Miércoles, 2 dic», y la hora si no es en directo: «Miércoles, 2 dic · 18:00». */
function cuando(sesion: TipoSesion, enDirecto: boolean): string {
  const fecha = mayusculaInicial(formatearFechaMedia(sesion.fecha));
  return enDirecto ? fecha : es.sesion.cabeceraTerminar([fecha, formatearHora(sesion.inicio_ms)]);
}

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
  const titulo = sesion.titulo.trim();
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
          const estado = estadoDeProgreso(pr);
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
      </div>

      <div class="pie">
        <button class="boton boton-borde" onClick={alAnadirEjercicio}>
          {es.sesion.anadirEjercicio}
        </button>
        <button class="boton boton-acento" onClick={p.alIrATerminar}>
          {edicion ? es.edicion.guardarCambios : es.sesion.terminar}
        </button>
      </div>
    </div>
  );
}

function Cifra({ nombre, valor, color }: { nombre: string; valor: string; color?: string | undefined }) {
  return (
    <div class="sesion-cifra">
      <span class="sesion-cifra-nombre">{nombre}</span>
      <span class="sesion-cifra-valor" style={color ? { color } : undefined}>
        {valor}
      </span>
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
  alGuardar: () => void;
}

function Terminar(p: PropsTerminar) {
  const { sesion, minutos, enDirecto, edicion, hoy, ahora, alCambiar } = p;
  // El texto del campo de duración, tal cual se escribe; se guarda solo si vale.
  const [textoDuracion, setTextoDuracion] = useState(() => valorMinutos(sesion.duracion_s));
  const pendientes = contarPendientes(sesion);
  const titulo = sesion.titulo.trim();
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
          <div class="sesion-titulo">{edicion ? es.edicion.guardarCambios : es.sesion.terminar}</div>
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
          {p.ocupado ? es.sesion.guardandoEntreno : edicion ? es.edicion.guardarCambios : es.sesion.guardar}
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
  alElegir: (titulo: string) => void;
  alCerrar: () => void;
}

/** Títulos ya usados (para comparar sesiones) o uno nuevo. Uno casi igual a otro usado se cambia por ese (decisión 11). */
function HojaTitulo({ actual, sesiones, hoy, alElegir, alCerrar }: PropsHojaTitulo) {
  const [nuevo, setNuevo] = useState('');
  const titulos = useMemo(() => titulosUsados(sesiones), [sesiones]);
  const parecido = tituloParecido(titulos, nuevo);
  const valido = normalizarNombre(nuevo).length >= 2;
  const usar = () => {
    if (valido) alElegir(parecido ?? nuevo.trim());
  };

  return (
    <Hoja titulo={es.sesion.hojaTitulo.titulo} sub={titulos.length > 0 ? es.sesion.hojaTitulo.ayuda : undefined} alCerrar={alCerrar}>
      {titulos.map((t) => (
        <button key={t.titulo} class="opcion" aria-pressed={normalizarNombre(t.titulo) === normalizarNombre(actual)} onClick={() => alElegir(t.titulo)}>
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
            onInput={(e) => setNuevo((e.target as HTMLInputElement).value)}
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

function PantallaFin({ fin, datos, alVolverInicio }: { fin: Fin; datos: Datos; alVolverInicio: () => void }) {
  const volver = (
    <button class="boton boton-borde" style={{ padding: '13px 26px' }} onClick={alVolverInicio}>
      {es.sesion.fin.volverInicio}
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
  const lista = seriesDeSesion(sesion)
    .filter((c) => prs.includes(c.serie.id))
    .map((c) => ({ id: c.serie.id, ...describirPR(c) }));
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
                <strong>{es.sesion.fin.pr}</strong> <span style={{ fontWeight: 600 }}>{pr.ejercicio}</span> · {pr.detalle}
              </span>
            ))}
          </div>
        )}
        {volver}
      </div>
    </div>
  );
}
