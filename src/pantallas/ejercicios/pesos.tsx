// Los pesos de un lanzamiento (4.2): elegir uno, escribir otro y quitar los que
// sobran. Los usan «Nuevo ejercicio», Lanzamientos y Marcas.
import { useEffect, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { esPesoValido } from '../../dominio/ejercicios';
import { formatearPesoArtefacto, leerPesoArtefacto } from '../../dominio/formato';

const t = es.nuevoEjercicio;

interface PropsElegir {
  pesos: readonly number[];
  peso_g: number | null;
  alElegir: (peso_g: number) => void;
  /** El peso escrito entra en la lista del ejercicio: la próxima vez ya está. */
  alOfrecer: (peso_g: number) => void;
}

/** Un botón por peso y, al final, «+ Otro peso». El elegido se ve aunque ya no esté en la lista. */
export function ElegirPeso({ pesos, peso_g, alElegir, alOfrecer }: PropsElegir) {
  const [escribiendo, setEscribiendo] = useState(false);
  const visibles = peso_g === null ? pesos : [...new Set([...pesos, peso_g])].sort((a, b) => a - b);
  return (
    <>
      <div class="pesos-fila">
        {visibles.map((p) => (
          <button key={p} type="button" class="peso" aria-pressed={p === peso_g} onClick={() => alElegir(p)}>
            {formatearPesoArtefacto(p)}
          </button>
        ))}
        <button type="button" class="peso peso-otro" aria-expanded={escribiendo} onClick={() => setEscribiendo(!escribiendo)}>
          {t.masOtroPeso}
        </button>
      </div>
      {escribiendo && (
        <OtroPeso
          enfocar
          alGuardar={(p) => {
            alOfrecer(p);
            alElegir(p);
          }}
          alAcabar={() => setEscribiendo(false)}
        />
      )}
    </>
  );
}

interface PropsOtro {
  alGuardar: (peso_g: number) => void;
  /** Se abre con el cursor puesto. */
  enfocar?: boolean;
  /** Tras «+ Guardar» con un peso válido, o sin escribir nada. */
  alAcabar?: () => void;
}

/** «Otro peso, en kg». Al salir del campo también entra: así no se pierde si se toca otro botón sin pulsar «+ Guardar». */
export function OtroPeso({ alGuardar, enfocar = false, alAcabar }: PropsOtro) {
  const [texto, setTexto] = useState('');
  const [mal, setMal] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enfocar) entrada.current?.focus();
  }, []);
  /** Si no queda nada por corregir. */
  const guardar = (): boolean => {
    const peso = leerPesoArtefacto(texto.trim());
    const vacio = texto.trim() === '';
    const bien = vacio || esPesoValido(peso);
    setMal(!bien);
    if (!vacio && esPesoValido(peso)) {
      alGuardar(peso);
      setTexto('');
    }
    return bien;
  };
  return (
    <>
      <form
        class="titulo-nuevo-fila"
        onSubmit={(e) => {
          e.preventDefault();
          if (guardar()) alAcabar?.();
        }}
      >
        <input
          ref={entrada}
          class={`entrada${mal ? ' aviso' : ''}`}
          value={texto}
          inputMode="decimal"
          autocomplete="off"
          placeholder={t.otroPeso}
          aria-label={t.otroPesoAria}
          onInput={(e) => {
            setTexto((e.target as HTMLInputElement).value);
            setMal(false);
          }}
          onBlur={guardar}
        />
        {/* Sin quitar el cursor del campo: si no, guardaría al salir y el botón se movería antes de soltarlo. */}
        <button class="boton-guardar-peso" type="submit" onMouseDown={(e) => e.preventDefault()}>
          {t.guardarPeso}
        </button>
      </form>
      {mal && (
        <span class="error-texto" role="alert">
          {t.otroPesoMal}
        </span>
      )}
    </>
  );
}

/** «6 kg ✕». El último no se puede quitar: un lanzamiento tiene al menos un peso. */
export function QuitarPesos({ pesos, alQuitar }: { pesos: readonly number[]; alQuitar: (peso_g: number) => void }) {
  if (pesos.length < 2) return null;
  return (
    <div class="pesos-fila">
      {pesos.map((p) => (
        <button key={p} type="button" class="peso peso-quitar" aria-label={t.quitarPesoAria(formatearPesoArtefacto(p))} onClick={() => alQuitar(p)}>
          {t.quitarPeso(formatearPesoArtefacto(p))}
        </button>
      ))}
    </div>
  );
}
