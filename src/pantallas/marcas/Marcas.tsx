// Marcas (contrato, 4.6 y 16, decisión 20): una línea por ejercicio o distancia,
// con su marca y lo que ha cambiado. Tocarla abre su detalle (Detalle.tsx).
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import { lineasDeMarcas, type LineaMarcas } from '../../dominio/listaDeMarcas';
import type { Datos, Fecha } from '../../dominio/tipos';
import { COLOR_SECCION, verElegido } from '../comunes';
import { escribirLinea, FILTROS_MARCAS, gruposDeMarcas, nombreDeFiltro, type FiltroMarcas } from './logica';

const t = es.marcas;

interface Props {
  datos: Datos;
  hoy: Fecha;
  // Los dos viven en App: al abrir un detalle y volver, la lista sigue donde estaba.
  filtro: FiltroMarcas;
  alFiltrar: (filtro: FiltroMarcas) => void;
  /** Cuánto se ha bajado en la lista, en píxeles. No es un estado: cambia al desplazarse y no hay que volver a pintar. */
  posicion: { current: number };
  alAnadir: () => void;
  alAbrir: (linea: LineaMarcas) => void;
}

export function Marcas({ datos, hoy, filtro, alFiltrar, posicion, alAnadir, alAbrir }: Props) {
  const lineas = useMemo(() => lineasDeMarcas(datos), [datos]);
  const grupos = useMemo(() => gruposDeMarcas(lineas, datos.ejercicios, filtro), [lineas, datos.ejercicios, filtro]);

  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = posicion.current;
  }, []);

  return (
    <div class="pantalla">
      <div class="sesion-cabecera marcas-cabecera">
        <div class="marcas-titulo">{es.navegacion.marcas}</div>
        <button class="boton boton-acento marcas-anadir" aria-label={t.anadirAria} onClick={alAnadir}>
          {t.anadir}
        </button>
      </div>

      {lineas.length > 0 && (
        <div class="marcas-filtros">
          <div class="filtros" ref={verElegido} role="group" aria-label={es.ejercicios.filtrosAria}>
            {FILTROS_MARCAS.map((f) => (
              <button
                key={f}
                aria-pressed={f === filtro}
                onClick={() => {
                  alFiltrar(f);
                  if (lista.current) lista.current.scrollTop = 0;
                }}
              >
                {nombreDeFiltro(f)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div class="desplazable marcas-lista" ref={lista} onScroll={(e) => (posicion.current = (e.currentTarget as HTMLElement).scrollTop)}>
        {grupos.map((g) => (
          <section key={g.seccion} class="marcas-grupo">
            <h2 style={{ color: COLOR_SECCION[g.seccion] }}>{es.secciones[g.seccion]}</h2>
            <div class="marcas-tarjeta">
              {g.lineas.map((x) => (
                <Linea key={x.id} linea={x} datos={datos} hoy={hoy} alTocar={() => alAbrir(x)} />
              ))}
            </div>
          </section>
        ))}
        {grupos.length === 0 && (
          <div class="vacia">
            {lineas.length === 0 ? (
              <>
                <span class="vacia-titulo">{t.vacia}</span>
                <span class="vacia-texto">{t.vaciaSub}</span>
              </>
            ) : (
              <span class="vacia-texto">{t.vaciaSeccion(nombreDeFiltro(filtro))}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Linea({ linea, datos, hoy, alTocar }: { linea: LineaMarcas; datos: Datos; hoy: Fecha; alTocar: () => void }) {
  const x = escribirLinea(linea, datos.ejercicios, hoy);
  return (
    <button class="marcas-fila" aria-label={t.abrirAria(x.nombre, x.valor, t.partes([x.datos, x.cambio]))} onClick={alTocar}>
      <span class="marcas-fila-textos">
        <span class="marcas-nombre">{x.nombre}</span>
        <span class="marcas-datos">{x.datos}</span>
      </span>
      <span class="marcas-cifras">
        <span class="marcas-valor">{x.valor}</span>
        <span class={`marcas-cambio${x.mejora ? ' mejora' : ''}`}>{x.cambio}</span>
      </span>
      <span class="campo-flecha" aria-hidden="true">
        ›
      </span>
    </button>
  );
}
