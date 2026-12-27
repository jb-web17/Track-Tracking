// La app: abre los datos del dispositivo, guarda el entreno en curso con el
// autoguardado (sección 10), lleva la copia de trabajo de un entreno que se
// edita (4.4.1), hace el trabajo de «Tus datos» con el almacén (copias,
// importar, Excel) y decide qué pantalla se ve. Cada pantalla que se abre
// tiene su entrada en el historial: el gesto «atrás» vuelve a la anterior (atras.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../textos/es';
import { Almacen, type CopiaAutomatica, type Meta } from '../almacen/bd';
import { arrancar } from '../almacen/arranque';
import { crearAutoguardado } from '../almacen/autoguardado';
import { generarCopia, importarCopia, necesitaAvisoCopia, nombreArchivoCopiaAutomatica } from '../almacen/copias';
import { exportarExcel } from '../almacen/exportarExcel';
import { abiertaInstalada, pedirPersistencia } from '../almacen/persistencia';
import { borrarEjercicio, guardarEjercicioNuevo } from '../almacen/ejercicios';
import { borrarEntreno, cambiarMarca, guardarBorrador, guardarEdicion, terminarEntreno, type ResultadoEscritura, type ResultadoTerminarEntreno } from '../almacen/entreno';
import { aplicarEdicion, borrarSesion, hayCambios, type ResultadoEdicion } from '../dominio/edicion';
import { seccionDeTipo } from '../dominio/catalogo';
import { seHaUsado } from '../dominio/ejercicios';
import type { LineaMarcas } from '../dominio/listaDeMarcas';
import type { CambioDeMarca, ResultadoMarca } from '../dominio/marcas';
import type { EleccionesTest } from '../dominio/marcasDeTest';
import { fechaLocal, inicioDelDiaSiguiente, primeroDelMes } from '../dominio/fechas';
import { semanaConTipo } from '../dominio/semanas';
import { seriesDeSesion } from '../dominio/series';
import { anadirEjercicios, crearBorrador, crearBorradorAPosteriori, esAPosteriori } from '../dominio/sesion';
import { arrancarDescanso, type Descanso } from '../dominio/temporizador';
import type { Datos, Ejercicio, Fecha, Referencia, SeccionId, Sesion } from '../dominio/tipos';
import { Atras, type Capa } from './atras';
import { AtrasContexto, Navegacion, useAhora, useAtras, type Pestana } from './comunes';
import { BarraDescanso, OpcionPantalla, puedeSeguirEncendida, usePantallaEncendida, useVibrarAlAcabar } from './descanso';
import { Ejercicios } from './ejercicios/Ejercicios';
import type { Filtro } from './ejercicios/logica';
import { Carrera } from './carrera/Carrera';
import { Gimnasio, type Escritos } from './gimnasio/Gimnasio';
import { Inicio, type OpcionInicio } from './inicio/Inicio';
import { Lanzamientos } from './lanzamientos/Lanzamientos';
import { Marca, type PartidaMarca } from './marcas/Marca';
import { Detalle } from './marcas/Detalle';
import { DETALLE_AL_ABRIR, type EstadoDetalle } from './marcas/DetalleDias';
import { seccionesDe, type FiltroMarcas } from './marcas/logica';
import { Marcas } from './marcas/Marcas';
import { Resumen } from './resumen/Resumen';
import { Saltos } from './saltos/Saltos';
import type { PropsConLista } from './seccion';
import { VerEntreno } from './entreno/VerEntreno';
import { Sesion as PantallaSesion, type AccionesEdicion, type Destino, type EstadoGuardado } from './sesion/Sesion';
import { TusDatos, type ModoImportar } from './datos/TusDatos';
import type { Cifras } from './tiempo';
import { useVersionNueva, type VersionNueva } from './version';
import { Verticales } from './verticales/Verticales';
import { entornoNavegador, entregarArchivo, puedeCompartirArchivos, type Entrega } from './datos/entregar';

const TIPO_JSON = 'application/json';

type Carga =
  | { fase: 'cargando' }
  | { fase: 'error'; mensaje: string }
  | { fase: 'lista'; almacen: Almacen; datos: Datos; borrador: Sesion | null };

export function App() {
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' });
  const atras = useMemo(() => new Atras(window.history), []);
  // Aquí y no dentro: si una versión falla al abrir, la siguiente tiene que poder llegar.
  const version = useVersionNueva();

  // Al abrir (o recargar) la app, empieza en Inicio; si la recarga fue en una
  // pantalla interior, retrocede hasta la primera entrada mientras carga.
  useEffect(() => {
    const alPopstate = (e: PopStateEvent) => atras.alPopstate(e.state);
    window.addEventListener('popstate', alPopstate);
    atras.arrancar();
    return () => window.removeEventListener('popstate', alPopstate);
  }, [atras]);

  const abrir = useCallback(async () => {
    setCarga({ fase: 'cargando' });
    try {
      const almacen = await Almacen.abrir();
      const r = await arrancar(almacen, Date.now());
      setCarga(r.ok ? { fase: 'lista', almacen, datos: r.datos, borrador: r.borrador } : { fase: 'error', mensaje: r.error });
    } catch {
      setCarga({ fase: 'error', mensaje: es.app.errorAbrir });
    }
  }, []);

  useEffect(() => {
    void abrir();
  }, [abrir]);

  if (carga.fase === 'cargando') {
    return (
      <div class="app">
        <div class="centro texto-suave">{es.app.cargando}</div>
      </div>
    );
  }
  if (carga.fase === 'error') {
    return (
      <div class="app">
        <div class="centro">
          <span class="fin-sub">{carga.mensaje}</span>
          <button class="boton boton-borde" onClick={() => void abrir()}>
            {es.app.reintentar}
          </button>
          {version.hay && (
            <button class="boton boton-acento" onClick={version.actualizar}>
              {es.version.actualizar}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <AtrasContexto.Provider value={atras}>
      <AppAbierta almacen={carga.almacen} datosIniciales={carga.datos} borradorInicial={carga.borrador} version={version} />
    </AtrasContexto.Provider>
  );
}

/** Dónde está el entreno que se ve: el que está en curso o la copia de trabajo del que se edita. */
type Entreno = 'sesion' | 'editar';

type Ruta =
  | { nombre: Pestana }
  /** Ver un entreno guardado. `antes`: a dónde se vuelve si, al editarlo, se borra. */
  | { nombre: 'ver'; id: string; antes: Destino }
  /** `editar`: modo edición de un entreno guardado (4.4.1). `soloTerminar`: «Terminar entreno», abierto desde una sección. */
  | { nombre: Entreno; soloTerminar?: boolean }
  /** `serie`: la que se viene a corregir desde Marcas, que sale señalada. `nuevoBloque`: en Carrera, se abre «Nuevo bloque» al entrar, si no hay ninguno. */
  | { nombre: 'seccion'; seccion: SeccionId; entreno: Entreno; serie?: string; nuevoBloque?: boolean }
  /** El detalle de una línea de Marcas. */
  | { nombre: 'detalle'; linea: LineaMarcas }
  /** Nueva marca o corregir una. `debajo`: la pantalla desde la que se abrió (Marcas, un detalle o Gimnasio). */
  | { nombre: 'marca'; abrir: Referencia | PartidaMarca; debajo: Capa | null }
  | { nombre: 'datos' }
  /** Lista de ejercicios, para añadirlos a `entreno`. `debajo`: la pantalla desde la que se abrió; `desde`: la sección, si fue una. */
  | { nombre: 'ejercicios'; filtro: Filtro; entreno: Entreno; debajo: Capa | null; desde: SeccionId | null };

/** En cada sección, la posición del primer ejercicio recién añadido, para abrir sola la hoja con la que se empieza. */
type NuevosDesde = Readonly<Partial<Record<SeccionId, number>>>;

/** El entreno guardado que se edita y su copia de trabajo, que no se autoguarda (4.4.1). */
interface Edicion {
  original: Sesion;
  copia: Sesion;
}

interface PropsAppAbierta {
  almacen: Almacen;
  datosIniciales: Datos;
  borradorInicial: Sesion | null;
  version: VersionNueva;
}

function AppAbierta({ almacen, datosIniciales, borradorInicial, version }: PropsAppAbierta) {
  const [datos, setDatos] = useState(datosIniciales);
  const [borrador, setBorrador] = useState(borradorInicial);
  // La versión más reciente del borrador, sin esperar a que Preact vuelva a pintar.
  const borradorRef = useRef(borradorInicial);
  const [ruta, setRuta] = useState<Ruta>({ nombre: 'inicio' });
  const [guardado, setGuardado] = useState<EstadoGuardado>('guardado');
  const ahora = useAhora(30_000);
  const hoy = fechaLocal(ahora);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [copias, setCopias] = useState<CopiaAutomatica[]>([]);
  const puedeCompartir = useMemo(() => puedeCompartirArchivos(entornoNavegador(), 'copia.json', TIPO_JSON), []);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  // El día elegido y el mes del calendario viven aquí: al volver de editar un entreno, siguen donde estaban.
  const [diaElegido, setDiaElegido] = useState<Fecha>(hoy);
  const [mesCalendario, setMesCalendario] = useState<Fecha>(() => primeroDelMes(hoy));
  const atras = useAtras();
  // La edición más reciente, para el «atrás», que llega fuera del pintado.
  const edicionRef = useRef(edicion);
  edicionRef.current = edicion;
  /** «Atrás» quiso salir de la edición con cambios sin guardar: se enseña «¿Salir sin guardar?» (sin entrada en el historial). */
  const [preguntaSalir, setPreguntaSalir] = useState(false);
  /** Al acabar la edición se vuelve a la pantalla desde la que se abrió o, si se borra el entreno, a la de antes. */
  const edicionDesde = useRef<{ desde: Destino; trasBorrar: Destino } | null>(null);
  /** Cuánto se ha bajado en el entreno que se ve. */
  const posicionVer = useRef(0);
  // De Marcas: el filtro y cuánto se ha bajado en la lista. Al abrir una marca y volver, siguen igual.
  const [filtroMarcas, setFiltroMarcas] = useState<FiltroMarcas>('todos');
  const posicionMarcas = useRef(0);
  // Del detalle de una marca: la clave, el periodo y el día elegidos. Al ver un entreno y volver, siguen igual.
  const [detalle, setDetalle] = useState<EstadoDetalle>(DETALLE_AL_ABRIR);
  const posicionDetalle = useRef(0);
  // La semana que enseña el Resumen (su lunes) y cuánto se ha bajado. `null`: la última con entrenos.
  const [semanaResumen, setSemanaResumen] = useState<Fecha | null>(null);
  const posicionResumen = useRef(0);
  /** Las secciones desplegadas en el Resumen. Se abre con todas plegadas. */
  const [abiertasResumen, setAbiertasResumen] = useState<readonly SeccionId[]>([]);

  // Del entreno en curso, sin guardarse: el descanso entre series y la pantalla encendida (4.4).
  const [descanso, setDescanso] = useState<Descanso | null>(null);
  const [encendida, setEncendida] = useState(false);
  useVibrarAlAcabar(descanso);
  usePantallaEncendida(encendida);
  // Lo escrito sin confirmar: en Gimnasio, los kg y las repeticiones; en Carrera y Saltos, las cifras del tiempo o la distancia.
  const [escritos, setEscritos] = useState<Escritos>({});
  const [cifras, setCifras] = useState<Cifras>({});
  const escribirCifras = (serieId: string, nuevas: string) => setCifras((x) => ({ ...x, [serieId]: nuevas }));
  const nuevosDesde = useRef<NuevosDesde>({});

  /** Lo que no se guarda de un entreno se olvida al guardarlo, al descartarlo o al importar. */
  const olvidarEntreno = () => {
    setDescanso(null);
    setEncendida(false);
    setEscritos({});
    setCifras({});
    nuevosDesde.current = {};
  };

  /** Abre una pantalla con su entrada en el historial; «atrás» vuelve a `anterior`. Desde una hoja, ocupa la entrada de la hoja. */
  const abrirPantalla = (r: Ruta, anterior: Ruta = { nombre: 'inicio' }, extra: Partial<Capa> = {}) => {
    setRuta(r);
    atras.abrir({ alQuitar: () => setRuta(anterior), ...extra });
  };

  // El estado de la copia se relee al cambiar los datos o de pantalla (para el aviso de 14 días).
  useEffect(() => {
    void almacen.leerMeta().then(setMeta);
  }, [almacen, datos, ruta.nombre]);

  // Las copias automáticas solo hacen falta en «Tus datos».
  useEffect(() => {
    if (ruta.nombre === 'datos') void almacen.copiasAutomaticas().then(setCopias);
  }, [almacen, ruta.nombre]);

  // Que el navegador no borre los datos (sección 10): al instalar la app y al abrirla instalada.
  useEffect(() => {
    if (abiertaInstalada()) void pedirPersistencia();
    const alInstalar = () => void pedirPersistencia();
    window.addEventListener('appinstalled', alInstalar);
    return () => window.removeEventListener('appinstalled', alInstalar);
  }, []);

  const auto = useMemo(() => {
    const a = crearAutoguardado(
      async (s) => {
        await guardarBorrador(almacen, s, Date.now());
        if (!a.hayPendiente()) setGuardado('guardado');
      },
      { alFallar: () => setGuardado('error') },
    );
    return a;
  }, [almacen]);

  // Al salir de la app (cambiar de aplicación, bloquear el móvil) se escribe ya lo pendiente.
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') void auto.vaciar();
    };
    const alSalir = () => void auto.vaciar();
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', alSalir);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', alSalir);
    };
  }, [auto]);

  const ponerBorrador = (s: Sesion | null) => {
    borradorRef.current = s;
    setBorrador(s);
  };

  /** Cada cambio del entreno en curso se autoguarda (como mucho 1 s después). */
  const cambiarBorrador = (cambio: (s: Sesion) => Sesion) => {
    const actual = borradorRef.current;
    if (!actual) return;
    const nuevo = cambio(actual);
    ponerBorrador(nuevo);
    setGuardado('guardando');
    auto.programar(nuevo);
  };

  /**
   * «Iniciar entreno». Con «Gimnasio» y «Saltos» sigue hasta la lista de ejercicios y con «Carrera», hasta
   * «Nuevo bloque»; con «Lanzamientos», cuando exista su pantalla.
   */
  const iniciar = (opcion: OpcionInicio, es_dia_test: boolean) => {
    if (!borradorRef.current) {
      const t = Date.now();
      const nuevo = { ...crearBorrador(crypto.randomUUID(), t, fechaLocal(t)), es_dia_test };
      ponerBorrador(nuevo);
      setGuardado('guardando');
      auto.programar(nuevo);
      void auto.vaciar(); // el entreno existe en la base desde el primer momento
    }
    abrirPantalla({ nombre: 'sesion' });
    if (opcion === 'libre') return;
    if (opcion !== 'carrera') abrirLista(opcion, 'sesion');
    else abrirPantalla({ nombre: 'seccion', seccion: 'carrera', entreno: 'sesion', nuevoBloque: true }, { nombre: 'sesion' });
  };

  /** «Añadir entreno este día» (4.4.1): un borrador con esa fecha y esa hora. Solo si no hay otro en curso. */
  const anadirPasado = (fecha: Fecha, inicio_ms: number) => {
    if (borradorRef.current) return;
    const nuevo = crearBorradorAPosteriori(crypto.randomUUID(), fecha, inicio_ms, Date.now());
    ponerBorrador(nuevo);
    setGuardado('guardando');
    auto.programar(nuevo);
    void auto.vaciar();
    abrirPantalla({ nombre: 'sesion' });
  };

  // ---------- Editar un entreno guardado (4.4.1) ----------

  /** Ver un entreno guardado, desde Inicio, desde el Resumen o desde el detalle de una marca. */
  const abrirVer = (s: Sesion, anterior: Ruta, boton: string) => {
    posicionVer.current = 0;
    abrirPantalla({ nombre: 'ver', id: s.id, antes: { capa: atras.pantalla, boton } }, anterior);
  };

  /** `anterior`: la pantalla que se ve ahora, a la que se vuelve al acabar. `boton`: cómo lo dice la pantalla final. */
  const abrirEdicion = (s: Sesion, anterior: Ruta, boton: string) => {
    const desde: Destino = { capa: atras.pantalla, boton };
    edicionDesde.current = { desde, trasBorrar: anterior.nombre === 'ver' ? anterior.antes : desde };
    setEdicion({ original: s, copia: structuredClone(s) });
    setPreguntaSalir(false);
    abrirPantalla({ nombre: 'editar' }, anterior, {
      // Al salir, la copia de trabajo se tira.
      alQuitar: () => {
        setEdicion(null);
        setPreguntaSalir(false);
        setRuta(anterior);
      },
      // Con cambios sin guardar, se queda y pregunta. El navegador ya retrocedió: aquí no se apila nada.
      retener: () => {
        const e = edicionRef.current;
        if (!e || !hayCambios(e.original, e.copia)) return false;
        setPreguntaSalir(true);
        return true;
      },
    });
  };

  const accionesEdicion: AccionesEdicion | undefined = edicion
    ? {
        original: edicion.original,
        preparar: (accion, elecciones) =>
          accion === 'guardar' ? aplicarEdicion(datos, edicion.copia, Date.now(), elecciones) : borrarSesion(datos, edicion.original.id, Date.now()),
        guardar: (elecciones) => escribirEdicion(() => guardarEdicion(almacen, edicion.copia, Date.now(), elecciones)),
        borrar: () => escribirEdicion(() => borrarEntreno(almacen, edicion.original.id, Date.now())),
        preguntaSalir,
        alCerrarPregunta: () => setPreguntaSalir(false),
      }
    : undefined;

  /** Guarda o borra; si sale bien, la copia de trabajo ya no hace falta (la pantalla enseña el final). */
  const escribirEdicion = async (escribir: () => Promise<ResultadoEdicion>): Promise<ResultadoEdicion> => {
    const r = await escribir();
    if (r.ok) {
      setDatos(r.datos);
      setEdicion(null);
    }
    return r;
  };

  // ---------- Marcas ----------

  const abrirMarca = (abrir: Referencia | PartidaMarca, anterior: Ruta) => abrirPantalla({ nombre: 'marca', abrir, debajo: atras.pantalla }, anterior);

  const escribirMarca = async (cambio: CambioDeMarca): Promise<ResultadoMarca> => {
    try {
      await auto.vaciar();
      const r = await cambiarMarca(almacen, cambio, Date.now());
      if (r.ok) setDatos(r.datos);
      return r;
    } catch {
      return { ok: false, error: es.marcas.errorGuardar };
    }
  };

  /** «Corregir en el entreno»: lo abre en edición y, si su sección ya tiene pantalla, en su serie. «Atrás» desde el entreno vuelve al detalle. */
  const corregirEnEntreno = (sesion: Sesion, serie: string, detalle: Ruta) => {
    abrirEdicion(sesion, detalle, es.sesion.fin.volverMarcas);
    const seccion = seriesDeSesion(sesion).find((c) => c.serie.id === serie)?.seccion;
    if (seccion) abrirPantalla({ nombre: 'seccion', seccion, entreno: 'editar', serie }, { nombre: 'editar' });
  };

  // ---------- Lista de ejercicios ----------

  const cambiarEdicion = (cambio: (s: Sesion) => Sesion) => setEdicion((e) => (e ? { ...e, copia: cambio(e.copia) } : e));
  const cambiarEntreno: Record<Entreno, (cambio: (s: Sesion) => Sesion) => void> = { sesion: cambiarBorrador, editar: cambiarEdicion };

  const abrirLista = (filtro: Filtro, entreno: Entreno, desde: SeccionId | null = null) =>
    abrirPantalla({ nombre: 'ejercicios', filtro, entreno, debajo: atras.arriba, desde }, desde ? { nombre: 'seccion', seccion: desde, entreno } : { nombre: entreno });

  const anadirAlEntreno = (entreno: Entreno, sesion: Sesion, nuevos: Ejercicio[]) => {
    const primeros = nuevos.map((e): NuevosDesde => {
      const seccion = seccionDeTipo(e.tipo);
      return { [seccion]: sesion.secciones.find((s) => s.tipo === seccion)?.ejercicios.length ?? 0 };
    });
    // Si en una sección ya había alguno nuevo sin ver, se empieza por él.
    nuevosDesde.current = Object.assign({}, ...primeros, nuevosDesde.current);
    cambiarEntreno[entreno]((s) => anadirEjercicios(s, nuevos, datos.ejercicios));
  };

  /** Guarda un ejercicio nuevo en el catálogo. Se queda aunque luego se descarte el entreno. */
  const crearEjercicio = async (ejercicio: Ejercicio): Promise<ResultadoEscritura> => {
    try {
      const r = await guardarEjercicioNuevo(almacen, ejercicio, Date.now());
      // Solo el catálogo: lo demás no ha cambiado, y lo leído puede llevar el entreno en curso de hace un segundo.
      if (r.ok) setDatos((d) => ({ ...d, ejercicios: r.datos.ejercicios }));
      return r;
    } catch {
      return { ok: false, error: es.nuevoEjercicio.errorGuardar };
    }
  };

  const terminar = async (elecciones: EleccionesTest): Promise<ResultadoTerminarEntreno> => {
    const actual = borradorRef.current;
    if (!actual) return { ok: false, error: es.guardar.yaGuardada };
    await auto.vaciar();
    const r = await terminarEntreno(almacen, actual, Date.now(), elecciones);
    if (r.ok) {
      olvidarEntreno();
      setDatos(r.datos);
      ponerBorrador(null); // con el primer entreno guardado, terminarEntreno pide la persistencia
      setSemanaResumen(null);
      setAbiertasResumen([]);
      posicionResumen.current = 0;
    }
    return r;
  };

  const descartar = async () => {
    const actual = borradorRef.current;
    if (!actual) return;
    // Primero se escribe lo pendiente: así ninguna escritura tardía resucita el borrador.
    await auto.vaciar();
    await almacen.borrarBorrador(actual.id);
    olvidarEntreno();
    ponerBorrador(null);
    setDatos((d) => ({ ...d, sesiones: d.sesiones.filter((s) => s.id !== actual.id) }));
  };

  const elegirTipoSemana = async (lunes: Fecha, tipo: string) => {
    const t = Date.now();
    const semana = semanaConTipo(datos.semanas, datos.ciclos, lunes, tipo, t);
    await almacen.guardar('semanas', [semana], t);
    setDatos((d) => ({ ...d, semanas: [...d.semanas.filter((s) => s.id !== semana.id), semana] }));
  };

  /** La lista de pértigas del usuario (4.1). Los intentos ya apuntados llevan su propio texto: no cambian. */
  const guardarPertigas = async (pertigas: string[]) => {
    const t = Date.now();
    const ajustes = { ...datos.ajustes, pertigas, actualizado_en: t };
    setDatos((d) => ({ ...d, ajustes }));
    await almacen.aplicarCambios({ ajustes }, t);
  };

  /** El entreno en curso y el que se edita: lo que aún no está en `datos`. */
  const abiertos = [borrador, edicion?.copia].filter((s): s is Sesion => s != null);

  const borrarDelCatalogo = async (id: string): Promise<ResultadoEscritura> => {
    const r = await borrarEjercicio(almacen, id, abiertos, Date.now());
    if (r.ok) setDatos((d) => ({ ...d, ejercicios: r.datos.ejercicios }));
    return r;
  };

  /** Un cambio en un ejercicio del catálogo: los pesos que ofrece o si está archivado (4.2). */
  const guardarEjercicio = async (ejercicio: Ejercicio) => {
    const t = Date.now();
    const cambiado = { ...ejercicio, actualizado_en: t };
    // Primero se guarda: si falla, la pantalla no enseña un cambio que no está.
    await almacen.aplicarCambios({ guardar: { ejercicios: [cambiado] } }, t);
    setDatos((d) => ({ ...d, ejercicios: d.ejercicios.map((e) => (e.id === cambiado.id ? cambiado : e)) }));
  };

  /**
   * Guarda una copia de seguridad: con el menú de compartir o descargándola.
   * Cuenta como hecha solo si el archivo sale de la app (sección 10).
   */
  const guardarCopia = async (soloDescargar = false): Promise<Entrega | 'error'> => {
    try {
      await auto.vaciar(); // que la copia lleve el entreno en curso tal como está
      const t = Date.now();
      const { nombre, texto } = await generarCopia(almacen, t, fechaLocal(t));
      const entrega = await entregarArchivo(nombre, new Blob([texto], { type: TIPO_JSON }), undefined, soloDescargar);
      if (entrega !== 'cancelado') await almacen.marcarCopiaHecha(Date.now());
      setMeta(await almacen.leerMeta());
      return entrega;
    } catch {
      return 'error';
    }
  };

  const posponerAviso = async () => {
    await almacen.posponerAvisoCopia(inicioDelDiaSiguiente(Date.now()));
    setMeta(await almacen.leerMeta());
  };

  /** «Ahora no» en el aviso de versión nueva: calla hasta que se vuelva a abrir la app. */
  const [versionPospuesta, setVersionPospuesta] = useState(false);

  /** Se mira en la base: otra ventana puede tener un entreno en curso, y seguiría con la versión de antes. */
  const actualizarApp = async (): Promise<boolean> => {
    if (await almacen.borradorActual()) return false;
    version.actualizar();
    return true;
  };

  // Actualizada en otra ventana: esta se pone al día en cuanto está en Inicio y sin entreno en curso.
  const puedeRecargarse = version.activada && ruta.nombre === 'inicio' && borrador === null;
  useEffect(() => {
    if (puedeRecargarse) version.actualizar();
  }, [puedeRecargarse]);

  /** El Excel no cuenta como copia de seguridad: no se puede importar. */
  const exportarAExcel = async (): Promise<Entrega | 'error'> => {
    try {
      await auto.vaciar();
      const { nombre, archivo } = await exportarExcel(almacen, fechaLocal(Date.now()));
      return await entregarArchivo(nombre, archivo);
    } catch {
      return 'error';
    }
  };

  /** Importa una copia (11.2). La hoja roja de «Reemplazar todo» ya avisó del entreno en curso. */
  const importar = async (texto: string, modo: ModoImportar) => {
    await auto.vaciar(); // ninguna escritura tardía del entreno en curso pisa lo importado
    const r = await importarCopia(almacen, texto, modo, Date.now(), { confirmaPerderEntreno: true });
    if (r.ok) {
      // Lo importado ya está guardado. Si falla al volver a leerlo, se recarga la app, que lo lee al abrir.
      try {
        const abierta = await arrancar(almacen, Date.now());
        if (abierta.ok) {
          olvidarEntreno();
          setDatos(abierta.datos);
          ponerBorrador(abierta.borrador);
        }
        setCopias(await almacen.copiasAutomaticas());
        setMeta(await almacen.leerMeta());
      } catch {
        location.reload();
      }
    }
    return r;
  };

  /** Una copia automática se descarga tal cual. No cuenta como copia hecha: no es el estado actual. */
  const descargarAutomatica = async (c: CopiaAutomatica) => {
    await entregarArchivo(nombreArchivoCopiaAutomatica(c.creado_en), new Blob([c.texto], { type: TIPO_JSON }), undefined, true);
  };

  /** Pestañas: de Inicio a Marcas o Resumen se apila una entrada; entre ellas se sustituye; «Inicio» es «atrás». */
  const elegirPestana = (p: Pestana) => {
    if (p === ruta.nombre) return;
    if (p === 'inicio') return atras.atras();
    const capa = { alQuitar: () => setRuta({ nombre: 'inicio' }) };
    if (ruta.nombre === 'inicio') atras.abrir(capa);
    else atras.sustituir(capa);
    setRuta({ nombre: p });
  };
  const volver = () => atras.atras();
  /** Tocar la tarjeta de una sección. Lanzamientos aún no tiene pantalla. */
  const abrirSeccion = (seccion: SeccionId, entreno: Entreno) => abrirPantalla({ nombre: 'seccion', seccion, entreno }, { nombre: entreno });
  const descansar = (segundos: number) => {
    if (enDirecto) setDescanso(arrancarDescanso(segundos, Date.now()));
  };

  // El descanso y la pantalla encendida solo tienen sentido en directo (4.4.1).
  const enDirecto = borrador !== null && !esAPosteriori(borrador);
  const barraDescanso = enDirecto && descanso ? <BarraDescanso descanso={descanso} alCambiar={setDescanso} /> : null;
  const opcionPantalla = enDirecto && puedeSeguirEncendida() ? <OpcionPantalla activa={encendida} alCambiar={setEncendida} /> : null;

  /** La pantalla de una sección, del entreno en curso o del que se edita. */
  const pantallaDeSeccion = ({ seccion, entreno, serie, nuevoBloque }: Extract<Ruta, { nombre: 'seccion' }>) => {
    const editando = entreno === 'editar';
    const sesion = editando ? edicion?.copia : borrador;
    if (!sesion) return null;
    const aqui: Ruta = { nombre: 'seccion', seccion, entreno };
    const comun: PropsConLista = {
      sesion,
      editando,
      datos,
      ahora,
      alCambiar: cambiarEntreno[entreno],
      alDescansar: (segundos) => !editando && descansar(segundos),
      serieSenalada: serie ?? null,
      alTerminar: () => abrirPantalla({ nombre: entreno, soloTerminar: true }, aqui),
      descanso: editando ? null : barraDescanso,
      opciones: editando ? null : opcionPantalla,
      nuevosDesde: nuevosDesde.current[seccion] ?? null,
      alVerNuevos: () => {
        const { [seccion]: _, ...resto } = nuevosDesde.current;
        nuevosDesde.current = resto;
      },
      alAnadirEjercicio: () => abrirLista(seccion, entreno, seccion),
    };
    switch (seccion) {
      case 'gym':
        return (
          <Gimnasio
            {...comun}
            escritos={escritos}
            alEscribir={(serieId, escrito) => setEscritos((e) => ({ ...e, [serieId]: escrito }))}
            alEscribirRM={(ejercicio_id) => abrirMarca({ seccion: 'gym', ejercicio_id, fecha: sesion.fecha }, aqui)}
          />
        );
      case 'carrera':
        return <Carrera {...comun} tiempos={cifras} alEscribir={escribirCifras} nuevoBloque={nuevoBloque ?? false} />;
      case 'horiz':
        return <Saltos {...comun} cifras={cifras} alEscribir={escribirCifras} />;
      case 'vert':
        return <Verticales {...comun} alGuardarPertigas={(pertigas) => void guardarPertigas(pertigas)} />;
      case 'lanz':
        return <Lanzamientos {...comun} cifras={cifras} alEscribir={escribirCifras} alGuardarEjercicio={(e) => void guardarEjercicio(e)} />;
    }
  };

  let pantalla;
  let pestana: Pestana | null = null;
  switch (ruta.nombre) {
    case 'inicio':
      pestana = 'inicio';
      pantalla = (
        <Inicio
          datos={datos}
          borrador={borrador}
          hoy={hoy}
          ahora={ahora}
          elegido={diaElegido}
          alElegirDia={setDiaElegido}
          mes={mesCalendario}
          alCambiarMes={setMesCalendario}
          alIniciar={iniciar}
          alContinuar={() => abrirPantalla({ nombre: 'sesion' })}
          alVer={(s) => abrirVer(s, { nombre: 'inicio' }, es.sesion.fin.volverInicio)}
          alAnadirPasado={anadirPasado}
          alDescartarEnCurso={descartar}
          alElegirTipoSemana={elegirTipoSemana}
          avisoCopia={meta !== null && necesitaAvisoCopia(meta, ahora)}
          alGuardarCopia={() => guardarCopia()}
          alPosponerAviso={() => void posponerAviso()}
          versionNueva={version.hay && !versionPospuesta}
          alActualizar={actualizarApp}
          alPosponerVersion={() => setVersionPospuesta(true)}
          alAbrirDatos={() => abrirPantalla({ nombre: 'datos' })}
        />
      );
      break;
    case 'datos':
      pantalla = (
        <TusDatos
          datos={datos}
          borrador={borrador}
          meta={meta}
          copias={copias}
          puedeCompartir={puedeCompartir}
          alGuardarCopia={guardarCopia}
          alExportarExcel={exportarAExcel}
          alImportar={importar}
          alDescargarAutomatica={descargarAutomatica}
        />
      );
      break;
    case 'marcas':
      pestana = 'marcas';
      pantalla = (
        <Marcas
          datos={datos}
          hoy={hoy}
          filtro={filtroMarcas}
          alFiltrar={setFiltroMarcas}
          posicion={posicionMarcas}
          alAnadir={() => abrirMarca({ seccion: seccionesDe(filtroMarcas)[0]!, ejercicio_id: null, fecha: hoy }, { nombre: 'marcas' })}
          alAbrir={(linea) => {
            setDetalle(DETALLE_AL_ABRIR);
            posicionDetalle.current = 0;
            abrirPantalla({ nombre: 'detalle', linea }, { nombre: 'marcas' });
          }}
        />
      );
      break;
    case 'detalle': {
      const { linea } = ruta;
      pantalla = (
        <Detalle
          linea={linea}
          datos={datos}
          enCurso={borrador}
          hoy={hoy}
          alAnadir={(clave) => abrirMarca({ seccion: linea.seccion, ejercicio_id: null, fecha: hoy, ...(clave === undefined ? {} : { clave }) }, ruta)}
          alEditar={(marca) => abrirMarca(marca, ruta)}
          alCorregir={(sesion, serie) => corregirEnEntreno(sesion, serie, ruta)}
          alEscribir={escribirMarca}
          estado={detalle}
          alCambiar={(cambio) => setDetalle((x) => ({ ...x, ...cambio }))}
          posicion={posicionDetalle}
          alVer={(s) => abrirVer(s, ruta, es.sesion.fin.volverMarcas)}
          alVolver={volver}
        />
      );
      break;
    }
    case 'marca': {
      const { abrir, debajo } = ruta;
      pantalla = <Marca datos={datos} enCurso={borrador} hoy={hoy} abrir={abrir} alEscribir={escribirMarca} alGuardarEjercicio={(e) => void guardarEjercicio(e)} alVolver={volver} alAcabar={() => atras.volverA(debajo)} />;
      break;
    }
    case 'resumen':
      pestana = 'resumen';
      pantalla = (
        <Resumen
          datos={datos}
          hoy={hoy}
          semana={semanaResumen}
          alElegirSemana={setSemanaResumen}
          posicion={posicionResumen}
          abiertas={abiertasResumen}
          alDesplegar={(s) => setAbiertasResumen((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))}
          alAbrirEntreno={(s) => abrirVer(s, { nombre: 'resumen' }, es.sesion.fin.volverResumen)}
          alDefinirSemana={(lunes) => {
            setDiaElegido(lunes);
            setMesCalendario(primeroDelMes(lunes));
            atras.atras(); // como la pestaña Inicio
          }}
        />
      );
      break;
    case 'ver': {
      const vista = datos.sesiones.find((s) => s.id === ruta.id);
      pantalla = vista && (
        <VerEntreno sesion={vista} datos={datos} hoy={hoy} posicion={posicionVer} alEditar={() => abrirEdicion(vista, ruta, es.sesion.fin.volverEntreno)} alVolver={volver} />
      );
      break;
    }
    case 'sesion':
      pantalla = (
        <PantallaSesion
          key="sesion"
          sesion={borrador}
          datos={datos}
          hoy={hoy}
          ahora={ahora}
          guardado={guardado}
          alCambiar={cambiarBorrador}
          alTerminar={terminar}
          alDescartar={descartar}
          alAbrirSeccion={(tipo: SeccionId) => abrirSeccion(tipo, 'sesion')}
          alAnadirEjercicio={() => abrirLista('todos', 'sesion')}
          soloTerminar={ruta.soloTerminar}
          descanso={barraDescanso}
          opciones={opcionPantalla}
        />
      );
      break;
    case 'editar':
      pantalla = (
        <PantallaSesion
          key="editar"
          sesion={edicion?.copia ?? null}
          edicion={accionesEdicion}
          datos={datos}
          hoy={hoy}
          ahora={ahora}
          guardado="guardado"
          alCambiar={cambiarEdicion}
          alAbrirSeccion={(tipo: SeccionId) => abrirSeccion(tipo, 'editar')}
          alAnadirEjercicio={() => abrirLista('todos', 'editar')}
          desde={edicionDesde.current?.desde}
          trasBorrar={edicionDesde.current?.trasBorrar}
          soloTerminar={ruta.soloTerminar}
        />
      );
      break;
    case 'seccion':
      pantalla = pantallaDeSeccion(ruta);
      break;
    case 'ejercicios': {
      const { entreno, filtro, debajo, desde } = ruta;
      const sesion = entreno === 'editar' ? edicion?.copia : borrador;
      pantalla = sesion && (
        <Ejercicios
          ejercicios={datos.ejercicios}
          sesion={sesion}
          filtroInicial={filtro}
          alAnadir={(nuevos) => anadirAlEntreno(entreno, sesion, nuevos)}
          alCrear={crearEjercicio}
          alArchivar={(e, archivado) => guardarEjercicio({ ...e, archivado })}
          seUsa={(id) => seHaUsado(id, datos, abiertos)}
          alBorrar={borrarDelCatalogo}
          alVolverAlEntreno={() => atras.volverA(debajo)}
          desde={desde}
        />
      );
      break;
    }
  }

  return (
    <div class="app">
      {pantalla}
      {pestana && <Navegacion actual={pestana} alElegir={elegirPestana} />}
    </div>
  );
}
