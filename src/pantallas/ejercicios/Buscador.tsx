// El buscador de ejercicios: en la lista y en las hojas para elegir uno.
import { es } from '../../textos/es';

export function Buscador({ valor, alCambiar }: { valor: string; alCambiar: (texto: string) => void }) {
  const t = es.ejercicios;
  return (
    <form
      class="buscador"
      role="search"
      onSubmit={(e) => {
        // «Buscar» en el teclado del móvil: ya está filtrado, así que solo se cierra el teclado.
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <input
        class="buscador-texto"
        value={valor}
        placeholder={t.buscar}
        aria-label={t.buscar}
        autocomplete="off"
        enterkeyhint="search"
        onInput={(e) => alCambiar((e.target as HTMLInputElement).value)}
      />
      {valor !== '' && (
        // Sin perder el foco: después de borrar se suele escribir otra cosa.
        <button type="button" class="buscador-borrar" aria-label={t.borrarBusqueda} onMouseDown={(e) => e.preventDefault()} onClick={() => alCambiar('')}>
          ✕
        </button>
      )}
    </form>
  );
}
