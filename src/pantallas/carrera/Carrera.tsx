// Pantalla Carrera (boceto/Carrera.dc.html): los bloques del entreno, con el
// teclado de tiempos y sus hojas. Trabaja sobre el entreno en curso o sobre la
// copia del que se edita; los cálculos están en dominio/carrera.ts y lo que dice,
// en logica.ts.
//
// El teclado y cada hoja ocupan la misma y única entrada del historial, como en
// Gimnasio: «atrás» cierra lo que se vea (atras.ts).
import { useEffect, useMemo } from 'preact/hooks';
import { es } from '../../textos/es';
import {
  alternarTestCarrera,
  anadirBloque,
  aplicarASiguientes,
  apuntarTiempo,
  bloquesDe,
  buscarSerieCarrera,
  calzadoDePartida,
  cambiarCalzado,
  cambiarDistancia,
  cambiarIntensidad,
  cambiarObjetivo,
  cambiarSuperficie,
  cambiarVallas,
  colorDe,
  dejarSerieCarrera,
  descansoTras,
  deshacerSerieCarrera,
  distanciasUsadas,
  distanciaTotal,
  elegirRpeCarrera,
  eliminarBloque,
  eliminarSerieCarrera,
  grupoDe,
  insertarSeriesCarrera,
  marcarHechaSinTiempo,
  moverRecuperacionBloque,
  moverRecuperacionSerie,
  pendientesDetrasDe,
  ponerObjetivos,
  repetirBloque,
  resumenCarrera,
  seriesCarrera,
  siguientePendienteCarrera,
  superficieDe,
  ultimoObjetivo,
  vallasDePartida,
} from '../../dominio/carrera';
import { fechaLocal } from '../../dominio/fechas';
import { formatearDistancia, formatearDuracion, formatearMetros, formatearTiempo } from '../../dominio/formato';
import { marcasAnteriores } from '../../dominio/pr';
import { seriesDeSesion } from '../../dominio/series';
import type { BloqueCarrera, SerieCarrera } from '../../dominio/tipos';
import { Contador, useHojas } from '../comunes';
import { BannerTest, CabeceraSeccion, PieSeccion, useSerieALaVista, Vacia, type PropsSeccion } from '../seccion';
import { centesimasDe, cifrasDeTiempo, pulsarTiempo, textoTiempo, type Cifras } from '../tiempo';
import { HojaAnadirSerie, HojaBloque, HojaEliminarBloque, HojaObjetivo, HojaSerieCarrera } from './Hojas';
import { diferenciaConMarca, diferenciaConObjetivo, nombreDe, textoIntensidad, textoObjetivos, textoResumen, textoVallas, tituloDeSerie } from './logica';
import { TecladoTiempo } from './TecladoTiempo';

const t = es.carrera;

interface Props extends PropsSeccion {
  /** Vive en App, para que ir a otra pantalla y volver no lo borre. */
  tiempos: Cifras;
  alEscribir: (serieId: string, cifras: string) => void;
  /** Al entrar se abre «Nuevo bloque»: aún no hay ninguno. */
  nuevoBloque: boolean;
}

type HojaCarrera =
  | { tipo: 'teclado'; serieId: string; estreno: boolean }
  | { tipo: 'serie'; serieId: string }
  /** Añadir series a un bloque, a partir de la posición `en`. */
  | { tipo: 'anadir'; bloqueId: string; en: number }
  | { tipo: 'bloque' }
  | { tipo: 'objetivo' | 'eliminar'; bloqueId: string };

const nuevoId = () => crypto.randomUUID();
/** El tiempo de una serie hecha, como se escribe. Vacío si no lo tiene. */
const cifrasDe = ({ tiempo_cs }: SerieCarrera): string => (tiempo_cs === null ? '' : cifrasDeTiempo(tiempo_cs));

export function Carrera(p: Props) {
  const { sesion, datos, tiempos, alCambiar, alEscribir } = p;
  const hojas = useHojas<HojaCarrera>();
  const { hoja, cerrar } = hojas;
  /** Abre una hoja o el teclado, en la entrada de lo que ya esté abierto. */
  const ver = (h: HojaCarrera) => (hoja ? hojas.cambiar(h) : hojas.abrir(h));

  const hoy = fechaLocal(p.ahora);
  const bloques = bloquesDe(sesion);
  const series = seriesCarrera(sesion).filter((s) => s.estado !== 'no_realizada');
  const hechas = series.filter((s) => s.estado === 'hecha').length;
  const superficie = superficieDe(sesion);
  const siguiente = siguientePendienteCarrera(sesion);
  const resumen = resumenCarrera(sesion);
  const { sesiones, referencias } = datos;
  /** La mejor marca anterior de cada serie hecha, por su `id`. */
  const marcas = useMemo(() => {
    const anterior = marcasAnteriores(sesiones, referencias, sesion);
    return new Map(seriesDeSesion(sesion).filter((c) => c.seccion === 'carrera').map((c) => [c.serie.id, anterior(c)]));
  }, [sesiones, referencias, sesion]);
  const ultimo = (grupo: string, intensidad_pct: number, salvo: string | null = null) => ultimoObjetivo(sesiones, sesion, grupo, intensidad_pct, salvo);

  const foco = hoja?.tipo === 'teclado' ? hoja : null;
  const lista = useSerieALaVista({ siguiente, foco: foco?.serieId ?? null, senalada: p.serieSenalada, aMedias: hechas > 0 });

  useEffect(() => {
    if (p.nuevoBloque && bloques.length === 0) ver({ tipo: 'bloque' });
  }, []);

  // ---------- Hacer las series ----------

  const tocarTiempo = (serie: SerieCarrera) => {
    // Una hecha se corrige desde su tiempo; en una pendiente sigue lo que hubiera escrito.
    if (serie.estado === 'hecha') alEscribir(serie.id, cifrasDe(serie));
    ver({ tipo: 'teclado', serieId: serie.id, estreno: true });
  };

  /** Con el tiempo escrito o, si no hay nada escrito, hecha sin tiempo. */
  const confirmar = (serie: SerieCarrera) => {
    const cifras = tiempos[serie.id] ?? '';
    const cs = centesimasDe(cifras);
    if (cs === null && cifras !== '') return ver({ tipo: 'teclado', serieId: serie.id, estreno: false }); // lo escrito no es un tiempo
    alCambiar((s) => (cs === null ? marcarHechaSinTiempo(s, serie.id) : apuntarTiempo(s, serie.id, cs)));
    alEscribir(serie.id, '');
    if (serie.estado !== 'hecha') p.alDescansar(descansoTras(sesion, serie.id)); // corregir no reinicia el descanso
    if (foco?.serieId === serie.id) cerrar();
  };

  /** El ✓ de cada serie, como en Gimnasio: otro toque la deja pendiente, con su tiempo escrito para corregirlo. */
  const tocarCheck = (serie: SerieCarrera) => {
    if (serie.estado === 'pendiente') return confirmar(serie);
    if (serie.estado === 'no_realizada') return alCambiar((s) => dejarSerieCarrera(s, serie.id, 'pendiente'));
    alEscribir(serie.id, cifrasDe(serie));
    alCambiar((s) => deshacerSerieCarrera(s, serie.id));
  };

  const pedirEliminar = (bloque: BloqueCarrera) => {
    if (bloque.series.some((s) => s.estado === 'hecha')) return ver({ tipo: 'eliminar', bloqueId: bloque.id });
    cerrar();
    alCambiar((s) => eliminarBloque(s, bloque.id));
  };

  const enTeclado = foco && buscarSerieCarrera(sesion, foco.serieId);
  const enMenu = hoja?.tipo === 'serie' ? buscarSerieCarrera(sesion, hoja.serieId) : null;
  const conBloque = hoja && 'bloqueId' in hoja ? bloques.findIndex((b) => b.id === hoja.bloqueId) : -1;
  const enBloque = bloques[conBloque] ?? null;

  return (
    <div class="pantalla">
      <CabeceraSeccion
        tipo="carrera"
        sesion={sesion}
        editando={p.editando}
        datos={datos}
        ahora={p.ahora}
        alCambiar={alCambiar}
        cifras={[
          { nombre: t.distancia, valor: formatearDistancia(distanciaTotal(sesion)) },
          { nombre: es.gimnasio.series, valor: es.gimnasio.hechas(hechas, series.length) },
        ]}
      >
        {superficie && (
          <button class="chip-superficie" aria-label={t.superficieAria(es.superficies[superficie])} onClick={() => alCambiar(cambiarSuperficie)}>
            {es.superficies[superficie]} ▾
          </button>
        )}
      </CabeceraSeccion>

      <div class="desplazable gimnasio-lista" ref={lista}>
        {sesion.es_dia_test && <BannerTest texto={t.bannerTest} />}

        {bloques.map((b, i) => {
          const objetivos = textoObjetivos(b);
          return (
            <section key={b.id} class="ejercicio" aria-label={t.bloque(i + 1)}>
              <div class="ejercicio-cabecera">
                <span class="bloque-nombre">{t.bloque(i + 1)}</span>
                <button
                  class={`chip-intensidad ${b.intensidad_pct < 80 ? 'suave' : b.intensidad_pct < 90 ? 'medio' : 'duro'}`}
                  aria-label={t.intensidadAria(textoIntensidad(b.intensidad_pct))}
                  onClick={() => alCambiar((s) => cambiarIntensidad(s, b.id))}
                >
                  {t.intensidad(textoIntensidad(b.intensidad_pct))}
                </button>
                <button class="ejercicio-quitar" aria-label={t.eliminarAria(i + 1)} onClick={() => pedirEliminar(b)}>
                  ✕
                </button>
              </div>

              <div class="bloque-objetivo">
                {objetivos && (
                  <span>
                    {t.objetivo} · <strong>{objetivos}</strong>
                  </span>
                )}
                <button onClick={() => ver({ tipo: 'objetivo', bloqueId: b.id })}>{objetivos ? t.cambiar : t.ponerObjetivo}</button>
              </div>

              {b.series.map((s, j) => (
                <Fila
                  key={s.id}
                  serie={s}
                  numero={j + 1}
                  marca={marcas.get(s.id) ?? null}
                  escrito={tiempos[s.id] ?? ''}
                  foco={foco?.serieId === s.id}
                  siguiente={s.id === siguiente}
                  senalada={s.id === p.serieSenalada}
                  recuperacion={j < b.series.length - 1 ? s.recuperacion_s : null}
                  alAbrirMenu={() => ver({ tipo: 'serie', serieId: s.id })}
                  alTocarTiempo={() => tocarTiempo(s)}
                  alPulsarCheck={() => tocarCheck(s)}
                />
              ))}

              <div class="ejercicio-pie bloque-pie">
                <button onClick={() => ver({ tipo: 'anadir', bloqueId: b.id, en: b.series.length })}>{t.masSerie}</button>
                {i < bloques.length - 1 && (
                  <span class="bloque-recuperacion">
                    {t.recBloque}
                    <Contador nombre={t.hojaBloque.trasBloque} valor={formatearDuracion(b.recuperacion_bloque_s)} alMover={(n) => alCambiar((x) => moverRecuperacionBloque(x, b.id, n))} />
                  </span>
                )}
                <button aria-label={t.repetirAria(i + 1)} onClick={() => alCambiar((x) => repetirBloque(x, b.id, nuevoId))}>
                  {t.repetir}
                </button>
              </div>
            </section>
          );
        })}

        {bloques.length === 0 && <Vacia titulo={t.vacio} texto={t.vacioSub} />}

        {resumen.length > 0 && (
          <div class="carrera-resumen">
            <strong>{t.resumen}</strong>
            {resumen.map((l) => {
              const { nombre, detalle } = textoResumen(l);
              return (
                <div key={l.clave} class="carrera-resumen-linea">
                  <strong>{nombre}</strong>
                  <span>{detalle}</span>
                </div>
              );
            })}
          </div>
        )}

        {p.opciones}
      </div>

      {p.descanso}
      {foco && enTeclado ? (
        <TecladoTiempo
          cifras={tiempos[foco.serieId] ?? ''}
          contexto={t.partes([tituloDeSerie(enTeclado.indiceBloque, enTeclado.posicion, enTeclado.bloque.series.length), nombreDe(enTeclado.serie)])}
          nota={t.partes([
            enTeclado.serie.objetivo_cs === null ? t.teclado.ayuda : t.conObjetivo(formatearTiempo(enTeclado.serie.objetivo_cs)),
            ...((tiempos[foco.serieId] ?? '') === '' ? [t.teclado.vacio] : []),
          ])}
          admiteVacio
          alPulsar={(tecla) => {
            const casilla = pulsarTiempo({ cifras: tiempos[foco.serieId] ?? '', estreno: foco.estreno }, tecla);
            alEscribir(foco.serieId, casilla.cifras);
            hojas.cambiar({ ...foco, estreno: casilla.estreno });
          }}
          alAceptar={() => confirmar(enTeclado.serie)}
          alCerrar={cerrar}
        />
      ) : (
        <PieSeccion anadir={t.anadirBloque} alAnadir={() => ver({ tipo: 'bloque' })} editando={p.editando} alTerminar={p.alTerminar} />
      )}

      {hoja?.tipo === 'bloque' && (
        <HojaBloque
          hoy={hoy}
          usadas={distanciasUsadas(sesiones, sesion)}
          clavos={calzadoDePartida(sesiones, sesion)}
          vallasDePartida={vallasDePartida(sesiones, sesion)}
          ultimo={ultimo}
          alCrear={(nuevo) => {
            alCambiar((s) => anadirBloque(s, nuevo, datos.ejercicios, nuevoId));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'anadir' && enBloque && (
        <HojaAnadirSerie
          titulo={hoja.en >= enBloque.series.length ? t.hojaAnadir.alFinal(conBloque + 1) : t.hojaAnadir.tras(conBloque + 1, hoja.en)}
          anterior={enBloque.series[hoja.en - 1] ?? enBloque.series[0]!}
          usadas={distanciasUsadas(sesiones, sesion)}
          vallasDePartida={vallasDePartida(sesiones, sesion)}
          alAnadir={(cuantas, que) => {
            const ids = Array.from({ length: cuantas }, nuevoId);
            alCambiar((s) => insertarSeriesCarrera(s, hoja.bloqueId, hoja.en, que, ids));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'objetivo' && enBloque && (
        <HojaObjetivo
          numero={conBloque + 1}
          bloque={enBloque}
          hoy={hoy}
          ultimo={(grupo, intensidad) => ultimo(grupo, intensidad, enBloque.id)}
          alGuardar={(objetivos, tambienHechas) => {
            alCambiar((s) => ponerObjetivos(s, hoja.bloqueId, objetivos, tambienHechas));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'eliminar' && enBloque && (
        <HojaEliminarBloque
          numero={conBloque + 1}
          hechas={enBloque.series.filter((s) => s.estado === 'hecha').length}
          alEliminar={() => {
            alCambiar((s) => eliminarBloque(s, hoja.bloqueId));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {enMenu && (
        <HojaSerieCarrera
          key={enMenu.serie.id}
          titulo={tituloDeSerie(enMenu.indiceBloque, enMenu.posicion, enMenu.bloque.series.length)}
          serie={enMenu.serie}
          hoy={hoy}
          ultimaDelBloque={enMenu.posicion === enMenu.bloque.series.length - 1}
          diaTest={sesion.es_dia_test}
          siguientes={pendientesDetrasDe(sesion, enMenu.serie.id)}
          vallasDePartida={vallasDePartida(sesiones, sesion)}
          ultimo={ultimo(grupoDe(enMenu.serie), enMenu.bloque.intensidad_pct, enMenu.bloque.id)}
          alCambiarDistancia={(m) => alCambiar((s) => cambiarDistancia(s, enMenu.serie.id, m))}
          alCambiarObjetivo={(cs) => alCambiar((s) => cambiarObjetivo(s, enMenu.serie.id, cs))}
          alMoverRecuperacion={(n) => alCambiar((s) => moverRecuperacionSerie(s, enMenu.serie.id, n))}
          alCambiarCalzado={(clavos) => alCambiar((s) => cambiarCalzado(s, enMenu.serie.id, clavos))}
          alCambiarVallas={(vallas) => alCambiar((s) => cambiarVallas(s, enMenu.serie.id, vallas))}
          alAplicar={(que) => alCambiar((s) => aplicarASiguientes(s, enMenu.serie.id, que))}
          alElegirRpe={(rpe) => alCambiar((s) => elegirRpeCarrera(s, enMenu.serie.id, rpe))}
          alAlternarTest={() => alCambiar((s) => alternarTestCarrera(s, enMenu.serie.id))}
          alInsertar={() => ver({ tipo: 'anadir', bloqueId: enMenu.bloque.id, en: enMenu.posicion + 1 })}
          alDejar={(estado) => {
            alCambiar((s) => dejarSerieCarrera(s, enMenu.serie.id, estado));
            alEscribir(enMenu.serie.id, '');
            cerrar();
          }}
          alEliminar={() => {
            alCambiar((s) => eliminarSerieCarrera(s, enMenu.serie.id));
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
  serie: SerieCarrera;
  numero: number;
  /** Su mejor marca anterior, si está hecha y la hay. */
  marca: number | null;
  /** Las cifras escritas sin confirmar. */
  escrito: string;
  foco: boolean;
  /** Es la próxima por hacer. */
  siguiente: boolean;
  senalada: boolean;
  /** La que va detrás, o `null` en la última del bloque. */
  recuperacion: number | null;
  alAbrirMenu: () => void;
  alTocarTiempo: () => void;
  alPulsarCheck: () => void;
}

function Fila({ serie, numero, marca, escrito, foco, siguiente, senalada, recuperacion, alAbrirMenu, alTocarTiempo, alPulsarCheck }: PropsFila) {
  const { estado, vallas, objetivo_cs } = serie;
  const hecha = estado === 'hecha';
  const color = colorDe(serie);
  const clases = ['serie', 'carrera-serie'];
  if (hecha) clases.push(color ?? 'hecha');
  if (estado === 'no_realizada') clases.push('no-realizada');
  if (siguiente) clases.push('siguiente');
  if (senalada) clases.push('senalada');

  const sinConfirmar = foco || (!hecha && escrito !== '');
  let tiempo: string = t.nada;
  if (sinConfirmar) tiempo = textoTiempo(escrito) || t.nada;
  else if (hecha) tiempo = serie.tiempo_cs === null ? t.sinTiempo : formatearTiempo(serie.tiempo_cs);
  else if (estado === 'no_realizada') tiempo = es.estados.no_realizada;
  const sinCifras = !sinConfirmar && serie.tiempo_cs === null && estado !== 'pendiente';
  const check = hecha ? es.gimnasio.deshacerAria(numero) : estado === 'no_realizada' ? es.gimnasio.recuperarAria(numero) : t.confirmarAria(numero, escrito !== '');

  const conMarca = diferenciaConMarca(serie, marca);
  const debajo = sinConfirmar && !foco ? t.sinConfirmar : (diferenciaConObjetivo(serie) ?? (siguiente ? t.siguiente : null));

  return (
    <>
      <div class={clases.join(' ')} data-serie={serie.id}>
        <button class="carrera-check" aria-label={check} aria-pressed={hecha} onClick={alPulsarCheck}>
          <span class="carrera-icono" aria-hidden="true">
            {estado === 'no_realizada' ? '×' : '✓'}
          </span>
        </button>
        <button class="carrera-que" aria-label={t.menuAria(numero, nombreDe(serie))} onClick={alAbrirMenu}>
          <span class="carrera-textos">
            <span class="carrera-distancia">
              {formatearMetros(serie.distancia_m ?? 0)}
              {serie.clavos && <span class="serie-test">{t.clavos}</span>}
              {vallas && <span class="etiqueta-vallas">{textoVallas(vallas)}</span>}
              {serie.es_test && hecha && <span class="etiqueta-test">{es.gimnasio.test}</span>}
            </span>
            {(objetivo_cs !== null || serie.rpe !== null) && (
              <span class="carrera-nota">{t.partes([...(objetivo_cs !== null ? [t.obj(formatearTiempo(objetivo_cs))] : []), ...(serie.rpe !== null ? [es.gimnasio.rpe(serie.rpe)] : [])])}</span>
            )}
            {conMarca && <span class="carrera-nota">{conMarca}</span>}
          </span>
        </button>
        <button class={`carrera-tiempo${foco ? ' foco' : ''}`} aria-label={t.tiempoAria(numero, tiempo)} onClick={alTocarTiempo}>
          <span class={sinCifras ? 'carrera-no' : 'carrera-valor'}>{tiempo}</span>
          {debajo && <span class="carrera-diferencia">{debajo}</span>}
        </button>
      </div>
      {recuperacion !== null && <span class="carrera-rec">{t.rec(formatearDuracion(recuperacion))}</span>}
    </>
  );
}
