// Pantalla de inicio (boceto/Inicio.dc.html): entrenos de hoy, iniciar o
// continuar el entreno, calendario de semanas de carga y objetivo. Desde la
// lista de un día se edita un entreno guardado o se añade uno pasado (4.4.1).
// La semana de carga no es un tipo de sesión: tiene muchos entrenos (incluso dos
// el mismo día), así que va como etiqueta del calendario y no en el titular.
import { useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { DIAS_AVISO_COPIA } from '../../almacen/copias';
import type { Entrega } from '../datos/entregar';
import { mensajeCopia, type Mensaje } from '../datos/logica';
import { instanteLocal, limitesDelMes, lunesDe, primeroDelMes } from '../../dominio/fechas';
import {
  diasDeLaSemana,
  formatearDia,
  formatearDiaMes,
  formatearFechaCorta,
  formatearFechaLarga,
  formatearHora,
  formatearMesAnio,
  formatearPorcentaje,
  formatearTiempo,
  mayusculaInicial,
} from '../../dominio/formato';
import { progresoObjetivo } from '../../dominio/objetivo';
import { semanaDeFecha } from '../../dominio/resumen';
import { cicloDeFecha, sugerirTipoSemana } from '../../dominio/semanas';
import { errorDeMomento, horaPorDefecto, progresoSesion } from '../../dominio/sesion';
import type { SeccionId, Datos, Fecha, Objetivo, Sesion } from '../../dominio/tipos';
import { COLOR_SECCION, Hoja, Opciones, useHojas } from '../comunes';
import { leerHora, valorHora } from '../sesion/edicion';
import { colorTipoSemana, entrenosDeLaSemana, filasDelMes, guardadasPorDia, puntosDelDia, sesionesDelDia } from './calendario';
import { mesesDelGesto, type Punto } from './deslizar';

export type OpcionInicio = SeccionId | 'libre';

const OPCIONES_INICIO: { opcion: OpcionInicio; color: string }[] = [
  { opcion: 'gym', color: COLOR_SECCION.gym },
  { opcion: 'carrera', color: COLOR_SECCION.carrera },
  { opcion: 'horiz', color: COLOR_SECCION.horiz },
  { opcion: 'vert', color: COLOR_SECCION.vert },
  { opcion: 'lanz', color: COLOR_SECCION.lanz },
  { opcion: 'libre', color: '#888780' },
];

interface Props {
  datos: Datos;
  borrador: Sesion | null;
  hoy: Fecha;
  ahora: number;
  /** El día cuyos entrenos se ven debajo del calendario. */
  elegido: Fecha;
  alElegirDia: (fecha: Fecha) => void;
  /** Primer día del mes que enseña el calendario; las flechas lo mueven. */
  mes: Fecha;
  alCambiarMes: (mes: Fecha) => void;
  /** `test`: es un día de test (4.4). */
  alIniciar: (opcion: OpcionInicio, test: boolean) => void;
  alContinuar: () => void;
  /** Abre un entreno guardado en modo edición (4.4.1). */
  alEditar: (sesion: Sesion) => void;
  /** «Añadir entreno este día», con la hora elegida (4.4.1). */
  alAnadirPasado: (fecha: Fecha, inicio_ms: number) => void;
  alDescartarEnCurso: () => Promise<void>;
  alElegirTipoSemana: (lunes: Fecha, tipo: string) => Promise<void>;
  /** Hace más de 14 días de la última copia y hay cambios (sección 10). */
  avisoCopia: boolean;
  alGuardarCopia: () => Promise<Entrega | 'error'>;
  /** «Ahora no»: el aviso de copia calla hasta mañana. */
  alPosponerAviso: () => void;
  /** Hay otra versión de la app esperando. Con un entreno en curso no se dice. */
  versionNueva: boolean;
  /** Recarga la app con ella. `false` si no se puede: hay un entreno en curso en otra ventana. */
  alActualizar: () => Promise<boolean>;
  alPosponerVersion: () => void;
  alAbrirDatos: () => void;
}

type HojaAbierta = { tipo: 'inicio' } | { tipo: 'semana'; lunes: Fecha } | { tipo: 'hora' | 'enCurso'; fecha: Fecha };

export function Inicio(props: Props) {
  const { datos, borrador, hoy, elegido, mes, alIniciar, alContinuar, alElegirTipoSemana } = props;
  // Cada hoja tiene su entrada en el historial: «atrás» la cierra. Una opción que lleva a otra pantalla ocupa esa entrada.
  const hojas = useHojas<HojaAbierta>();
  const { hoja } = hojas;
  /** Lo que pasó al tocar «Guardar copia» en el aviso: si se canceló o falló, se dice ahí mismo. */
  const [copia, setCopia] = useState<{ ocupado: boolean; mensaje: Mensaje | null }>({ ocupado: false, mensaje: null });
  const guardarCopia = async () => {
    setCopia({ ocupado: true, mensaje: { texto: es.datos.copia.generando, tono: 'neutro' } });
    setCopia({ ocupado: false, mensaje: mensajeCopia(await props.alGuardarCopia()) });
  };
  /** «Actualizar» no ha podido: hay un entreno en curso en otra ventana. */
  const [enOtraVentana, setEnOtraVentana] = useState(false);
  const tipos = datos.ajustes.tipos_semana;
  const lunesHoy = lunesDe(hoy);
  const semanaHoy = semanaDeFecha(datos.semanas, hoy);
  const sugerida = sugerirTipoSemana(tipos, datos.semanas, lunesHoy);
  const esMesDeHoy = mes === primeroDelMes(hoy);
  const ciclo = esMesDeHoy ? cicloDeHoy(datos, hoy) : cicloDelMes(datos, mes);
  const filas = filasDelMes(mes, datos.semanas);
  const cerrar = hojas.cerrar;
  /** Dónde se apoyó el dedo en el calendario, por si desliza para cambiar de mes. Con el ratón están las flechas. */
  const apoyo = useRef<Punto | null>(null);
  const alApoyar = (e: PointerEvent) => {
    apoyo.current = e.isPrimary && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY } : null; // con dos dedos, es el zoom
  };
  const alLevantar = (e: PointerEvent) => {
    const meses = apoyo.current ? mesesDelGesto(apoyo.current, { x: e.clientX, y: e.clientY }) : 0;
    apoyo.current = null;
    if (meses !== 0) props.alCambiarMes(primeroDelMes(mes, meses));
  };
  const abrirInicio = () => hojas.abrir({ tipo: 'inicio' });

  // Los entrenos guardados y el que está en curso (el de `datos` puede ser una copia antigua).
  const sesiones = useMemo(
    () => [...datos.sesiones.filter((s) => s.estado === 'guardada'), ...(borrador ? [borrador] : [])],
    [datos.sesiones, borrador],
  );
  const porDia = useMemo(() => guardadasPorDia(sesiones), [sesiones]);
  const delDia = sesionesDelDia(sesiones, elegido);
  const tipoHoy = semanaHoy?.tipo ?? es.inicio.sinSemana;
  const colorHoy = colorTipoSemana(tipos, semanaHoy?.tipo ?? null);

  return (
    <div class="pantalla">
      <div class="desplazable inicio">
        <div class="inicio-cabecera">
          <div class="inicio-fecha">{mayusculaInicial(formatearFechaLarga(hoy))}</div>
          <button class="boton-datos" onClick={props.alAbrirDatos}>
            {es.inicio.tusDatos}
          </button>
        </div>

        {/* El botón principal: «Iniciar entreno» o, si hay uno a medias, «Continuar entreno». */}
        <button class="boton-iniciar" onClick={borrador ? alContinuar : abrirInicio}>
          <span class="boton-iniciar-textos">
            <span class="boton-iniciar-titulo">{borrador ? es.inicio.continuar : es.inicio.iniciar}</span>
            <span class="boton-iniciar-sub">
              {borrador ? es.inicio.continuarSub(formatearHora(borrador.inicio_ms), borrador.titulo.trim()) : es.inicio.iniciarSub}
            </span>
          </span>
          <span class="flecha" aria-hidden="true">
            ›
          </span>
        </button>

        {/* Recordatorio de copia (sección 10). Usa el mismo aviso ámbar que la semana nueva. */}
        {props.avisoCopia && (
          <div class="aviso-semana">
            <div class="aviso-semana-titulo">{es.datos.aviso.titulo}</div>
            <div class="aviso-semana-texto">{es.datos.aviso.texto(DIAS_AVISO_COPIA)}</div>
            <div class="aviso-semana-botones">
              <button class="boton-ambar" disabled={copia.ocupado} onClick={() => void guardarCopia()}>
                {es.datos.aviso.guardar}
              </button>
              <button class="boton-ambar-borde" disabled={copia.ocupado} onClick={props.alPosponerAviso}>
                {es.datos.aviso.ahoraNo}
              </button>
            </div>
            {copia.mensaje && <div class={`datos-mensaje ${copia.mensaje.tono}`}>{copia.mensaje.texto}</div>}
          </div>
        )}

        {props.versionNueva && !borrador && (
          <div class="aviso-semana">
            <div class="aviso-semana-titulo">{es.version.titulo}</div>
            <div class="aviso-semana-texto">{es.version.texto}</div>
            <div class="aviso-semana-botones">
              <button class="boton-ambar" onClick={() => void props.alActualizar().then((ok) => setEnOtraVentana(!ok))}>
                {es.version.actualizar}
              </button>
              <button class="boton-ambar-borde" onClick={props.alPosponerVersion}>
                {es.version.ahoraNo}
              </button>
            </div>
            {enOtraVentana && (
              <div class="datos-mensaje error" role="alert">
                {es.version.enOtraVentana}
              </div>
            )}
          </div>
        )}

        {!semanaHoy && (
          <div class="aviso-semana">
            <div class="aviso-semana-titulo">{es.inicio.semanaNueva}</div>
            <div class="aviso-semana-texto">{es.inicio.sugerencia(sugerida)}</div>
            <div class="aviso-semana-botones">
              <button class="boton-ambar" onClick={() => void alElegirTipoSemana(lunesHoy, sugerida)}>
                {es.inicio.empezarSemana(sugerida)}
              </button>
              <button class="boton-ambar-borde" onClick={() => hojas.abrir({ tipo: 'semana', lunes: lunesHoy })}>
                {es.inicio.elegirOtra}
              </button>
            </div>
          </div>
        )}

        <div class="tarjeta">
          <div class="tarjeta-cabecera">
            <span class="calendario-mes">
              <button class="calendario-flecha" aria-label={es.inicio.mesAnterior} onClick={() => props.alCambiarMes(primeroDelMes(mes, -1))}>
                ‹
              </button>
              <span class="tarjeta-titulo">{mayusculaInicial(formatearMesAnio(mes))}</span>
              <button class="calendario-flecha" aria-label={es.inicio.mesSiguiente} onClick={() => props.alCambiarMes(primeroDelMes(mes, 1))}>
                ›
              </button>
            </span>
            {ciclo && <span class="tarjeta-nota">{ciclo.nombre}</span>}
          </div>

          <div class="tarjeta-cabecera">
            <button
              class="chip chip-boton"
              style={{ background: colorHoy.fondo, color: colorHoy.texto }}
              aria-label={es.inicio.cambiarSemana(tipoHoy)}
              onClick={() => hojas.abrir({ tipo: 'semana', lunes: lunesHoy })}
            >
              {es.inicio.etiquetaSemana(tipoHoy)}
            </button>
            <span class="tarjeta-nota">{es.inicio.estaSemana(entrenosDeLaSemana(sesiones, lunesHoy))}</span>
          </div>

          {/* Se desliza de lado para cambiar de mes. Si el dedo va hacia arriba o abajo, el navegador
              se queda con el gesto (`touch-action`), desplaza la página y avisa con `pointercancel`. */}
          <div class="calendario" onPointerDown={alApoyar} onPointerUp={alLevantar} onPointerCancel={() => (apoyo.current = null)}>
            <div class="calendario-fila">
              <div class="calendario-etiqueta" />
              {diasDeLaSemana().map((d) => (
                <div key={d} class="calendario-nombre-dia">
                  {mayusculaInicial(d)}
                </div>
              ))}
            </div>

            <div class="calendario-dias">
              {filas.map((fila) => {
                const color = colorTipoSemana(tipos, fila.semana?.tipo ?? null);
                const nombre = fila.semana?.tipo ?? es.inicio.sinSemana;
                return (
                  <div key={fila.lunes} class="calendario-fila">
                    <button
                      class="calendario-semana"
                      style={{ background: color.fondo, color: color.texto }}
                      aria-label={es.inicio.cambiarSemana(nombre)}
                      onClick={() => hojas.abrir({ tipo: 'semana', lunes: fila.lunes })}
                    >
                      {nombre}
                    </button>
                    {fila.dias.map((dia) => {
                      const entrenos = porDia.get(dia.fecha) ?? 0;
                      const { puntos, mas } = puntosDelDia(entrenos);
                      return (
                        <button
                          key={dia.fecha}
                          class={`calendario-dia${dia.delMes ? '' : ' fuera'}${dia.fecha === hoy ? ' hoy' : ''}`}
                          aria-pressed={dia.fecha === elegido}
                          aria-label={es.inicio.diaAria(formatearFechaLarga(dia.fecha), entrenos)}
                          onClick={() => props.alElegirDia(dia.fecha)}
                        >
                          <span class="calendario-numero">{formatearDia(dia.fecha)}</span>
                          {/* Un punto por entreno guardado; siempre ocupa su sitio para que los números no bailen. */}
                          <span class="calendario-puntos" aria-hidden="true">
                            {Array.from({ length: puntos }, (_, i) => (
                              <span key={i} class="calendario-punto" />
                            ))}
                            {mas && <span class="calendario-mas">{es.inicio.masPuntos}</span>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div class="leyenda">
            {tipos.map((t) => (
              <span key={t}>
                <span class="leyenda-color" style={{ background: colorTipoSemana(tipos, t).fondo }} />
                {t}
              </span>
            ))}
          </div>

          <DiaElegido
            fecha={elegido}
            hoy={hoy}
            sesiones={delDia}
            alContinuar={alContinuar}
            alEditar={props.alEditar}
            alAnadir={() => hojas.abrir({ tipo: borrador ? 'enCurso' : 'hora', fecha: elegido })}
          />
        </div>

        {datos.ajustes.objetivo && <TarjetaObjetivo objetivo={datos.ajustes.objetivo} datos={datos} />}
      </div>

      {hoja?.tipo === 'inicio' && (
        <HojaIniciar
          alIniciar={(opcion, test) => {
            hojas.cambiar(null);
            alIniciar(opcion, test);
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'hora' && (
        <HojaHora
          fecha={hoja.fecha}
          ahora={props.ahora}
          alAnadir={(inicio) => {
            hojas.cambiar(null);
            props.alAnadirPasado(hoja.fecha, inicio);
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'enCurso' && borrador && (
        <Hoja
          titulo={es.edicion.hojaEnCurso.titulo}
          sub={es.edicion.hojaEnCurso.sub(borrador.titulo.trim() || es.inicio.sinTitulo, formatearHora(borrador.inicio_ms))}
          alCerrar={cerrar}
          sinCruz
        >
          {/* Descartar no se puede deshacer: lo dice como la hoja de «Descartar este entreno». */}
          <p class="hoja-texto">{es.sesion.hojaDescartar.aviso(progresoSesion(borrador).hechas)}</p>
          <button
            class="boton boton-acento"
            onClick={() => {
              hojas.cambiar(null);
              alContinuar();
            }}
          >
            {es.edicion.hojaEnCurso.ir}
          </button>
          <button
            class="boton boton-borde boton-borde-peligro"
            onClick={async () => {
              const fecha = hoja.fecha;
              await props.alDescartarEnCurso();
              hojas.cambiar({ tipo: 'hora', fecha }); // en la misma entrada: «atrás» vuelve al día
            }}
          >
            {es.edicion.hojaEnCurso.descartar}
          </button>
          <button class="boton-texto" onClick={cerrar}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}

      {hoja?.tipo === 'semana' && (
        <HojaSemana
          tipos={tipos}
          actual={datos.semanas.find((s) => s.fecha_inicio === hoja.lunes)?.tipo ?? null}
          sugerida={sugerirTipoSemana(tipos, datos.semanas, hoja.lunes)}
          alElegir={(tipo) => {
            cerrar();
            void alElegirTipoSemana(hoja.lunes, tipo);
          }}
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}

interface PropsDiaElegido {
  fecha: Fecha;
  hoy: Fecha;
  /** Los entrenos de ese día, por hora: guardados y el que está en curso. */
  sesiones: Sesion[];
  alContinuar: () => void;
  alEditar: (sesion: Sesion) => void;
  alAnadir: () => void;
}

/**
 * Debajo del calendario: los entrenos del día elegido, con su título y su hora.
 * El que está en curso se marca y se continúa tocándolo; uno guardado se abre
 * para editarlo. Hoy o un día pasado, se puede añadir otro (nunca en el futuro).
 */
function DiaElegido({ fecha, hoy, sesiones, alContinuar, alEditar, alAnadir }: PropsDiaElegido) {
  return (
    <div class="dia-elegido">
      <div class="dia-elegido-fecha">{mayusculaInicial(formatearFechaCorta(fecha))}</div>
      {sesiones.length === 0 ? (
        <div class="dia-elegido-vacio">{es.inicio.sinEntrenosDia}</div>
      ) : (
        <ul class="dia-lista">
          {sesiones.map((s) => {
            const titulo = s.titulo.trim() || es.inicio.sinTitulo;
            const hora = formatearHora(s.inicio_ms);
            return (
              <li key={s.id}>
                {s.estado === 'borrador' ? (
                  <button class="dia-entreno en-curso" aria-label={es.inicio.continuarAria(titulo)} onClick={alContinuar}>
                    <span class="dia-entreno-titulo">{titulo}</span>
                    <span class="chip chip-en-curso">{es.inicio.enCurso}</span>
                    <span class="dia-entreno-hora">{hora}</span>
                  </button>
                ) : (
                  <button class="dia-entreno" aria-label={es.edicion.editarAria(titulo)} onClick={() => alEditar(s)}>
                    <span class="dia-entreno-titulo">{titulo}</span>
                    <span class="dia-entreno-hora">{hora}</span>
                    <span class="dia-entreno-flecha" aria-hidden="true">
                      ›
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {fecha <= hoy && (
        <button class="dia-anadir" onClick={alAnadir}>
          + {es.edicion.anadirDia}
        </button>
      )}
    </div>
  );
}

interface PropsHojaHora {
  fecha: Fecha;
  ahora: number;
  alAnadir: (inicio_ms: number) => void;
  alCerrar: () => void;
}

/** «¿A qué hora empezó?»: la hora propuesta (4.4.1), que se puede cambiar; nunca posterior a ahora. */
function HojaHora({ fecha, ahora, alAnadir, alCerrar }: PropsHojaHora) {
  const [texto, setTexto] = useState(() => valorHora(horaPorDefecto(fecha, ahora)));
  const hora = leerHora(texto);
  const inicio = hora ? instanteLocal(fecha, hora.horas, hora.minutos) : null;
  const error = inicio === null ? es.edicion.horaNoValida : errorDeMomento(fecha, inicio, Date.now());
  return (
    <Hoja titulo={es.edicion.hojaHora.titulo} sub={es.edicion.hojaHora.sub(formatearFechaLarga(fecha))} alCerrar={alCerrar} sinCruz>
      <label class="campo">
        <span class="campo-nombre">{es.edicion.hojaHora.hora}</span>
        <input class="entrada" type="time" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} />
      </label>
      {error && texto !== '' && (
        <span class="error-texto" role="alert">
          {error}
        </span>
      )}
      <button class="boton boton-acento" disabled={error !== null || inicio === null} onClick={() => inicio !== null && alAnadir(inicio)}>
        {es.edicion.hojaHora.anadir}
      </button>
      <button class="boton-texto" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}

interface PropsHojaSemana {
  tipos: readonly string[];
  /** El tipo que ya tiene la semana, o `null` si aún no está definida. */
  actual: string | null;
  sugerida: string;
  alElegir: (tipo: string) => void;
  alCerrar: () => void;
}

/** «¿Qué semana es?»: marca el tipo actual o, si la semana no existe, el sugerido. */
function HojaSemana({ tipos, actual, sugerida, alElegir, alCerrar }: PropsHojaSemana) {
  const marcado = actual ?? sugerida;
  return (
    <Hoja titulo={es.inicio.hojaSemana.titulo} sub={es.inicio.hojaSemana.sub} alCerrar={alCerrar} sinCruz>
      {tipos.map((t) => (
        <button key={t} class="opcion" aria-pressed={t === marcado} onClick={() => alElegir(t)}>
          <span>{t}</span>
          <span class="opcion-nota">{t === marcado ? (actual ? es.inicio.hojaSemana.actual : es.inicio.hojaSemana.sugerida) : ''}</span>
        </button>
      ))}
      <button class="boton-texto" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}

/** El ciclo de hoy: el de su semana de carga o, si no tiene, el que abarca la fecha. */
function cicloDeHoy(datos: Datos, hoy: Fecha) {
  const semana = semanaDeFecha(datos.semanas, hoy);
  return semana?.ciclo_id ? (datos.ciclos.find((c) => c.id === semana.ciclo_id) ?? null) : cicloDeFecha(datos.ciclos, hoy);
}

/** El ciclo de otro mes: el que abarca su primer día o, si no hay, su último día. */
function cicloDelMes(datos: Datos, mes: Fecha) {
  const { primero, ultimo } = limitesDelMes(mes);
  return cicloDeFecha(datos.ciclos, primero) ?? cicloDeFecha(datos.ciclos, ultimo);
}

function TarjetaObjetivo({ objetivo, datos }: { objetivo: Objetivo; datos: Datos }) {
  const p = progresoObjetivo(objetivo, datos);
  let progreso: string;
  if (p.falta_cs === null) progreso = es.inicio.sinMarcaAun(objetivo.prueba);
  else if (p.falta_cs === 0) progreso = es.inicio.cumplido;
  else progreso = es.inicio.progreso(formatearPorcentaje(p.fraccion), formatearTiempo(p.falta_cs));
  return (
    <div class="tarjeta" style={{ gap: '10px' }}>
      <div class="tarjeta-cabecera">
        <span class="tarjeta-titulo">{es.inicio.objetivo}</span>
        <span class="tarjeta-nota">{es.inicio.objetivoPara(formatearDiaMes(objetivo.fecha_limite))}</span>
      </div>
      <div class="objetivo-marca">
        <span class="objetivo-meta">{formatearTiempo(objetivo.meta_cs)}</span>
        <span class="texto-suave" style={{ fontSize: '14px' }}>
          {objetivo.prueba}
        </span>
      </div>
      <div class="barra">
        <div class="barra-relleno" style={{ width: `${Math.round(p.fraccion * 100)}%` }} />
      </div>
      <div class="objetivo-cifras">
        <span>{es.inicio.marcaInicio(formatearTiempo(objetivo.inicio_cs))}</span>
        <span class="objetivo-ahora">{es.inicio.marcaAhora(p.ahora_cs === null ? es.inicio.sinMarca : formatearTiempo(p.ahora_cs))}</span>
        <span>{es.inicio.marcaMeta(formatearTiempo(objetivo.meta_cs))}</span>
      </div>
      <div class="objetivo-progreso">{progreso}</div>
    </div>
  );
}

/** «Iniciar entreno»: normal o de test, y con qué se empieza. Se abre siempre en Normal. */
function HojaIniciar({ alIniciar, alCerrar }: { alIniciar: (opcion: OpcionInicio, test: boolean) => void; alCerrar: () => void }) {
  const t = es.inicio.hojaInicio;
  const [modo, setModo] = useState<'normal' | 'test'>('normal');
  return (
    <Hoja titulo={t.titulo} sub={modo === 'test' ? t.subTest : t.sub} alCerrar={alCerrar} sinCruz>
      <div class="normal-test">
        <Opciones valores={['normal', 'test'] as const} textos={t.modo} valor={modo} alElegir={setModo} />
      </div>
      {OPCIONES_INICIO.map(({ opcion, color }) => (
        <button key={opcion} class="opcion" onClick={() => alIniciar(opcion, modo === 'test')}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span class="punto" style={{ background: color }} />
            {t[opcion].nombre}
          </span>
          <span class="opcion-nota">{t[opcion].sub}</span>
        </button>
      ))}
      <button class="boton-texto" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}
