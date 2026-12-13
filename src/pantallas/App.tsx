// La app: abre los datos del dispositivo, guarda el entreno en curso con el
// autoguardado (sección 10), hace el trabajo de «Tus datos» con el almacén
// (copias, importar, Excel) y decide qué pantalla se ve.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../textos/es';
import { Almacen, type CopiaAutomatica, type Meta } from '../almacen/bd';
import { arrancar } from '../almacen/arranque';
import { crearAutoguardado } from '../almacen/autoguardado';
import { generarCopia, importarCopia, necesitaAvisoCopia, nombreArchivoCopiaAutomatica } from '../almacen/copias';
import { exportarExcel } from '../almacen/exportarExcel';
import { abiertaInstalada, pedirPersistencia } from '../almacen/persistencia';
import { guardarBorrador, terminarEntreno, type ResultadoTerminarEntreno } from '../almacen/entreno';
import { fechaLocal, inicioDelDiaSiguiente } from '../dominio/fechas';
import { semanaConTipo } from '../dominio/semanas';
import { crearBorrador } from '../dominio/sesion';
import type { Datos, Fecha, SeccionId, Sesion } from '../dominio/tipos';
import { Navegacion, Provisional, useAhora, type Pestana } from './comunes';
import { Inicio, type OpcionInicio } from './inicio/Inicio';
import { Sesion as PantallaSesion, type EstadoGuardado } from './sesion/Sesion';
import { TusDatos, type ModoImportar } from './datos/TusDatos';
import { entornoNavegador, entregarArchivo, puedeCompartirArchivos, type Entrega } from './datos/entregar';

const TIPO_JSON = 'application/json';

type Carga =
  | { fase: 'cargando' }
  | { fase: 'error'; mensaje: string }
  | { fase: 'lista'; almacen: Almacen; datos: Datos; borrador: Sesion | null };

export function App() {
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' });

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
        </div>
      </div>
    );
  }
  return <AppAbierta almacen={carga.almacen} datosIniciales={carga.datos} borradorInicial={carga.borrador} />;
}

type Ruta =
  | { nombre: Pestana }
  | { nombre: 'sesion' }
  | { nombre: 'datos' }
  | { nombre: 'provisional'; titulo: string };

interface PropsAppAbierta {
  almacen: Almacen;
  datosIniciales: Datos;
  borradorInicial: Sesion | null;
}

function AppAbierta({ almacen, datosIniciales, borradorInicial }: PropsAppAbierta) {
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

  // La opción elegida («Gimnasio», «Carrera»…) abrirá la lista de ejercicios
  // filtrada cuando esa lista exista (próximo bloque). Por ahora, todas abren la sesión.
  const iniciar = (_opcion: OpcionInicio) => {
    if (!borradorRef.current) {
      const t = Date.now();
      const nuevo = crearBorrador(crypto.randomUUID(), t, fechaLocal(t));
      ponerBorrador(nuevo);
      setGuardado('guardando');
      auto.programar(nuevo);
      void auto.vaciar(); // el entreno existe en la base desde el primer momento
    }
    setRuta({ nombre: 'sesion' });
  };

  const terminar = async (): Promise<ResultadoTerminarEntreno> => {
    const actual = borradorRef.current;
    if (!actual) return { ok: false, error: es.guardar.yaGuardada };
    await auto.vaciar();
    const r = await terminarEntreno(almacen, actual, Date.now());
    if (r.ok) {
      setDatos(r.datos);
      ponerBorrador(null); // con el primer entreno guardado, terminarEntreno pide la persistencia
    }
    return r;
  };

  const descartar = async () => {
    const actual = borradorRef.current;
    if (!actual) return;
    // Primero se escribe lo pendiente: así ninguna escritura tardía resucita el borrador.
    await auto.vaciar();
    await almacen.borrarBorrador(actual.id);
    ponerBorrador(null);
    setDatos((d) => ({ ...d, sesiones: d.sesiones.filter((s) => s.id !== actual.id) }));
  };

  const elegirTipoSemana = async (lunes: Fecha, tipo: string) => {
    const t = Date.now();
    const semana = semanaConTipo(datos.semanas, datos.ciclos, lunes, tipo, t);
    await almacen.guardar('semanas', [semana], t);
    setDatos((d) => ({ ...d, semanas: [...d.semanas.filter((s) => s.id !== semana.id), semana] }));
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

  const irA = (p: Pestana) => setRuta({ nombre: p });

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
          alIniciar={iniciar}
          alContinuar={() => setRuta({ nombre: 'sesion' })}
          alElegirTipoSemana={elegirTipoSemana}
          avisoCopia={meta !== null && necesitaAvisoCopia(meta, ahora)}
          alGuardarCopia={() => void guardarCopia()}
          alPosponerAviso={() => void posponerAviso()}
          alAbrirDatos={() => setRuta({ nombre: 'datos' })}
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
          alVolver={() => irA('inicio')}
          alGuardarCopia={guardarCopia}
          alExportarExcel={exportarAExcel}
          alImportar={importar}
          alDescargarAutomatica={descargarAutomatica}
        />
      );
      break;
    case 'marcas':
    case 'resumen':
      pestana = ruta.nombre;
      pantalla = <Provisional titulo={es.navegacion[ruta.nombre]} />;
      break;
    case 'sesion':
      pantalla = (
        <PantallaSesion
          borrador={borrador}
          datos={datos}
          hoy={hoy}
          ahora={ahora}
          guardado={guardado}
          alCambiar={cambiarBorrador}
          alTerminar={terminar}
          alDescartar={descartar}
          alVolverInicio={() => irA('inicio')}
          alAbrirSeccion={(tipo: SeccionId) => setRuta({ nombre: 'provisional', titulo: es.secciones[tipo] })}
          alAnadirEjercicio={() => setRuta({ nombre: 'provisional', titulo: es.provisional.listaEjercicios })}
        />
      );
      break;
    case 'provisional':
      pantalla = <Provisional titulo={ruta.titulo} alVolver={() => setRuta({ nombre: 'sesion' })} />;
      break;
  }

  return (
    <div class="app">
      {pantalla}
      {pestana && <Navegacion actual={pestana} alElegir={irA} />}
    </div>
  );
}
