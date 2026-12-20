// La lista de pesos de un lanzamiento (4.2): escribir otro y quitar los que
// sobran. La usan «Nuevo ejercicio» y Lanzamientos.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { esPesoValido } from '../../dominio/ejercicios';
import { formatearPesoArtefacto, leerPesoArtefacto } from '../../dominio/formato';

const t = es.nuevoEjercicio;

/** «Otro peso, en kg». Al salir del campo también entra: así no se pierde si se toca otro botón sin pulsar «+ Guardar». */
export function OtroPeso({ alGuardar }: { alGuardar: (peso_g: number) => void }) {
  const [texto, setTexto] = useState('');
  const [mal, setMal] = useState(false);
  const guardar = () => {
    if (texto.trim() === '') return setMal(false);
    const peso = leerPesoArtefacto(texto.trim());
    if (!esPesoValido(peso)) return setMal(true);
    alGuardar(peso);
    setTexto('');
    setMal(false);
  };
  return (
    <>
      <form
        class="titulo-nuevo-fila"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <input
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
        <button class="boton-guardar-peso" type="submit">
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
