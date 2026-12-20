// Pantalla Saltos horizontales (boceto/Saltos.dc.html): los intentos de cada
// ejercicio, con el teclado de distancias y sus hojas. Trabaja sobre el entreno
// en curso o sobre la copia del que se edita; los cálculos están en
// dominio/horizontales.ts y lo que dice, en logica.ts.
//
// El teclado y cada hoja ocupan la misma y única entrada del historial, como en
// Gimnasio: «atrás» cierra lo que se vea (atras.ts).
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { es } from '../../textos/es';
import { fechaLocal, lunesDe } from '../../dominio/fechas';
import { formatearDecimal, formatearDuracion, formatearEntero, formatearMarca } from '../../dominio/formato';
import {
  alternarTestSalto,
  aplicarADetras,
  apuntarDistancia,
  buscarIntento,
  cambiarComoSeSalta,
  cambiarDescansoSalto,
  colorDeSalto,
  comentarIntento,
  dejarIntento,
  ejerciciosHoriz,
  eliminarIntento,
  insertarIntentos,
  partidaDeIntentos,
  pendientesDetrasDeIntento,
  ponerObjetivoSalto,
  quitarSalto,
  resumenSaltos,
  siguienteIntento,
  siguienteSinIntentos,
  ultimoObjetivoSalto,
  type ComoSeSalta,
} from '../../dominio/horizontales';
import { mejoresAnteriores } from '../../dominio/pr';
import { semanaAnteriorConEntrenos, seriesDeLaSemanaAnterior } from '../../dominio/resumen';
import { claveHoriz } from '../../dominio/series';
import { progresoSeccion } from '../../dominio/sesion';
import type { Datos, EjercicioHoriz, SerieHoriz, Sesion, TipoEjercicio } from '../../dominio/tipos';
import { useHojas } from '../comunes';
import { centimetrosDe, pulsarDistancia, textoDistancia } from '../distancia';
import { HojaQuitar } from '../gimnasio/Hojas';
import { CabeceraSeccion, useSerieALaVista } from '../seccion';
import { TecladoCifras } from '../TecladoCifras';
import type { Cifras } from '../tiempo';
import { HojaIntento, HojaIntentos, HojaObjetivoSalto } from './Hojas';
import { textoAnteriorSalto, textoComo, textoIntento, textoResumenSaltos } from './logica';

const t = es.saltos;

interface Props {
  sesion: Sesion;
  /** Es la copia de trabajo de un entreno guardado (4.4.1). */
  editando: boolean;
  datos: Datos;
  ahora: number;
  /** Lo escrito sin confirmar. Vive en App, para que ir a otra pantalla y volver no lo borre. */
  cifras: Cifras;
  alEscribir: (serieId: string, cifras: string) => void;
  /** La posición del primer ejercicio recién añadido: al entrar se abre su «+ Intentos». `null`: no hay ninguno nuevo. */
  nuevosDesde: number | null;
  /** Ya se ha abierto: si la hoja se cierra, no insiste. */
  alVerNuevos: () => void;
  alCambiar: (cambio: (s: Sesion) => Sesion) => void;
  /** Se ha apuntado un intento, válido o nulo: empieza el descanso de su ejercicio. */
  alDescansar: (segundos: number) => void;
  alAnadirEjercicio: () => void;
  /** El intento que se viene a corregir desde Marcas: sale señalado y a la vista. */
  serieSenalada: string | null;
  alTerminar: () => void;
  /** La barra de descanso, si está en marcha. */
  descanso: ComponentChildren;
  /** «Mantener la pantalla encendida», si se puede. */
  opciones: ComponentChildren;
}

type HojaSaltos =
  | { tipo: 'teclado'; serieId: string; estreno: boolean }
  | { tipo: 'intento'; serieId: string }
  /** Añadir intentos a un ejercicio, a partir de la posición `en`. `seguidos`: al añadirlos, pasa al siguiente ejercicio vacío. */
  | { tipo: 'anadir'; indice: number; en: number; partida: ComoSeSalta & { intentos: number }; seguidos: boolean }
  | { tipo: 'objetivo' | 'quitar'; indice: number };

export function Saltos(p: Props) {
  const { sesion, datos, cifras, alCambiar, alEscribir } = p;
  const { sesiones, referencias } = datos;
  const hojas = useHojas<HojaSaltos>();
  const { hoja, cerrar } = hojas;
  /** Abre una hoja o el teclado, en la entrada de lo que ya esté abierto. */
  const ver = (h: HojaSaltos) => (hoja ? hojas.cambiar(h) : hojas.abrir(h));

  const ejercicios = ejerciciosHoriz(sesion);
  const enCatalogo = (e: EjercicioHoriz) => datos.ejercicios.find((x) => x.id === e.ejercicio_id);
  const tipoDe = (e: EjercicioHoriz): TipoEjercicio => enCatalogo(e)?.tipo ?? 'salto_carrera';
  const anteriores = useMemo(() => ejerciciosHoriz(sesion).map((_, i) => seriesDeLaSemanaAnterior(datos, sesion, 'horiz', i) as SerieHoriz[] | null), [datos, sesion]);
  const lunes = lunesDe(sesion.fecha);
  const semanaAnterior = useMemo(() => semanaAnteriorConEntrenos(datos, lunes)?.tipo ?? es.gimnasio.columnas.anterior, [datos, lunes]);
  const mejorAnterior = useMemo(() => mejoresAnteriores(sesiones, referencias, sesion), [sesiones, referencias, sesion]);
  const marcaDe = (e: EjercicioHoriz, como: ComoSeSalta) => mejorAnterior({ seccion: 'horiz', clave: claveHoriz(e.ejercicio_id, como), mejorEs: 'mayor' });
  const partidaDe = (indice: number) => partidaDeIntentos(sesiones, sesion, indice, enCatalogo(ejercicios[indice]!)?.apoyos_defecto ?? 0);
  /** Cómo se salta ahora: el próximo intento por hacer; si no queda ninguno, como el último. */
  const comoAhora = (indice: number): ComoSeSalta => ejercicios[indice]!.series.find((s) => s.estado === 'pendiente') ?? partidaDe(indice);

  const total = progresoSeccion({ tipo: 'horiz', ejercicios });
  const nulos = ejercicios.flatMap((e) => e.series).filter((s) => s.estado === 'nulo').length;
  const siguiente = siguienteIntento(sesion);
  const foco = hoja?.tipo === 'teclado' ? hoja : null;
  const lista = useSerieALaVista({ siguiente, foco: foco?.serieId ?? null, senalada: p.serieSenalada, aMedias: total.hechas > 0 });

  // ---------- Hojas ----------

  const verAnadir = (indice: number, seguidos: boolean) => {
    const e = ejercicios[indice];
    if (e) ver({ tipo: 'anadir', indice, en: e.series.length, partida: partidaDe(indice), seguidos });
  };
  // Los ejercicios recién añadidos entran vacíos: se abre sola su hoja «+ Intentos».
  useEffect(() => {
    if (p.nuevosDesde === null) return;
    p.alVerNuevos();
    const i = siguienteSinIntentos(sesion, p.nuevosDesde);
    if (i !== null) verAnadir(i, true);
  }, []);

  const hechosDe = (e: EjercicioHoriz) => e.series.filter((s) => s.estado === 'hecha' || s.estado === 'nulo').length;
  const quitar = (indice: number) => {
    if (hechosDe(ejercicios[indice]!) > 0) return ver({ tipo: 'quitar', indice });
    cerrar();
    alCambiar((s) => quitarSalto(s, indice));
  };

  // ---------- Apuntar ----------

  const tocarDistancia = (serie: SerieHoriz) => {
    // Uno hecho se corrige desde su distancia; en uno pendiente sigue lo que hubiera escrito.
    if (serie.estado === 'hecha') alEscribir(serie.id, String(serie.distancia_cm ?? ''));
    ver({ tipo: 'teclado', serieId: serie.id, estreno: true });
  };

  /** Solo descansa quien acaba de saltar: corregir no reinicia el descanso. */
  const descansarTras = (e: EjercicioHoriz, serie: SerieHoriz) => {
    if (serie.estado === 'pendiente') p.alDescansar(e.descanso_s);
  };

  const apuntar = (e: EjercicioHoriz, serie: SerieHoriz) => {
    const cm = centimetrosDe(cifras[serie.id] ?? '');
    if (cm === null) return;
    alCambiar((s) => apuntarDistancia(s, serie.id, cm));
    alEscribir(serie.id, '');
    descansarTras(e, serie);
    cerrar();
  };

  const dejar = (serie: SerieHoriz, estado: 'nulo' | 'pendiente' | 'no_realizada') => {
    alCambiar((s) => dejarIntento(s, serie.id, estado));
    alEscribir(serie.id, '');
  };

  const marcarNulo = (e: EjercicioHoriz, serie: SerieHoriz) => {
    dejar(serie, 'nulo');
    descansarTras(e, serie);
    if (hoja) cerrar(); // el teclado o el menú
  };

  const enTeclado = foco && buscarIntento(sesion, foco.serieId);
  const enMenu = hoja?.tipo === 'intento' ? buscarIntento(sesion, hoja.serieId) : null;
  const conIndice = hoja && 'indice' in hoja ? (ejercicios[hoja.indice] ?? null) : null;

  return (
    <div class="pantalla">
      <CabeceraSeccion
        tipo="horiz"
        sesion={sesion}
        editando={p.editando}
        datos={datos}
        ahora={p.ahora}
        alCambiar={alCambiar}
        cifras={[
          { nombre: t.intentos, valor: es.gimnasio.hechas(total.hechas, total.total) },
          { nombre: t.nulosCifra, valor: formatearEntero(nulos) },
        ]}
      />

      <div class="desplazable gimnasio-lista" ref={lista}>
        {sesion.es_dia_test && (
          <div class="banner-test">
            <strong>{es.sesion.bannerTestNegrita}</strong> {t.bannerTest}
          </div>
        )}

        {ejercicios.map((e, i) => {
          const tipo = tipoDe(e);
          const como = comoAhora(i);
          const marca = marcaDe(e, como);
          return (
            <section key={i} class="ejercicio" aria-label={e.nombre}>
              <div class="ejercicio-cabecera">
                <span class="ejercicio-nombre">{e.nombre}</span>
                <button class="ejercicio-quitar" aria-label={es.gimnasio.quitarAria(e.nombre)} onClick={() => quitar(i)}>
                  ✕
                </button>
              </div>
              <div class="ejercicio-datos">
                {marca !== null && <span class="ejercicio-rm">{t.pr(formatearMarca(marca), textoComo(tipo, como))}</span>}
                <button class={e.objetivo_cm === null ? undefined : 'salto-con-objetivo'} onClick={() => ver({ tipo: 'objetivo', indice: i })}>
                  {e.objetivo_cm === null ? es.carrera.ponerObjetivo : es.carrera.conObjetivo(formatearMarca(e.objetivo_cm))}
                </button>
                <button aria-label={t.descansoAria(formatearDuracion(e.descanso_s))} onClick={() => alCambiar((s) => cambiarDescansoSalto(s, i))}>
                  {es.gimnasio.descanso(formatearDuracion(e.descanso_s))}
                </button>
              </div>

              {e.series.length === 0 ? (
                <span class="ejercicio-vacio">{t.sinIntentos}</span>
              ) : (
                <div class="serie-columnas" aria-hidden="true">
                  <span class="serie-numero">{t.columnas.numero}</span>
                  <span class="serie-anterior salto-anterior">{semanaAnterior}</span>
                  <span class="salto-distancia">{t.columnas.distancia}</span>
                </div>
              )}

              {e.series.map((s, j) => (
                <Fila
                  key={s.id}
                  serie={s}
                  numero={j + 1}
                  ejercicio={e.nombre}
                  color={colorDeSalto(s, e.objetivo_cm)}
                  debajo={textoIntento(s, tipo, e.objetivo_cm)}
                  anterior={textoAnteriorSalto(anteriores[i]?.[j], s)}
                  escrito={cifras[s.id] ?? ''}
                  foco={foco?.serieId === s.id}
                  siguiente={s.id === siguiente}
                  senalada={s.id === p.serieSenalada}
                  alAbrirMenu={() => ver({ tipo: 'intento', serieId: s.id })}
                  alTocarDistancia={() => tocarDistancia(s)}
                  alMarcarNulo={() => marcarNulo(e, s)}
                  alDeshacerNulo={() => dejar(s, 'pendiente')}
                />
              ))}

              <div class="ejercicio-pie salto-pie">
                <button onClick={() => verAnadir(i, false)}>{t.masIntentos}</button>
                <div class="salto-resumen">
                  {resumenSaltos(e).map((r) => {
                    const texto = textoResumenSaltos(r, tipo);
                    return (
                      <span key={r.clave}>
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

        {ejercicios.length === 0 && (
          <div class="vacia">
            <span class="vacia-titulo">{es.gimnasio.vacio}</span>
            <span class="vacia-texto">{es.gimnasio.vacioSub}</span>
          </div>
        )}

        {p.opciones}
      </div>

      {p.descanso}
      {foco && enTeclado ? (
        <TecladoCifras
          contexto={t.partes([enTeclado.ejercicio.nombre, t.intento(enTeclado.posicion + 1), textoComo(tipoDe(enTeclado.ejercicio), enTeclado.serie)])}
          nota={enTeclado.ejercicio.objetivo_cm === null ? t.teclado.ayuda : es.carrera.conObjetivo(formatearMarca(enTeclado.ejercicio.objetivo_cm))}
          puedeAceptar={centimetrosDe(cifras[foco.serieId] ?? '') !== null}
          alPulsar={(tecla) => {
            const casilla = pulsarDistancia({ cifras: cifras[foco.serieId] ?? '', estreno: foco.estreno }, tecla);
            alEscribir(foco.serieId, casilla.cifras);
            hojas.cambiar({ ...foco, estreno: casilla.estreno });
          }}
          alAceptar={() => apuntar(enTeclado.ejercicio, enTeclado.serie)}
          alCerrar={cerrar}
        />
      ) : (
        <div class="pie">
          <button class="boton boton-borde" onClick={p.alAnadirEjercicio}>
            {t.anadirSalto}
          </button>
          <button class="boton boton-acento" onClick={p.alTerminar}>
            {p.editando ? es.edicion.terminarEdicion : es.sesion.terminar}
          </button>
        </div>
      )}

      {hoja?.tipo === 'anadir' && conIndice && (
        <HojaIntentos
          key={hoja.indice}
          titulo={hoja.en >= conIndice.series.length ? t.hojaIntentos.titulo(conIndice.nombre) : t.hojaIntentos.tras(conIndice.nombre, hoja.en)}
          tipo={tipoDe(conIndice)}
          partida={hoja.partida}
          alAnadir={(cuantos, como) => {
            const ids = Array.from({ length: cuantos }, () => crypto.randomUUID());
            alCambiar((s) => insertarIntentos(s, hoja.indice, hoja.en, como, ids));
            const otro = hoja.seguidos ? siguienteSinIntentos(sesion, hoja.indice + 1) : null;
            if (otro === null) cerrar();
            else verAnadir(otro, true);
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'objetivo' && conIndice && (
        <HojaObjetivoSalto
          nombre={conIndice.nombre}
          objetivo_cm={conIndice.objetivo_cm}
          ultimo={ultimoObjetivoSalto(sesiones, sesion, conIndice.ejercicio_id)}
          marca_cm={marcaDe(conIndice, comoAhora(hoja.indice))}
          hoy={fechaLocal(p.ahora)}
          alGuardar={(cm) => {
            alCambiar((s) => ponerObjetivoSalto(s, hoja.indice, cm));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'quitar' && conIndice && (
        <HojaQuitar
          nombre={conIndice.nombre}
          sub={t.quitarSub(hechosDe(conIndice))}
          alQuitar={() => {
            alCambiar((s) => quitarSalto(s, hoja.indice));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {enMenu && (
        <HojaIntento
          key={enMenu.serie.id}
          titulo={t.hojaIntento.titulo(enMenu.ejercicio.nombre, enMenu.posicion + 1, enMenu.ejercicio.series.length)}
          tipo={tipoDe(enMenu.ejercicio)}
          serie={enMenu.serie}
          diaTest={sesion.es_dia_test}
          marca_cm={marcaDe(enMenu.ejercicio, enMenu.serie)}
          detras={pendientesDetrasDeIntento(sesion, enMenu.serie.id)}
          alCambiar={(cambio) => alCambiar((s) => cambiarComoSeSalta(s, enMenu.serie.id, cambio))}
          alAplicar={(que) => alCambiar((s) => aplicarADetras(s, enMenu.serie.id, que))}
          alComentar={(texto) => alCambiar((s) => comentarIntento(s, enMenu.serie.id, texto))}
          alAlternarTest={() => alCambiar((s) => alternarTestSalto(s, enMenu.serie.id))}
          alMarcarNulo={() => marcarNulo(enMenu.ejercicio, enMenu.serie)}
          alInsertar={() => {
            const { apoyos, clavos } = enMenu.serie;
            ver({ tipo: 'anadir', indice: enMenu.indice, en: enMenu.posicion + 1, partida: { intentos: 1, apoyos, clavos }, seguidos: false });
          }}
          alDejar={(estado) => {
            dejar(enMenu.serie, estado);
            cerrar();
          }}
          alEliminar={() => {
            alCambiar((s) => eliminarIntento(s, enMenu.serie.id));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}

// ---------- Un intento ----------

interface PropsFila {
  serie: SerieHoriz;
  numero: number;
  ejercicio: string;
  color: ReturnType<typeof colorDeSalto>;
  /** «12 apoyos · clavos · -7 cm». */
  debajo: string;
  anterior: ReturnType<typeof textoAnteriorSalto>;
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

function Fila({ serie, numero, ejercicio, color, debajo, anterior, escrito, foco, siguiente, senalada, alAbrirMenu, alTocarDistancia, alMarcarNulo, alDeshacerNulo }: PropsFila) {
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
