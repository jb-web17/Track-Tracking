// Quitar de la lista un ejercicio creado por el usuario, y recuperar los
// archivados (4.2). Uno usado se archiva; uno que nunca se ha usado se borra.
import { es } from '../../textos/es';
import type { Ejercicio } from '../../dominio/tipos';
import { Hoja } from '../comunes';
import { datosDeEjercicio } from './logica';

const t = es.ejercicios;

interface PropsOpciones {
  ejercicio: Ejercicio;
  /** Su línea de datos, como en la lista. */
  datos: string;
  usado: boolean;
  ocupado: boolean;
  error: string | null;
  alQuitar: (ejercicio: Ejercicio) => Promise<void>;
  alCerrar: () => void;
}

export function HojaOpciones({ ejercicio, datos, usado, ocupado, error, alQuitar, alCerrar }: PropsOpciones) {
  return (
    <Hoja titulo={ejercicio.nombre} sub={datos} alCerrar={alCerrar} sinCruz>
      <span class="plan-nota">{usado ? t.quitar.usado : t.quitar.sinUsar}</span>
      {error && (
        <span class="error-texto" role="alert">
          {error}
        </span>
      )}
      <button class={`boton ${usado ? 'boton-acento' : 'boton-peligro'}`} disabled={ocupado} onClick={() => void alQuitar(ejercicio)}>
        {usado ? t.quitar.archivar : t.quitar.borrar}
      </button>
      <button class="boton boton-borde" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}

interface PropsArchivados {
  ejercicios: readonly Ejercicio[];
  error: string | null;
  alRecuperar: (ejercicio: Ejercicio) => void;
  alCerrar: () => void;
}

export function HojaArchivados({ ejercicios, error, alRecuperar, alCerrar }: PropsArchivados) {
  return (
    <Hoja titulo={t.archivados.titulo} sub={t.archivados.sub} alCerrar={alCerrar}>
      {error && (
        <span class="error-texto" role="alert">
          {error}
        </span>
      )}
      {ejercicios
        .filter((e) => e.archivado)
        .map((e) => (
          <div key={e.id} class="archivado">
            <span class="fila-textos">
              <span class="fila-nombre">{e.nombre}</span>
              <span class="fila-datos">{datosDeEjercicio(e, ejercicios)}</span>
            </span>
            <button class="boton-usar" aria-label={t.archivados.recuperarAria(e.nombre)} onClick={() => alRecuperar(e)}>
              {t.archivados.recuperar}
            </button>
          </div>
        ))}
    </Hoja>
  );
}
