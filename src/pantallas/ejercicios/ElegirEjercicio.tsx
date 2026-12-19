// Hoja para elegir un ejercicio del catálogo. La usan «Partir de un ejercicio
// existente» y «% sobre el RM de».
import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { Ejercicio } from '../../dominio/tipos';
import { Hoja } from '../comunes';
import { Buscador } from './Buscador';
import { datosDeEjercicio, gruposDeLista } from './logica';

/** Con más ejercicios que estos, la hoja lleva buscador. */
const SIN_BUSCADOR = 10;

interface Props {
  titulo: string;
  sub: string;
  ejercicios: readonly Ejercicio[];
  /** Para la línea de datos («% de…»). Si no hace falta decirlo, `undefined`. */
  nombreDe: (id: string) => string | undefined;
  /** El que está elegido ahora, para marcarlo (`null`: la primera opción). */
  elegido?: string | null;
  /** Una opción delante de la lista, que se elige con `null`: «Él mismo». */
  primera?: { nombre: string; nota: string };
  alElegir: (ejercicio: Ejercicio | null) => void;
  alCerrar: () => void;
}

export function ElegirEjercicio({ titulo, sub, ejercicios, nombreDe, elegido, primera, alElegir, alCerrar }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const conBuscador = ejercicios.length > SIN_BUSCADOR;
  const grupos = useMemo(() => gruposDeLista(ejercicios, { filtro: 'todos', busqueda, abiertas: 'todas', marcados: [] }), [ejercicios, busqueda]);

  return (
    <Hoja titulo={titulo} sub={sub} alta={conBuscador} alCerrar={alCerrar}>
      {conBuscador && <Buscador valor={busqueda} alCambiar={setBusqueda} />}
      {primera && busqueda.trim() === '' && (
        <button class="opcion" aria-pressed={elegido === null} onClick={() => alElegir(null)}>
          <span class="fila-textos">
            <span>{primera.nombre}</span>
            <span class="fila-datos">{primera.nota}</span>
          </span>
        </button>
      )}
      {grupos.map((g) => (
        <Fragment key={g.seccion}>
          {/* Con una sola sección («% sobre el RM de»), el rótulo sobra. */}
          {ejercicios.some((e) => e.tipo !== 'gym') && <span class="titulillo">{es.secciones[g.seccion]}</span>}
          {g.filas.map(({ ejercicio: e, esVariante }) => (
            <button
              key={e.id}
              class={`opcion${esVariante ? ' variante' : ''}`}
              aria-pressed={elegido === undefined ? undefined : elegido === e.id}
              onClick={() => alElegir(e)}
            >
              <span class="fila-textos">
                <span>{e.nombre}</span>
                <span class="fila-datos">{datosDeEjercicio(e, nombreDe)}</span>
              </span>
            </button>
          ))}
        </Fragment>
      ))}
      {grupos.length === 0 && busqueda.trim() !== '' && <span class="vacia-texto">{es.ejercicios.sinResultados(busqueda.trim(), null)}</span>}
    </Hoja>
  );
}
