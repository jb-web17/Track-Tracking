// Pantalla Saltos verticales (boceto/Vertical.dc.html): las alturas de cada
// ejercicio, con O, X y –, el teclado de alturas y sus hojas. Trabaja sobre el
// entreno en curso o sobre la copia del que se edita; los cálculos están en
// dominio/verticales.ts y lo que dice, en logica.ts.
//
// El intento que toca se ve como uno más, pero no se guarda hasta que se toca
// (5.4): por eso se pinta `vista` y se cambia `sesion`. El teclado y cada hoja
// ocupan la misma y única entrada del historial (atras.ts).
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import { fechaLocal, lunesDe } from '../../dominio/fechas';
import { formatearCentimetros, formatearDecimal, formatearDuracion, formatearEntero, formatearMarca } from '../../dominio/formato';
import { mejoresAnteriores } from '../../dominio/pr';
import { semanaAnteriorConEntrenos, seriesDeLaSemanaAnterior } from '../../dominio/resumen';
import { claveVert } from '../../dominio/series';
import type { EjercicioVert, SerieVert, Sesion } from '../../dominio/tipos';
import {
  alternarTestVert,
  anadirIntentoVert,
  aplicarADetrasVert,
  buscarIntentoVert,
  cambiarAltura,
  cambiarComoSeSaltaVert,
  cambiarDescansoVert,
  comentarIntentoVert,
  conPropuesto,
  dejarIntentoVert,
  ejerciciosVert,
  eliminarIntentoVert,
  empezarVertical,
  finDeAlturas,
  guardarPropuesto,
  insertarDebajo,
  marcarResultado,
  moverAltura,
  notacion,
  objetivoCumplido,
  partidaVert,
  PASOS_CM,
  pendientesDetrasDeVert,
  ponerObjetivoVert,
  ponerPaso,
  quitarVertical,
  resumenAnteriorVert,
  resumenVert,
  siguienteIntentoVert,
  siguienteSinEmpezar,
  type CarreraVert,
  ultimoObjetivoVert,
  type Resultado,
} from '../../dominio/verticales';
import { useHojas } from '../comunes';
import { centimetrosDe, MAX_CIFRAS_ALTURA, pulsarDistancia, textoDistancia } from '../distancia';
import { HojaQuitar } from '../gimnasio/Hojas';
import { HojaObjetivoMarca } from '../HojaObjetivoMarca';
import { BannerTest, CabeceraSeccion, PieSeccion, useSerieALaVista, Vacia, type PropsConLista } from '../seccion';
import { TecladoCifras } from '../TecladoCifras';
import type { Casilla } from '../tiempo';
import { HojaEmpezar, HojaIntentoVert, type DatosPertiga } from './Hojas';
import { textoAnteriorVert, textoCarreraVert, textoComoVert, textoIntentoVert, textoNotacion, textoResumenVert } from './logica';

const t = es.verticales;
const RESULTADOS: readonly Resultado[] = ['salvado', 'fallo', 'pasado'];

interface Props extends PropsConLista {
  /** Guarda la lista de pértigas del usuario (4.1). */
  alGuardarPertigas: (pertigas: string[]) => void;
}

type HojaVert =
  | { tipo: 'teclado'; serieId: string; casilla: Casilla }
  | { tipo: 'intento'; serieId: string }
  /** `seguidos`: al empezar, pasa al siguiente ejercicio sin empezar. */
  | { tipo: 'empezar'; indice: number; seguidos: boolean }
  | { tipo: 'objetivo' | 'quitar'; indice: number };

const nuevoId = () => crypto.randomUUID();

/** La altura escrita, si está dentro de los límites de la pantalla. */
const alturaDe = (cifras: string): number | null => {
  const cm = centimetrosDe(cifras);
  return cm !== null && cm === moverAltura(cm, 0) ? cm : null;
};

/** Los intentos de verdad: las alturas pasadas no lo son (6). */
const saltados = (series: readonly SerieVert[]) => series.filter((s) => s.estado === 'salvado' || s.estado === 'fallo');

export function Verticales(p: Props) {
  const { sesion, datos, editando } = p;
  const { sesiones, referencias, ajustes } = datos;
  const unidad = ajustes.unidad_agarre;
  const hojas = useHojas<HojaVert>();
  const { hoja, cerrar } = hojas;
  /** Abre una hoja o el teclado, en la entrada de lo que ya esté abierto. */
  const ver = (h: HojaVert) => (hoja ? hojas.cambiar(h) : hojas.abrir(h));

  // El `id` del intento propuesto no cambia mientras no cambie el último: al guardarlo, sigue siendo él.
  const ids = useRef(new Map<string, string>());
  const idTras = (ultimoId: string): string => {
    const id = ids.current.get(ultimoId) ?? nuevoId();
    ids.current.set(ultimoId, id);
    return id;
  };
  const vista = useMemo(() => (editando ? sesion : conPropuesto(sesion, idTras)), [sesion, editando]);
  /** Cambia un intento. Si es el propuesto, antes lo guarda. */
  const cambiar = (serieId: string, cambio: (s: Sesion) => Sesion) => p.alCambiar((s) => cambio(editando ? s : guardarPropuesto(s, serieId, idTras)));

  const ejercicios = ejerciciosVert(vista);
  const enCatalogo = (e: EjercicioVert) => datos.ejercicios.find((x) => x.id === e.ejercicio_id);
  const anteriores = useMemo(() => ejerciciosVert(sesion).map((_, i) => seriesDeLaSemanaAnterior(datos, sesion, 'vert', i) as SerieVert[] | null), [datos, sesion]);
  const lunes = lunesDe(sesion.fecha);
  const semanaAnterior = useMemo(() => semanaAnteriorConEntrenos(datos, lunes)?.tipo ?? es.gimnasio.columnas.anterior, [datos, lunes]);
  const mejorAnterior = useMemo(() => mejoresAnteriores(sesiones, referencias, sesion), [sesiones, referencias, sesion]);
  const marcaDe = (e: EjercicioVert, como: CarreraVert) => mejorAnterior({ seccion: 'vert', clave: claveVert(e.ejercicio_id, como), mejorEs: 'mayor' });
  const proponer = (e: EjercicioVert) => (apoyos?: number) => partidaVert(sesiones, sesion, e.ejercicio_id, enCatalogo(e) ?? {}, apoyos);
  /** Los apoyos y el calzado de ahora: los del próximo intento; si no hay ninguno, los del último o los que se proponen. */
  const comoAhora = (e: EjercicioVert): CarreraVert => e.series.find((s) => s.estado === 'pendiente') ?? e.series.at(-1) ?? proponer(e)();
  const datosPertiga = (e: EjercicioVert): DatosPertiga | null =>
    enCatalogo(e)?.tipo === 'pertiga' ? { pertigas: ajustes.pertigas, unidad, alGuardarPertigas: p.alGuardarPertigas } : null;

  const hechos = ejercicios.flatMap((e) => saltados(e.series));
  const siguiente = siguienteIntentoVert(vista);
  const foco = hoja?.tipo === 'teclado' ? hoja : null;
  const lista = useSerieALaVista({ siguiente, foco: foco?.serieId ?? null, senalada: p.serieSenalada, aMedias: hechos.length > 0 });

  // ---------- Hojas ----------

  // Los ejercicios recién añadidos entran vacíos: se abre sola su hoja «Empezar».
  useEffect(() => {
    if (p.nuevosDesde === null) return;
    p.alVerNuevos();
    const indice = siguienteSinEmpezar(sesion, p.nuevosDesde);
    if (indice !== null) ver({ tipo: 'empezar', indice, seguidos: true });
  }, []);

  const quitar = (indice: number) => {
    if (saltados(ejercicios[indice]!.series).length > 0) return ver({ tipo: 'quitar', indice });
    cerrar();
    p.alCambiar((s) => quitarVertical(s, indice));
  };

  // ---------- Apuntar ----------

  const marcar = (e: EjercicioVert, serie: SerieVert, resultado: Resultado) => {
    cambiar(serie.id, (s) => marcarResultado(s, serie.id, resultado));
    // Solo descansa quien acaba de saltar: ni al pasar una altura ni al corregir.
    if (serie.estado === 'pendiente' && resultado !== 'pasado') p.alDescansar(e.descanso_s);
    if (hoja) cerrar();
  };

  const enTeclado = foco && buscarIntentoVert(vista, foco.serieId);
  const enMenu = hoja?.tipo === 'intento' ? buscarIntentoVert(vista, hoja.serieId) : null;
  const conIndice = hoja && 'indice' in hoja ? (ejercicios[hoja.indice] ?? null) : null;

  return (
    <div class="pantalla">
      <CabeceraSeccion
        tipo="vert"
        sesion={sesion}
        editando={editando}
        datos={datos}
        ahora={p.ahora}
        alCambiar={p.alCambiar}
        cifras={[
          { nombre: t.intentos, valor: formatearEntero(hechos.length) },
          { nombre: t.fallosCifra, valor: formatearEntero(hechos.filter((s) => s.estado === 'fallo').length) },
        ]}
      />

      <div class="desplazable gimnasio-lista" ref={lista}>
        {sesion.es_dia_test && <BannerTest texto={t.bannerTest} />}

        {ejercicios.map((e, i) => {
          const como = comoAhora(e);
          const marca = marcaDe(e, como);
          const anterior = resumenAnteriorVert(anteriores[i] ?? null, como);
          const grupos = notacion(e);
          const fin = finDeAlturas(e);
          const ultimo = e.series.at(-1);
          return (
            <section key={i} class="ejercicio" aria-label={e.nombre}>
              <div class="ejercicio-cabecera">
                <span class="ejercicio-nombre">{e.nombre}</span>
                <button class="ejercicio-quitar" aria-label={es.gimnasio.quitarAria(e.nombre)} onClick={() => quitar(i)}>
                  ✕
                </button>
              </div>
              <div class="ejercicio-datos">
                {marca !== null && <span class="ejercicio-rm">{es.saltos.pr(formatearMarca(marca), textoCarreraVert(como))}</span>}
                <button class={e.objetivo_cm === null ? undefined : 'salto-con-objetivo'} onClick={() => ver({ tipo: 'objetivo', indice: i })}>
                  {e.objetivo_cm === null ? es.carrera.ponerObjetivo : es.carrera.conObjetivo(formatearMarca(e.objetivo_cm))}
                  {objetivoCumplido(e) && ' ✓'}
                </button>
                <button
                  aria-label={t.subeAria(formatearCentimetros(e.paso_cm))}
                  onClick={() => p.alCambiar((s) => ponerPaso(s, i, PASOS_CM.find((x) => x > e.paso_cm) ?? PASOS_CM[0]))}
                >
                  {t.sube(formatearCentimetros(e.paso_cm))}
                </button>
                <button aria-label={es.saltos.descansoAria(formatearDuracion(e.descanso_s))} onClick={() => p.alCambiar((s) => cambiarDescansoVert(s, i))}>
                  {es.gimnasio.descanso(formatearDuracion(e.descanso_s))}
                </button>
              </div>
              {anterior && <span class="plan-nota">{textoAnteriorVert(anterior, semanaAnterior, como)}</span>}
              {grupos.length > 0 && <span class="vert-notacion">{textoNotacion(grupos)}</span>}

              {ultimo && (
                <div class="serie-columnas" aria-hidden="true">
                  <span class="serie-numero">{t.columnas.numero}</span>
                  <span class="vert-altura">{t.columnas.altura}</span>
                  <span class="vert-resultados">{t.columnas.resultado}</span>
                </div>
              )}
              {e.series.map((s, j) => (
                <Fila
                  key={s.id}
                  serie={s}
                  numero={j + 1}
                  ejercicio={e.nombre}
                  debajo={textoIntentoVert(s, e.objetivo_cm, unidad)}
                  escrito={foco?.serieId === s.id ? foco.casilla.cifras : null}
                  siguiente={s.id === siguiente}
                  senalada={s.id === p.serieSenalada}
                  alAbrirMenu={() => ver({ tipo: 'intento', serieId: s.id })}
                  alTocarAltura={() => ver({ tipo: 'teclado', serieId: s.id, casilla: { cifras: String(s.altura_cm ?? ''), estreno: true } })}
                  alMarcar={(resultado) => marcar(e, s, resultado)}
                />
              ))}
              {fin !== null && !e.series.some((s) => s.estado === 'pendiente') && (
                <span class="vert-fin" role="status">
                  {t.fin(formatearMarca(fin))}
                </span>
              )}

              <div class="ejercicio-pie salto-pie">
                {ultimo ? (
                  <button onClick={() => cambiar(ultimo.id, (s) => anadirIntentoVert(s, i, nuevoId()))}>{t.masIntento}</button>
                ) : (
                  <button onClick={() => ver({ tipo: 'empezar', indice: i, seguidos: false })}>{t.empezar}</button>
                )}
                <div class="salto-resumen">
                  {!ultimo && <span>{t.sinEmpezar}</span>}
                  {resumenVert(e.series).map((r) => {
                    const texto = textoResumenVert(r);
                    return (
                      <span key={texto.como}>
                        <strong>{texto.como}</strong>
                        {texto.detalle}
                      </span>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}

        {ejercicios.length === 0 && <Vacia />}

        {p.opciones}
      </div>

      {p.descanso}
      {foco && enTeclado ? (
        <TecladoCifras
          contexto={t.partes([enTeclado.ejercicio.nombre, t.intento(enTeclado.posicion + 1), textoComoVert(enTeclado.serie, unidad)])}
          nota={t.ayuda}
          puedeAceptar={alturaDe(foco.casilla.cifras) !== null}
          alPulsar={(tecla) => {
            const casilla = pulsarDistancia(foco.casilla, tecla, MAX_CIFRAS_ALTURA);
            hojas.cambiar({ ...foco, casilla });
            // Se apunta según se escribe: así, pulsar O con el teclado abierto guarda la altura que se ve.
            const cm = alturaDe(casilla.cifras);
            if (cm !== null) cambiar(foco.serieId, (s) => cambiarAltura(s, foco.serieId, cm));
          }}
          alAceptar={cerrar}
          alCerrar={cerrar}
        />
      ) : (
        <PieSeccion anadir={t.anadirSalto} alAnadir={p.alAnadirEjercicio} editando={editando} alTerminar={p.alTerminar} />
      )}

      {hoja?.tipo === 'empezar' && conIndice && (
        <HojaEmpezar
          key={hoja.indice}
          nombre={conIndice.nombre}
          proponer={proponer(conIndice)}
          pertiga={datosPertiga(conIndice)}
          hoy={fechaLocal(p.ahora)}
          alEmpezar={(partida) => {
            p.alCambiar((s) => empezarVertical(s, hoja.indice, partida, nuevoId()));
            const otro = hoja.seguidos ? siguienteSinEmpezar(sesion, hoja.indice + 1) : null;
            if (otro === null) cerrar();
            else ver({ tipo: 'empezar', indice: otro, seguidos: true });
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'objetivo' && conIndice && (
        <HojaObjetivoMarca
          nombre={conIndice.nombre}
          contexto={t.columnas.altura}
          ayuda={t.ayuda}
          maxCifras={MAX_CIFRAS_ALTURA}
          objetivo_cm={conIndice.objetivo_cm}
          ultimo={ultimoObjetivoVert(sesiones, sesion, conIndice.ejercicio_id)}
          marca_cm={marcaDe(conIndice, comoAhora(conIndice))}
          hoy={fechaLocal(p.ahora)}
          alGuardar={(cm) => {
            p.alCambiar((s) => ponerObjetivoVert(s, hoja.indice, cm));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'quitar' && conIndice && (
        <HojaQuitar
          nombre={conIndice.nombre}
          sub={es.saltos.quitarSub(saltados(conIndice.series).length)}
          alQuitar={() => {
            p.alCambiar((s) => quitarVertical(s, hoja.indice));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {enMenu && (
        <HojaIntentoVert
          key={enMenu.serie.id}
          titulo={es.saltos.hojaIntento.titulo(enMenu.ejercicio.nombre, enMenu.posicion + 1, enMenu.ejercicio.series.length)}
          serie={enMenu.serie}
          paso_cm={enMenu.ejercicio.paso_cm}
          pertiga={datosPertiga(enMenu.ejercicio)}
          diaTest={sesion.es_dia_test}
          marca_cm={marcaDe(enMenu.ejercicio, enMenu.serie)}
          detras={pendientesDetrasDeVert(sesion, enMenu.serie.id)}
          alCambiarAltura={(cm) => cambiar(enMenu.serie.id, (s) => cambiarAltura(s, enMenu.serie.id, cm))}
          alCambiar={(cambio) => cambiar(enMenu.serie.id, (s) => cambiarComoSeSaltaVert(s, enMenu.serie.id, cambio))}
          alAplicar={(que) => cambiar(enMenu.serie.id, (s) => aplicarADetrasVert(s, enMenu.serie.id, que))}
          alComentar={(texto) => cambiar(enMenu.serie.id, (s) => comentarIntentoVert(s, enMenu.serie.id, texto))}
          alAlternarTest={() => cambiar(enMenu.serie.id, (s) => alternarTestVert(s, enMenu.serie.id))}
          alInsertar={() => {
            cambiar(enMenu.serie.id, (s) => insertarDebajo(s, enMenu.serie.id, nuevoId()));
            cerrar();
          }}
          alDejar={(estado) => {
            cambiar(enMenu.serie.id, (s) => dejarIntentoVert(s, enMenu.serie.id, estado));
            cerrar();
          }}
          alEliminar={
            buscarIntentoVert(sesion, enMenu.serie.id) &&
            (() => {
              p.alCambiar((s) => eliminarIntentoVert(s, enMenu.serie.id));
              cerrar();
            })
          }
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}

// ---------- Un intento ----------

interface PropsFila {
  serie: SerieVert;
  numero: number;
  ejercicio: string;
  /** «9 apoyos · clavos · ✓ objetivo». */
  debajo: string;
  /** Las cifras que se están escribiendo; `null` si no tiene el teclado. */
  escrito: string | null;
  /** Es el próximo por hacer. */
  siguiente: boolean;
  senalada: boolean;
  alAbrirMenu: () => void;
  alTocarAltura: () => void;
  alMarcar: (resultado: Resultado) => void;
}

function Fila({ serie, numero, ejercicio, debajo, escrito, siguiente, senalada, alAbrirMenu, alTocarAltura, alMarcar }: PropsFila) {
  const { estado } = serie;
  const clases = ['serie', 'salto', 'vert'];
  if (estado !== 'pendiente') clases.push(estado === 'no_realizada' ? 'no-realizada' : estado);
  if (siguiente) clases.push('siguiente');
  if (senalada) clases.push('senalada');
  const altura = escrito !== null ? textoDistancia(escrito) : formatearDecimal((serie.altura_cm ?? 0) / 100, 2);
  return (
    <div class={clases.join(' ')} data-serie={serie.id}>
      <div class="serie-fila">
        <button class="serie-numero" aria-label={t.menuAria(ejercicio, numero)} onClick={alAbrirMenu}>
          {formatearEntero(numero)}
        </button>
        <button class={`casilla vert-altura escrita${escrito !== null ? ' foco' : ''}`} aria-label={t.alturaAria(numero, altura)} onClick={alTocarAltura}>
          {altura}
        </button>
        <div class="vert-resultados">
          {RESULTADOS.map((r) => (
            <button key={r} class={r} aria-pressed={estado === r} aria-label={t.resultadoAria[r](numero)} onClick={() => alMarcar(r)}>
              {t.simbolos[r]}
            </button>
          ))}
        </div>
      </div>
      <div class="serie-debajo">
        <span>{debajo}</span>
        {serie.es_test && <span class="serie-test">{es.gimnasio.test}</span>}
        <button aria-label={t.menuAria(ejercicio, numero)} onClick={alAbrirMenu}>
          {t.editar}
        </button>
      </div>
    </div>
  );
}
