// Pantalla Lanzamientos (boceto/Lanzamientos.dc.html): los intentos de cada
// ejercicio, con el teclado de distancias y sus hojas. Funciona como Saltos
// horizontales; lo propio es el peso y el gesto de cada lanzamiento, y que el
// objetivo es de un peso (5.5). Los cálculos están en dominio/lanzamientos.ts y
// lo que dice, en logica.ts.
import { useEffect, useMemo } from 'preact/hooks';
import { es } from '../../textos/es';
import { colorDeDistancia } from '../../dominio/distancias';
import { fechaLocal, lunesDe } from '../../dominio/fechas';
import { formatearDuracion, formatearEntero, formatearMarca } from '../../dominio/formato';
import {
  alternarTestLanz,
  aplicarADetrasLanz,
  apuntarLanzamiento,
  buscarLanzamiento,
  cambiarComoSeLanza,
  cambiarDescansoLanz,
  comentarLanzamiento,
  dejarDeOfrecerPeso,
  dejarLanzamiento,
  ejerciciosLanz,
  eliminarLanzamiento,
  insertarLanzamientos,
  objetivoDeLanz,
  ofrecerPeso,
  partidaDeLanzamientos,
  pendientesDetrasDeLanz,
  ponerObjetivoLanz,
  quitarEjercicioLanz,
  resumenLanz,
  siguienteLanzamiento,
  siguienteSinLanzamientos,
  ultimoObjetivoLanz,
  type ComoSeLanza,
} from '../../dominio/lanzamientos';
import { mejoresAnteriores } from '../../dominio/pr';
import { semanaAnteriorConEntrenos, seriesDeLaSemanaAnterior } from '../../dominio/resumen';
import { claveLanz } from '../../dominio/series';
import { progresoSeccion } from '../../dominio/sesion';
import type { Ejercicio, EjercicioLanz, SerieLanz } from '../../dominio/tipos';
import { useHojas } from '../comunes';
import { centimetrosDe, pulsarDistancia } from '../distancia';
import { HojaQuitar } from '../gimnasio/Hojas';
import { ColumnasDistancia, FilaDistancia, ResumenIntentos } from '../intentos';
import { BannerTest, CabeceraSeccion, PieSeccion, useSerieALaVista, Vacia, type PropsConLista } from '../seccion';
import { TecladoCifras } from '../TecladoCifras';
import type { Cifras } from '../tiempo';
import { HojaLanzamiento, HojaLanzamientos, HojaObjetivoLanz, type ListaDePesos } from './Hojas';
import { textoAnteriorLanz, textoComoLanz, textoLanzamiento, textoObjetivoLanz, textoResumenLanz } from './logica';

const t = es.lanzamientos;
const ts = es.saltos;

interface Props extends PropsConLista {
  /** Lo escrito sin confirmar. Vive en App, para que ir a otra pantalla y volver no lo borre. */
  cifras: Cifras;
  alEscribir: (serieId: string, cifras: string) => void;
  /** Guarda los pesos que ofrece un ejercicio, en el catálogo (4.2). */
  alGuardarEjercicio: (ejercicio: Ejercicio) => void;
}

type HojaLanz =
  | { tipo: 'teclado'; serieId: string; estreno: boolean }
  | { tipo: 'intento'; serieId: string }
  /** Añadir lanzamientos a un ejercicio, a partir de la posición `en`. `seguidos`: al añadirlos, pasa al siguiente ejercicio vacío. */
  | { tipo: 'anadir'; indice: number; en: number; partida: ComoSeLanza & { intentos: number }; seguidos: boolean }
  | { tipo: 'objetivo' | 'quitar'; indice: number };

export function Lanzamientos(p: Props) {
  const { sesion, datos, cifras, alCambiar, alEscribir } = p;
  const { sesiones, referencias } = datos;
  const hojas = useHojas<HojaLanz>();
  const { hoja, cerrar } = hojas;
  /** Abre una hoja o el teclado, en la entrada de lo que ya esté abierto. */
  const ver = (h: HojaLanz) => (hoja ? hojas.cambiar(h) : hojas.abrir(h));

  const ejercicios = ejerciciosLanz(sesion);
  const enCatalogo = (e: EjercicioLanz) => datos.ejercicios.find((x) => x.id === e.ejercicio_id);
  const listaDePesos = (e: EjercicioLanz): ListaDePesos => {
    const ejercicio = enCatalogo(e);
    return {
      pesos: ejercicio?.pesos_g ?? [],
      alOfrecer: (peso_g) => ejercicio && p.alGuardarEjercicio(ofrecerPeso(ejercicio, peso_g)),
      alDejarDeOfrecer: (peso_g) => ejercicio && p.alGuardarEjercicio(dejarDeOfrecerPeso(ejercicio, peso_g)),
    };
  };
  const anteriores = useMemo(() => ejerciciosLanz(sesion).map((_, i) => seriesDeLaSemanaAnterior(datos, sesion, 'lanz', i) as SerieLanz[] | null), [datos, sesion]);
  const lunes = lunesDe(sesion.fecha);
  const semanaAnterior = useMemo(() => semanaAnteriorConEntrenos(datos, lunes)?.tipo ?? es.gimnasio.columnas.anterior, [datos, lunes]);
  const mejorAnterior = useMemo(() => mejoresAnteriores(sesiones, referencias, sesion), [sesiones, referencias, sesion]);
  const marcaDe = (e: EjercicioLanz, como: ComoSeLanza): number | null => {
    const clave = claveLanz(e.ejercicio_id, como);
    return clave === null ? null : mejorAnterior({ seccion: 'lanz', clave, mejorEs: 'mayor' });
  };
  const partidaDe = (indice: number) => partidaDeLanzamientos(sesiones, sesion, indice, enCatalogo(ejercicios[indice]!) ?? {});
  /** Con qué se lanza ahora: el próximo intento por hacer; si no queda ninguno, como el último. */
  const comoAhora = (indice: number): ComoSeLanza => ejercicios[indice]!.series.find((s) => s.estado === 'pendiente') ?? partidaDe(indice);

  const total = progresoSeccion({ tipo: 'lanz', ejercicios });
  const nulos = ejercicios.flatMap((e) => e.series).filter((s) => s.estado === 'nulo').length;
  const siguiente = siguienteLanzamiento(sesion);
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
    const i = siguienteSinLanzamientos(sesion, p.nuevosDesde);
    if (i !== null) verAnadir(i, true);
  }, []);

  const hechosDe = (e: EjercicioLanz) => e.series.filter((s) => s.estado === 'hecha' || s.estado === 'nulo').length;
  const quitar = (indice: number) => {
    if (hechosDe(ejercicios[indice]!) > 0) return ver({ tipo: 'quitar', indice });
    cerrar();
    alCambiar((s) => quitarEjercicioLanz(s, indice));
  };

  // ---------- Apuntar ----------

  const tocarDistancia = (serie: SerieLanz) => {
    // Uno hecho se corrige desde su distancia; en uno pendiente sigue lo que hubiera escrito.
    if (serie.estado === 'hecha') alEscribir(serie.id, String(serie.distancia_cm ?? ''));
    ver({ tipo: 'teclado', serieId: serie.id, estreno: true });
  };

  /** Solo descansa quien acaba de lanzar: corregir no reinicia el descanso. */
  const descansarTras = (e: EjercicioLanz, serie: SerieLanz) => {
    if (serie.estado === 'pendiente') p.alDescansar(e.descanso_s);
  };

  const apuntar = (e: EjercicioLanz, serie: SerieLanz) => {
    const cm = centimetrosDe(cifras[serie.id] ?? '');
    if (cm === null) return;
    alCambiar((s) => apuntarLanzamiento(s, serie.id, cm));
    alEscribir(serie.id, '');
    descansarTras(e, serie);
    cerrar();
  };

  const dejar = (serie: SerieLanz, estado: 'nulo' | 'pendiente' | 'no_realizada') => {
    alCambiar((s) => dejarLanzamiento(s, serie.id, estado));
    alEscribir(serie.id, '');
  };

  const marcarNulo = (e: EjercicioLanz, serie: SerieLanz) => {
    dejar(serie, 'nulo');
    descansarTras(e, serie);
    if (hoja) cerrar(); // el teclado o el menú
  };

  const enTeclado = foco && buscarLanzamiento(sesion, foco.serieId);
  const objetivoEnTeclado = enTeclado && objetivoDeLanz(enTeclado.ejercicio, enTeclado.serie);
  const enMenu = hoja?.tipo === 'intento' ? buscarLanzamiento(sesion, hoja.serieId) : null;
  const conIndice = hoja && 'indice' in hoja ? (ejercicios[hoja.indice] ?? null) : null;

  return (
    <div class="pantalla">
      <CabeceraSeccion
        tipo="lanz"
        sesion={sesion}
        editando={p.editando}
        datos={datos}
        ahora={p.ahora}
        alCambiar={alCambiar}
        cifras={[
          { nombre: t.lanzamientos, valor: es.gimnasio.hechas(total.hechas, total.total) },
          { nombre: ts.nulosCifra, valor: formatearEntero(nulos) },
        ]}
      />

      <div class="desplazable gimnasio-lista" ref={lista}>
        {sesion.es_dia_test && <BannerTest texto={ts.bannerTest} />}

        {ejercicios.map((e, i) => {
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
                {marca !== null && <span class="ejercicio-rm">{ts.pr(formatearMarca(marca), textoComoLanz(como))}</span>}
                <button class={e.objetivo_cm === null ? undefined : 'salto-con-objetivo'} onClick={() => ver({ tipo: 'objetivo', indice: i })}>
                  {textoObjetivoLanz(e)}
                </button>
                <button aria-label={ts.descansoAria(formatearDuracion(e.descanso_s))} onClick={() => alCambiar((s) => cambiarDescansoLanz(s, i))}>
                  {es.gimnasio.descanso(formatearDuracion(e.descanso_s))}
                </button>
              </div>

              {e.series.length === 0 ? <span class="ejercicio-vacio">{ts.sinIntentos}</span> : <ColumnasDistancia anterior={semanaAnterior} />}

              {e.series.map((s, j) => (
                <FilaDistancia
                  key={s.id}
                  serie={s}
                  numero={j + 1}
                  ejercicio={e.nombre}
                  color={colorDeDistancia(s, objetivoDeLanz(e, s))}
                  debajo={textoLanzamiento(s, e)}
                  anterior={textoAnteriorLanz(anteriores[i]?.[j], s)}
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
                <button onClick={() => verAnadir(i, false)}>{ts.masIntentos}</button>
                <ResumenIntentos lineas={resumenLanz(e).map(textoResumenLanz)} />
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
          contexto={ts.partes([enTeclado.ejercicio.nombre, ts.intento(enTeclado.posicion + 1), textoComoLanz(enTeclado.serie)])}
          nota={objetivoEnTeclado === null ? t.ayuda : es.carrera.conObjetivo(formatearMarca(objetivoEnTeclado))}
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
        <PieSeccion anadir={t.anadir} alAnadir={p.alAnadirEjercicio} editando={p.editando} alTerminar={p.alTerminar} />
      )}

      {hoja?.tipo === 'anadir' && conIndice && (
        <HojaLanzamientos
          key={hoja.indice}
          titulo={hoja.en >= conIndice.series.length ? ts.hojaIntentos.titulo(conIndice.nombre) : ts.hojaIntentos.tras(conIndice.nombre, hoja.en)}
          lista={listaDePesos(conIndice)}
          partida={hoja.partida}
          alAnadir={(cuantos, como) => {
            const ids = Array.from({ length: cuantos }, () => crypto.randomUUID());
            alCambiar((s) => insertarLanzamientos(s, hoja.indice, hoja.en, como, ids));
            const otro = hoja.seguidos ? siguienteSinLanzamientos(sesion, hoja.indice + 1) : null;
            if (otro === null) cerrar();
            else verAnadir(otro, true);
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'objetivo' && conIndice && (
        <HojaObjetivoLanz
          ejercicio={conIndice}
          pesos={listaDePesos(conIndice).pesos}
          peso_g={comoAhora(hoja.indice).peso_g}
          ultimoDe={(peso_g) => ultimoObjetivoLanz(sesiones, sesion, conIndice.ejercicio_id, peso_g)}
          marcaDe={(peso_g) => marcaDe(conIndice, { peso_g, gesto: comoAhora(hoja.indice).gesto })}
          hoy={fechaLocal(p.ahora)}
          alGuardar={(cm, peso_g) => {
            alCambiar((s) => ponerObjetivoLanz(s, hoja.indice, cm, peso_g));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {hoja?.tipo === 'quitar' && conIndice && (
        <HojaQuitar
          nombre={conIndice.nombre}
          sub={ts.quitarSub(hechosDe(conIndice))}
          alQuitar={() => {
            alCambiar((s) => quitarEjercicioLanz(s, hoja.indice));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}

      {enMenu && (
        <HojaLanzamiento
          key={enMenu.serie.id}
          titulo={ts.hojaIntento.titulo(enMenu.ejercicio.nombre, enMenu.posicion + 1, enMenu.ejercicio.series.length)}
          lista={listaDePesos(enMenu.ejercicio)}
          serie={enMenu.serie}
          diaTest={sesion.es_dia_test}
          marca_cm={marcaDe(enMenu.ejercicio, enMenu.serie)}
          detras={pendientesDetrasDeLanz(sesion, enMenu.serie.id)}
          alCambiar={(cambio) => alCambiar((s) => cambiarComoSeLanza(s, enMenu.serie.id, cambio))}
          alAplicar={(que) => alCambiar((s) => aplicarADetrasLanz(s, enMenu.serie.id, que))}
          alComentar={(texto) => alCambiar((s) => comentarLanzamiento(s, enMenu.serie.id, texto))}
          alAlternarTest={() => alCambiar((s) => alternarTestLanz(s, enMenu.serie.id))}
          alMarcarNulo={() => marcarNulo(enMenu.ejercicio, enMenu.serie)}
          alInsertar={() => {
            const { peso_g, gesto } = enMenu.serie;
            ver({ tipo: 'anadir', indice: enMenu.indice, en: enMenu.posicion + 1, partida: { intentos: 1, peso_g, gesto }, seguidos: false });
          }}
          alDejar={(estado) => {
            dejar(enMenu.serie, estado);
            cerrar();
          }}
          alEliminar={() => {
            alCambiar((s) => eliminarLanzamiento(s, enMenu.serie.id));
            cerrar();
          }}
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}
