// «Añadir ejercicio» y «Nuevo ejercicio» (boceto/Ejercicio.dc.html): dos vistas
// de la misma pantalla. Aquí vive lo que se conserva al pasar de una a otra: lo
// marcado, el filtro, la búsqueda y el formulario.
//
// «Nuevo ejercicio» y cada hoja tienen su entrada en el historial: «atrás» vuelve
// a la lista o cierra la hoja (atras.ts).
import { useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { ResultadoEscritura } from '../../almacen/entreno';
import { seccionDeTipo } from '../../dominio/catalogo';
import { cambiarNombre, crearEjercicio, FORMULARIO_VACIO, type FormularioEjercicio } from '../../dominio/ejercicios';
import type { Ejercicio, SeccionId, Sesion } from '../../dominio/tipos';
import type { Capa } from '../atras';
import { Hoja, useAtras, useHojas } from '../comunes';
import { Lista, type EstadoLista, type Posicion } from './Lista';
import { HojaArchivados, HojaOpciones } from './Hojas';
import { datosDeEjercicio, enFiltro, seMarca, type FiltroLista } from './logica';
import { NuevoEjercicio } from './NuevoEjercicio';

interface Props {
  ejercicios: readonly Ejercicio[];
  /** El entreno en curso o la copia de trabajo del que se edita. */
  sesion: Sesion;
  filtroInicial: FiltroLista;
  alAnadir: (ejercicios: Ejercicio[]) => void;
  /** Guarda el ejercicio nuevo en el catálogo. */
  alCrear: (ejercicio: Ejercicio) => Promise<ResultadoEscritura>;
  /** Archiva uno o lo recupera. */
  alArchivar: (ejercicio: Ejercicio, archivado: boolean) => Promise<void>;
  /** Si algo depende de él: entonces no se puede borrar, solo archivar. */
  seUsa: (ejercicioId: string) => boolean;
  alBorrar: (ejercicioId: string) => Promise<ResultadoEscritura>;
  /** «Volver a la sesión» o «Volver a Gimnasio», según desde dónde se abrió: quita de una vez la hoja y la lista. */
  alVolverAlEntreno: () => void;
  /** La sección desde la que se abrió; `null`, desde la sesión. */
  desde: SeccionId | null;
}

export function Ejercicios({ ejercicios, sesion, filtroInicial, alAnadir, alCrear, alArchivar, seUsa, alBorrar, alVolverAlEntreno, desde }: Props) {
  const atras = useAtras();
  const [lista, setLista] = useState<EstadoLista>({ filtro: filtroInicial, busqueda: '', abiertas: new Set(), marcados: [], aviso: null });
  const [form, setForm] = useState<FormularioEjercicio>(FORMULARIO_VACIO);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** La hoja «✓ Añadido al entreno», con lo que se acaba de añadir. */
  const anadidos = useHojas<Ejercicio[]>();
  /** Las opciones de un ejercicio del usuario, o la lista de los archivados. */
  const hojas = useHojas<{ tipo: 'opciones'; ejercicio: Ejercicio } | { tipo: 'archivados' }>();
  const [errorHoja, setErrorHoja] = useState<string | null>(null);
  const posicion = useRef<Posicion>({ arriba: 0, irA: null });
  const enSesion = useMemo(() => new Set(sesion.secciones.flatMap((s) => s.ejercicios.map((e) => e.ejercicio_id))), [sesion]);

  const [vista, setVista] = useState<'lista' | 'nuevo'>('lista');
  /** Ya se ha creado el ejercicio (o se usa el parecido): la próxima vez, el formulario empieza vacío. Con «atrás» se conserva. */
  const terminado = useRef(false);
  const capaNuevo = useRef<Capa>({
    alQuitar: () => {
      setVista('lista');
      setError(null);
      if (terminado.current) setForm(FORMULARIO_VACIO);
      terminado.current = false;
    },
  });

  const cambiarLista = (cambio: Partial<EstadoLista>) => setLista((l) => ({ ...l, ...cambio }));

  const irANuevo = () => {
    setVista('nuevo');
    atras.abrir(capaNuevo.current);
  };

  /** Deja la lista con ese ejercicio a la vista y marcado, si se puede, y vuelve a ella. */
  const volverCon = (e: Ejercicio, aviso: string) => {
    setLista((l) => ({
      filtro: enFiltro(l.filtro, seccionDeTipo(e.tipo)) ? l.filtro : 'todos',
      busqueda: '',
      abiertas: e.base_id === null ? l.abiertas : new Set([...l.abiertas, e.base_id]),
      marcados: seMarca(e, enSesion.has(e.id)) && !l.marcados.includes(e.id) ? [...l.marcados, e.id] : l.marcados,
      aviso,
    }));
    posicion.current.irA = e.id;
    terminado.current = true;
    atras.cerrar(capaNuevo.current);
  };

  const crear = async () => {
    const nuevo = crearEjercicio(form, crypto.randomUUID(), Date.now());
    if (!nuevo) return;
    setError(null);
    setOcupado(true);
    const r = await alCrear(nuevo);
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    volverCon(nuevo, es.ejercicios.creadoYMarcado(nuevo.nombre));
  };

  /** Archiva o borra, quita la marca si la tenía y lo dice en la lista. */
  const quitarDeLaLista = async (e: Ejercicio) => {
    setOcupado(true);
    setErrorHoja(null);
    const borrar = !seUsa(e.id);
    try {
      const r = borrar ? await alBorrar(e.id) : (await alArchivar(e, true), { ok: true as const });
      if (!r.ok) return setErrorHoja(r.error);
      setLista((l) => ({ ...l, marcados: l.marcados.filter((id) => id !== e.id), aviso: borrar ? es.ejercicios.quitar.borrado(e.nombre) : es.ejercicios.quitar.archivado(e.nombre) }));
      hojas.cerrar();
    } catch {
      setErrorHoja(es.ejercicios.quitar.error);
    } finally {
      setOcupado(false);
    }
  };

  /** Desde «Archivados», la hoja sigue abierta mientras queden. */
  const recuperar = async (e: Ejercicio) => {
    const ultimo = ejercicios.filter((x) => x.archivado).length === 1;
    try {
      await alArchivar(e, false);
      cambiarLista({ aviso: es.ejercicios.archivados.recuperado(e.nombre) });
      if (ultimo) hojas.cerrar();
    } catch {
      setErrorHoja(es.ejercicios.quitar.error);
    }
  };

  const recuperarYVolver = async (e: Ejercicio) => {
    try {
      await alArchivar(e, false);
      volverCon(e, es.ejercicios.archivados.recuperado(e.nombre));
    } catch {
      setError(es.ejercicios.quitar.error);
    }
  };

  const anadir = () => {
    const elegidos = lista.marcados.flatMap((id) => ejercicios.find((e) => e.id === id) ?? []);
    if (elegidos.length === 0) return;
    alAnadir(elegidos);
    cambiarLista({ marcados: [], aviso: null });
    anadidos.abrir(elegidos);
  };

  return (
    <>
      {vista === 'lista' ? (
        <Lista
          ejercicios={ejercicios}
          enSesion={enSesion}
          estado={lista}
          alCambiar={cambiarLista}
          posicion={posicion}
          alVolver={() => atras.atras()}
          alCrearNuevo={irANuevo}
          alCrearCon={(nombre) => {
            setForm((f) => (f.nombre === nombre ? f : cambiarNombre(FORMULARIO_VACIO, nombre)));
            irANuevo();
          }}
          alAnadir={anadir}
          alAbrirOpciones={(ejercicio) => {
            setErrorHoja(null);
            hojas.abrir({ tipo: 'opciones', ejercicio });
          }}
          alVerArchivados={() => {
            setErrorHoja(null);
            hojas.abrir({ tipo: 'archivados' });
          }}
        />
      ) : (
        <NuevoEjercicio
          ejercicios={ejercicios}
          form={form}
          alCambiar={(cambio) => {
            setForm(cambio);
            setError(null);
          }}
          ocupado={ocupado}
          error={error}
          alVolver={() => atras.atras()}
          alUsar={(e) => volverCon(e, seMarca(e, enSesion.has(e.id)) ? es.ejercicios.marcado(e.nombre) : es.ejercicios.yaEnLista(e.nombre))}
          alRecuperar={(e) => void recuperarYVolver(e)}
          alCrear={() => void crear()}
        />
      )}

      {hojas.hoja?.tipo === 'opciones' && (
        <HojaOpciones
          ejercicio={hojas.hoja.ejercicio}
          datos={datosDeEjercicio(hojas.hoja.ejercicio, ejercicios)}
          usado={seUsa(hojas.hoja.ejercicio.id)}
          ocupado={ocupado}
          error={errorHoja}
          alQuitar={quitarDeLaLista}
          alCerrar={hojas.cerrar}
        />
      )}
      {hojas.hoja?.tipo === 'archivados' && (
        <HojaArchivados ejercicios={ejercicios} error={errorHoja} alRecuperar={(e) => void recuperar(e)} alCerrar={hojas.cerrar} />
      )}

      {anadidos.hoja && (
        <Hoja titulo={es.ejercicios.anadido.titulo} alCerrar={anadidos.cerrar} sinCruz exito>
          <div class="anadidos">
            {anadidos.hoja.map((e) => (
              <span key={e.id} class="fila-textos">
                <span class="fila-nombre">{e.nombre}</span>
                <span class="fila-datos">{es.ejercicios.anadido.seccion(es.secciones[seccionDeTipo(e.tipo)])}</span>
              </span>
            ))}
          </div>
          <button class="boton boton-acento" onClick={alVolverAlEntreno}>
            {es.ejercicios.anadido.volverA(desde && es.secciones[desde])}
          </button>
          <button class="boton boton-borde" onClick={anadidos.cerrar}>
            {es.ejercicios.anadido.seguir}
          </button>
        </Hoja>
      )}
    </>
  );
}
