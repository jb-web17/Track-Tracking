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
  alElegir: (ejercicio: Ejercicio) => void;
  alCerrar: () => void;
}

export function ElegirEjercicio({ titulo, sub, ejercicios, alElegir, alCerrar }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const conBuscador = ejercicios.length > SIN_BUSCADOR;
  const grupos = useMemo(() => gruposDeLista(ejercicios, { filtro: 'todos', busqueda, abiertas: 'todas', marcados: [] }), [ejercicios, busqueda]);

  return (
    <Hoja titulo={titulo} sub={sub} alta={conBuscador} alCerrar={alCerrar}>
      {conBuscador && <Buscador valor={busqueda} alCambiar={setBusqueda} />}
      {grupos.map((g) => (
        <Fragment key={g.seccion}>
          {/* Con una sola sección, el rótulo sobra. */}
          {ejercicios.some((e) => e.tipo !== 'gym') && <span class="titulillo">{es.secciones[g.seccion]}</span>}
          {g.filas.map(({ ejercicio: e, esVariante, rotulo }) => (
            <Fragment key={e.id}>
              {rotulo && conBuscador && <span class="lista-rotulo">{es.ejercicios.rotulos[rotulo]}</span>}
              <button class={`opcion${esVariante ? ' variante' : ''}`} onClick={() => alElegir(e)}>
                <span class="fila-textos">
                  <span>{e.nombre}</span>
                  <span class="fila-datos">{datosDeEjercicio(e, ejercicios)}</span>
                </span>
              </button>
            </Fragment>
          ))}
        </Fragment>
      ))}
      {grupos.length === 0 && busqueda.trim() !== '' && <span class="vacia-texto">{es.ejercicios.sinResultados(busqueda.trim(), null)}</span>}
    </Hoja>
  );
}
