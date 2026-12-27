// Un punto por cada día que se hizo, con sus series en puntos claros y los tests
// en morado y huecos. SVG propio, sin librería. Se toca en cualquier sitio: elige
// el día más cercano. `--seccion`: el color de la línea.
import { ANCHO, trazo } from './lienzo';
import { ALTO, diaTocado, EJE, type DibujoDias } from './dias';

interface Props {
  dibujo: DibujoDias;
  elegido: string | null;
  descripcion: string;
  alElegir: (id: string) => void;
}

export function GraficoDias({ dibujo, elegido, descripcion, alElegir }: Props) {
  const { medias, mejores, series, tests, unirTests, fechas, cifras, banda } = dibujo;
  // El elegido, al final: ningún otro lo tapa.
  const puntos = [...medias.map((p) => ({ ...p, clase: undefined })), ...tests.map((p) => ({ ...p, clase: 'de-test' }))].sort(
    (a, b) => Number(a.id === elegido) - Number(b.id === elegido),
  );
  const tocar = (e: MouseEvent) => {
    const caja = (e.currentTarget as SVGElement).getBoundingClientRect();
    const id = diaTocado(dibujo, ((e.clientX - caja.left) / caja.width) * ANCHO, elegido);
    if (id !== null) alElegir(id);
  };
  return (
    <svg class="grafico-dias" viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={descripcion} onClick={tocar}>
      {banda && <rect class="banda" x={banda.x} y={4} width={banda.ancho} height={EJE - 4} rx={8} />}
      <line x1={0} y1={EJE} x2={ANCHO} y2={EJE} />
      <polyline class="de-mejor" points={trazo(mejores)} />
      <polyline points={trazo(medias)} />
      {unirTests && <polyline class="de-test" points={trazo(tests)} />}
      {series.map((p) => (
        <circle key={p.id} class="una-serie" cx={p.x} cy={p.y} r={3} />
      ))}
      {puntos.map((p) => (
        <circle key={p.id} class={p.clase} cx={p.x} cy={p.y} r={p.id === elegido ? 6 : 4.5} />
      ))}
      {fechas.map((f) => (
        <text key={f.id} class="fecha" x={f.x} y={f.y}>
          {f.texto}
        </text>
      ))}
      {cifras.map((c) => (
        <text key={c.id} x={c.x} y={c.y}>
          {c.texto}
        </text>
      ))}
    </svg>
  );
}
