// Pantalla Sesión (boceto/Sesion.dc.html): el panel del entreno en curso,
// «Terminar entreno» y la pantalla final. Cada cambio llega a `alCambiar`,
// que lo autoguarda (sección 10).
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { ResultadoTerminarEntreno } from '../../almacen/entreno';
import { formatearEntero, formatearFechaMedia, formatearHace, formatearMinutos, mayusculaInicial } from '../../dominio/formato';
import { semanaDeFecha } from '../../dominio/resumen';
import { seriesDeSesion } from '../../dominio/series';
import { contarPendientes, progresoSeccion, progresoSesion, prsProvisionales, tituloParecido, titulosUsados } from '../../dominio/sesion';
import type { Datos, Fecha, SeccionId, Sesion as TipoSesion } from '../../dominio/tipos';
import { normalizarNombre } from '../../dominio/catalogo';
import { COLOR_SECCION, EtiquetaTipo, Hoja } from '../comunes';
import { describirPR, estadoDeProgreso, resumenEjercicios } from './logica';

export type EstadoGuardado = 'guardado' | 'guardando' | 'error';

interface Props {
  /** El entreno en curso; `null` cuando ya se guardó o se descartó. */
  borrador: TipoSesion | null;
  datos: Datos;
  hoy: Fecha;
  ahora: number;
  guardado: EstadoGuardado;
  alCambiar: (cambio: (s: TipoSesion) => TipoSesion) => void;
  alTerminar: () => Promise<ResultadoTerminarEntreno>;
  alDescartar: () => Promise<void>;
  alVolverInicio: () => void;
  alAbrirSeccion: (tipo: SeccionId) => void;
  alAnadirEjercicio: () => void;
}

type Fin = { modo: 'guardado'; sesion: TipoSesion; prs: string[] } | { modo: 'descartado' };

export function Sesion(props: Props) {
  const { borrador, datos, hoy, ahora } = props;
  const [vista, setVista] = useState<'panel' | 'terminar'>('panel');
  const [hoja, setHoja] = useState<null | 'titulo' | 'descartar'>(null);
  const [fin, setFin] = useState<Fin | null>(null);

  if (fin) return <PantallaFin fin={fin} datos={datos} alVolverInicio={props.alVolverInicio} />;
  if (!borrador) return null;

  const minutos = Math.max(0, Math.floor((ahora - borrador.inicio_ms) / 60_000));
  const semana = semanaDeFecha(datos.semanas, borrador.fecha);
  const cambiarTitulo = (titulo: string) => {
    props.alCambiar((s) => ({ ...s, titulo }));
    setHoja(null);
  };

  return (
    <>
      {vista === 'panel' ? (
        <Panel {...props} borrador={borrador} minutos={minutos} semana={semana?.tipo ?? null} alElegirTitulo={() => setHoja('titulo')} alIrATerminar={() => setVista('terminar')} />
      ) : (
        <Terminar
          {...props}
          borrador={borrador}
          minutos={minutos}
          semana={semana?.tipo ?? null}
          alSeguir={() => setVista('panel')}
          alElegirTitulo={() => setHoja('titulo')}
          alPedirDescartar={() => setHoja('descartar')}
          alGuardar={async () => {
            const r = await props.alTerminar();
            if (r.ok) setFin({ modo: 'guardado', sesion: r.sesion, prs: r.prsDeLaSesion });
            return r;
          }}
        />
      )}

      {hoja === 'titulo' && <HojaTitulo actual={borrador.titulo} sesiones={datos.sesiones} hoy={hoy} alElegir={cambiarTitulo} alCerrar={() => setHoja(null)} />}

      {hoja === 'descartar' && (
        <Hoja titulo={es.sesion.hojaDescartar.titulo} sub={es.sesion.hojaDescartar.aviso(progresoSesion(borrador).hechas)} alCerrar={() => setHoja(null)} sinCruz>
          <button
            class="boton boton-peligro"
            onClick={async () => {
              setHoja(null);
              await props.alDescartar();
              setFin({ modo: 'descartado' });
            }}
          >
            {es.sesion.hojaDescartar.boton}
          </button>
          <button class="boton boton-borde" onClick={() => setHoja(null)}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}
    </>
  );
}

// ---------- Panel del entreno en curso ----------

interface PropsPanel extends Props {
  borrador: TipoSesion;
  minutos: number;
  semana: string | null;
  alElegirTitulo: () => void;
  alIrATerminar: () => void;
}

function Panel({ borrador, datos, hoy, guardado, minutos, semana, alCambiar, alVolverInicio, alAbrirSeccion, alAnadirEjercicio, alElegirTitulo, alIrATerminar }: PropsPanel) {
  const total = progresoSesion(borrador);
  const prs = useMemo(() => prsProvisionales(datos.sesiones, datos.referencias, borrador), [datos, borrador]);
  const titulo = borrador.titulo.trim();

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={es.sesion.volverInicio} onClick={alVolverInicio}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{borrador.fecha === hoy ? es.sesion.entrenoDeHoy : es.sesion.entrenoEnCurso}</div>
          <div class="sesion-sub">
            <span>{mayusculaInicial(formatearFechaMedia(borrador.fecha))} ·</span>
            <button
              class="chip-test"
              aria-pressed={borrador.es_dia_test}
              aria-label={es.sesion.diaTestAria}
              onClick={() => alCambiar((s) => ({ ...s, es_dia_test: !s.es_dia_test }))}
            >
              {borrador.es_dia_test ? es.sesion.diaTestActivo : es.sesion.diaTest}
            </button>
          </div>
        </div>
        {semana && <EtiquetaTipo tipos={datos.ajustes.tipos_semana} tipo={semana} />}
      </div>

      <div class="sesion-titulo-fila">
        <button class={`chip-titulo${titulo ? '' : ' vacio'}`} onClick={alElegirTitulo}>
          {titulo ? es.sesion.editarTitulo(titulo) : es.sesion.elegirTitulo}
        </button>
        <span class={`estado-guardado${guardado === 'error' ? ' error' : ''}`} role="status">
          ● {es.sesion.guardado[guardado]}
        </span>
      </div>

      <div class="sesion-cifras">
        <Cifra nombre={es.sesion.duracion} valor={formatearMinutos(minutos)} color="var(--acento)" />
        <Cifra nombre={es.sesion.hecho} valor={`${formatearEntero(total.hechas)} / ${formatearEntero(total.total)}`} />
        <Cifra nombre={es.sesion.pr} valor={formatearEntero(prs.length)} color={prs.length > 0 ? 'var(--acento-oscuro)' : undefined} />
      </div>

      <div class="desplazable sesion-lista">
        {borrador.es_dia_test && (
          <div class="banner-test">
            <strong>{es.sesion.bannerTestNegrita}</strong> {es.sesion.bannerTest}
          </div>
        )}

        {borrador.secciones.map((sec) => {
          const p = progresoSeccion(sec);
          const estado = estadoDeProgreso(p);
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
                  <span style={{ width: `${p.total ? Math.round((p.hechas / p.total) * 100) : 0}%`, background: color }} />
                </span>
                <span class="tarjeta-seccion-cuenta">{es.sesion.contador(p.hechas, p.total, sec.tipo)}</span>
              </span>
            </button>
          );
        })}

        {borrador.secciones.length === 0 && (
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
        <button class="boton boton-acento" onClick={alIrATerminar}>
          {es.sesion.terminar}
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

// ---------- Terminar entreno ----------

interface PropsTerminar extends Props {
  borrador: TipoSesion;
  minutos: number;
  semana: string | null;
  alSeguir: () => void;
  alElegirTitulo: () => void;
  alPedirDescartar: () => void;
  alGuardar: () => Promise<ResultadoTerminarEntreno>;
}

function Terminar({ borrador, minutos, semana, alCambiar, alSeguir, alElegirTitulo, alPedirDescartar, alGuardar }: PropsTerminar) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendientes = contarPendientes(borrador);
  const titulo = borrador.titulo.trim();
  const donde = borrador.secciones
    .map((sec) => ({ sec, p: progresoSeccion(sec) }))
    .filter(({ p }) => p.total > p.hechas)
    .map(({ sec, p }) => es.sesion.pendientesDeSeccion(es.secciones[sec.tipo], p.total - p.hechas));
  const partesCabecera = [mayusculaInicial(formatearFechaMedia(borrador.fecha)), ...(semana ? [semana] : []), formatearMinutos(minutos)];

  const guardar = async () => {
    if (!titulo || guardando) return;
    setGuardando(true);
    setError(null);
    const r = await alGuardar();
    if (!r.ok) {
      setError(r.error);
      setGuardando(false);
    }
  };

  return (
    <div class="pantalla">
      <div class="sesion-cabecera" style={{ paddingBottom: '10px' }}>
        <button class="boton-volver" aria-label={es.sesion.seguirEntrenando} onClick={alSeguir}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{es.sesion.terminar}</div>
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
          <button class={`campo-titulo${titulo ? '' : ' vacio'}`} onClick={alElegirTitulo}>
            <span>{titulo || es.sesion.elegirTituloCampo}</span>
            <span style={{ color: 'var(--apagado)', fontSize: '18px' }} aria-hidden="true">
              ›
            </span>
          </button>
          <span class="campo-ayuda">{es.sesion.ayudaTitulo}</span>
        </div>

        <label class="campo">
          <span class="campo-nombre">
            {es.sesion.comentario} <span class="campo-opcional">{es.sesion.opcional}</span>
          </span>
          <textarea
            class="area-texto"
            rows={3}
            value={borrador.comentario}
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
                <button key={n} aria-pressed={borrador.rpe === n} onClick={() => alCambiar((s) => ({ ...s, rpe: s.rpe === n ? null : n }))}>
                  {formatearEntero(n)}
                </button>
              );
            })}
          </div>
          <span class="campo-ayuda">{borrador.rpe ? es.sesion.rpeElegido(borrador.rpe, es.sesion.rpeNotas[borrador.rpe - 1] ?? '') : es.sesion.rpeAyuda}</span>
        </div>

        <button class="enlace-peligro" onClick={alPedirDescartar}>
          {es.sesion.descartar}
        </button>
      </div>

      <div class="pie pie-columna">
        {!titulo && <span class="pista">{es.sesion.pistaTitulo}</span>}
        {error && (
          <span class="error-texto" role="alert">
            {error}
          </span>
        )}
        <button class="boton boton-acento" style={{ fontSize: '15px' }} disabled={!titulo || guardando} onClick={() => void guardar()}>
          {guardando ? es.sesion.guardandoEntreno : es.sesion.guardar}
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
  if (fin.modo === 'descartado') {
    return (
      <div class="pantalla">
        <div class="centro">
          <span class="fin-icono descartado" aria-hidden="true">
            ×
          </span>
          <span class="fin-titulo">{es.sesion.fin.descartado}</span>
          <span class="fin-sub">{es.sesion.fin.subDescartado}</span>
          <button class="boton boton-borde" style={{ padding: '13px 26px' }} onClick={alVolverInicio}>
            {es.sesion.fin.volverInicio}
          </button>
        </div>
      </div>
    );
  }
  const { sesion, prs } = fin;
  const duracion = formatearMinutos(Math.round((sesion.duracion_s ?? 0) / 60));
  const conSemana = semanaDeFecha(datos.semanas, sesion.fecha) !== null;
  const lista = seriesDeSesion(sesion)
    .filter((c) => prs.includes(c.serie.id))
    .map((c) => ({ id: c.serie.id, ...describirPR(c) }));
  return (
    <div class="pantalla">
      <div class="centro">
        <span class="fin-icono" aria-hidden="true">
          ✓
        </span>
        <span class="fin-titulo">{es.sesion.fin.guardado}</span>
        <span class="fin-sub">{conSemana ? es.sesion.fin.subGuardado(sesion.titulo, duracion) : es.sesion.fin.subSinSemana(sesion.titulo, duracion)}</span>
        {lista.length > 0 && (
          <div class="fin-prs">
            {lista.map((p) => (
              <span key={p.id}>
                <strong>{es.sesion.fin.pr}</strong> <span style={{ fontWeight: 600 }}>{p.ejercicio}</span> · {p.detalle}
              </span>
            ))}
          </div>
        )}
        <button class="boton boton-borde" style={{ padding: '13px 26px' }} onClick={alVolverInicio}>
          {es.sesion.fin.volverInicio}
        </button>
      </div>
    </div>
  );
}
