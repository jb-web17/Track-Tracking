// La lista de ejercicios (boceto/Ejercicio.dc.html): buscar, filtrar por
// sección, desplegar las familias de gimnasio, marcar y añadir al entreno.
import { Fragment, type RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import type { Ejercicio } from '../../dominio/tipos';
import { Buscador } from './Buscador';
import { verElegido } from '../comunes';
import { datosDeEjercicio, enFiltro, FILTROS, gruposDeLista, seMarca, type Fila, type FiltroLista } from './logica';

export interface EstadoLista {
  filtro: FiltroLista;
  busqueda: string;
  /** Las bases con la familia desplegada. */
  abiertas: ReadonlySet<string>;
  /** Los `id` marcados, en el orden en que se marcaron: así entran en el entreno. */
  marcados: readonly string[];
  /** El aviso verde, hasta que se toca otra cosa: «X creado…». */
  aviso: string | null;
}

/** Por dónde iba la lista, para volver de «Nuevo ejercicio» al mismo sitio o al ejercicio recién creado. */
export interface Posicion {
  arriba: number;
  irA: string | null;
}

interface Props {
  ejercicios: readonly Ejercicio[];
  /** Los que ya están en el entreno: se avisa, pero se pueden añadir otra vez. */
  enSesion: ReadonlySet<string>;
  estado: EstadoLista;
  alCambiar: (cambio: Partial<EstadoLista>) => void;
  posicion: RefObject<Posicion>;
  alVolver: () => void;
  alCrearNuevo: () => void;
  /** «+ Crear «texto»»: el formulario, con ese nombre. */
  alCrearCon: (nombre: string) => void;
  alAnadir: () => void;
  /** «⋯» en un ejercicio creado por el usuario: archivarlo o borrarlo. */
  alAbrirOpciones: (ejercicio: Ejercicio) => void;
  alVerArchivados: () => void;
}

export function Lista({ ejercicios, enSesion, estado, alCambiar, posicion, alVolver, alCrearNuevo, alCrearCon, alAnadir, alAbrirOpciones, alVerArchivados }: Props) {
  const t = es.ejercicios;
  const { filtro, busqueda, abiertas, marcados, aviso } = estado;
  const caja = useRef<HTMLDivElement>(null);
  const texto = busqueda.trim();
  const archivados = ejercicios.filter((e) => e.archivado).length;
  const grupos = useMemo(() => gruposDeLista(ejercicios, { filtro, busqueda, abiertas, marcados }), [ejercicios, filtro, busqueda, abiertas, marcados]);

  useLayoutEffect(() => {
    const { arriba, irA } = posicion.current;
    const fila = irA === null ? null : caja.current?.querySelector(`[data-ejercicio="${CSS.escape(irA)}"]`);
    if (fila) fila.scrollIntoView({ block: 'center' });
    else if (caja.current) caja.current.scrollTop = arriba;
    posicion.current.irA = null;
  }, [posicion]);

  /** Otro filtro u otra búsqueda: la lista empieza por arriba. */
  const filtrar = (cambio: Partial<EstadoLista>) => {
    if (caja.current) caja.current.scrollTop = 0;
    alCambiar({ ...cambio, aviso: null });
  };
  const marcar = (id: string) =>
    alCambiar({ marcados: marcados.includes(id) ? marcados.filter((m) => m !== id) : [...marcados, id], aviso: null });
  const desplegar = (id: string) => {
    const nuevas = new Set(abiertas);
    if (!nuevas.delete(id)) nuevas.add(id);
    alCambiar({ abiertas: nuevas });
  };

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={t.volver} onClick={alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{t.titulo}</div>
          <div class="sesion-sub">{t.sub}</div>
        </div>
      </div>

      <div class="lista-filtros">
        <Buscador valor={busqueda} alCambiar={(b) => filtrar({ busqueda: b })} />
        <div class="filtros" ref={verElegido} role="group" aria-label={t.filtrosAria}>
          {FILTROS.map((f) => (
            <button key={f} aria-pressed={f === 'todos' || filtro === 'todos' ? f === filtro : enFiltro(filtro, f)} onClick={() => filtrar({ filtro: f })}>
              {f === 'todos' ? t.todos : es.secciones[f]}
            </button>
          ))}
        </div>
        {aviso && (
          <div class="aviso-verde" role="status">
            {aviso}
          </div>
        )}
      </div>

      <div class="desplazable lista-ejercicios" ref={caja} onScroll={(e) => (posicion.current.arriba = e.currentTarget.scrollTop)}>
        {grupos.map((g) => (
          <div key={g.seccion} class="lista-grupo">
            <span class="titulillo">{t.grupo(es.secciones[g.seccion], g.total)}</span>
            {g.filas.map((fila) => (
              <Fragment key={fila.ejercicio.id}>
                {fila.rotulo && <span class="lista-rotulo">{t.rotulos[fila.rotulo]}</span>}
                <FilaEjercicio
                  fila={fila}
                  datos={datosDeEjercicio(fila.ejercicio, ejercicios)}
                  marcado={marcados.includes(fila.ejercicio.id)}
                  enSesion={enSesion.has(fila.ejercicio.id)}
                  alMarcar={() => marcar(fila.ejercicio.id)}
                  alDesplegar={() => desplegar(fila.ejercicio.id)}
                  alAbrirOpciones={() => alAbrirOpciones(fila.ejercicio)}
                />
              </Fragment>
            ))}
          </div>
        ))}
        {grupos.length === 0 && (
          <div class="lista-vacia">
            <span class="vacia-texto">{texto === '' ? t.seccionVacia : t.sinResultados(texto, filtro === 'todos' ? null : filtro === 'saltos' ? t.saltosTodos : es.secciones[filtro])}</span>
            {texto !== '' && (
              <button class="boton-usar" onClick={() => alCrearCon(texto)}>
                {t.crearCon(texto)}
              </button>
            )}
          </div>
        )}
        {archivados > 0 && texto === '' && (
          <button class="lista-archivados" onClick={alVerArchivados}>
            {t.archivados.boton(archivados)}
          </button>
        )}
      </div>

      <div class="pie pie-columna">
        <button class="boton boton-crear" onClick={alCrearNuevo}>
          {t.crearNuevo}
        </button>
        <button class="boton boton-acento" disabled={marcados.length === 0} onClick={alAnadir}>
          {marcados.length === 0 ? t.ningunoMarcado : t.anadir(marcados.length)}
        </button>
      </div>
    </div>
  );
}

interface PropsFila {
  fila: Fila;
  datos: string;
  marcado: boolean;
  enSesion: boolean;
  alMarcar: () => void;
  alDesplegar: () => void;
  alAbrirOpciones: () => void;
}

/** Un ejercicio. Tocar la fila lo marca; la parte derecha de una base con variantes las despliega. */
function FilaEjercicio({ fila, datos, marcado, enSesion, alMarcar, alDesplegar, alAbrirOpciones }: PropsFila) {
  const t = es.ejercicios;
  const { ejercicio: e, esVariante, familia } = fila;
  const textos = (
    <>
      <span class="fila-textos">
        <span class="fila-nombre">{e.nombre}</span>
        <span class="fila-datos">{datos}</span>
        {marcado && enSesion && <span class="fila-datos">{t.otraVez}</span>}
      </span>
      {enSesion ? <span class="insignia">{t.enLaSesion}</span> : !e.predefinido && <span class="insignia tuyo">{t.tuyo}</span>}
    </>
  );
  return (
    <div class={`fila${marcado ? ' marcada' : ''}${esVariante ? ' variante' : ''}`} data-ejercicio={e.id}>
      {seMarca(e, enSesion) ? (
        <button class="fila-cuerpo" aria-pressed={marcado} onClick={alMarcar}>
          <span class="fila-circulo" aria-hidden="true">
            {marcado ? '✓' : ''}
          </span>
          {textos}
        </button>
      ) : (
        <div class="fila-cuerpo">{textos}</div>
      )}
      {!e.predefinido && (
        <button class="fila-opciones" aria-label={t.quitar.opcionesAria(e.nombre)} onClick={alAbrirOpciones}>
          ⋯
        </button>
      )}
      {familia && (
        <button
          class="fila-familia"
          aria-expanded={familia.abierta}
          aria-label={familia.abierta ? t.familia.ocultar(e.nombre) : t.familia.ver(e.nombre, familia.variantes)}
          onClick={alDesplegar}
        >
          <span class="fila-familia-numero">
            {t.familia.numero(familia.variantes)} <span class="fila-familia-flecha">▾</span>
          </span>
          {familia.marcadas > 0 && !familia.abierta ? (
            <span class="fila-familia-marcadas">{t.familia.marcadas(familia.marcadas)}</span>
          ) : (
            <span>{t.familia.variantes(familia.variantes)}</span>
          )}
        </button>
      )}
    </div>
  );
}
