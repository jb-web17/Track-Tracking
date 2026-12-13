// La app: abre los datos del dispositivo, guarda el entreno en curso con el
// autoguardado (sección 10) y decide qué pantalla se ve.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../textos/es';
import { Almacen } from '../almacen/bd';
import { arrancar } from '../almacen/arranque';
import { crearAutoguardado } from '../almacen/autoguardado';
import { guardarBorrador, terminarEntreno, type ResultadoTerminarEntreno } from '../almacen/entreno';
import { fechaLocal } from '../dominio/fechas';
import { semanaConTipo } from '../dominio/semanas';
import { crearBorrador } from '../dominio/sesion';
import type { Datos, Fecha, SeccionId, Sesion } from '../dominio/tipos';
import { Navegacion, Provisional, useAhora, type Pestana } from './comunes';
import { Inicio, type OpcionInicio } from './inicio/Inicio';
import { Sesion as PantallaSesion, type EstadoGuardado } from './sesion/Sesion';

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
      ponerBorrador(null);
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
