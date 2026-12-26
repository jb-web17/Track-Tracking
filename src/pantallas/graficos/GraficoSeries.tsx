// Las series de un entreno en orden, con la mejor en verde y las del otro entreno
// en gris. SVG propio, sin librería. `--seccion`: el color de la línea.
import { es } from '../../textos/es';
import { ANCHO, trazo } from './lienzo';
import { FILA_NULOS, type DibujoSeries } from './series';

export function GraficoSeries({ dibujo, mejorId, descripcion }: { dibujo: DibujoSeries; mejorId: string; descripcion: string }) {
  const { alto, puntos, cifras, nulos, anteriores, todas } = dibujo;
  const clase = (id: string) => (id === mejorId ? 'mejor' : undefined);
  return (
    <svg class="grafico-series" viewBox={`0 0 ${ANCHO} ${alto}`} role="img" aria-label={descripcion}>
      {anteriores.length > 1 ? <polyline class="anterior" points={trazo(anteriores)} /> : anteriores.map((p) => <circle key={p.id} class="anterior" cx={p.x} cy={p.y} r={3} />)}
      <polyline points={trazo(puntos)} />
      {puntos.map((p) => (
        <circle key={p.id} class={clase(p.id)} cx={p.x} cy={p.y} r={p.id === mejorId ? 5.5 : 4} />
      ))}
      {nulos.map(({ id, x }) =>
        todas ? (
          <text key={id} class="nulo" x={x} y={FILA_NULOS}>
            {es.estados.nulo}
          </text>
        ) : (
          <path key={id} class="nulo" d={`M${x - 3.5} ${FILA_NULOS - 7.5}l7 7m0 -7l-7 7`} />
        ),
      )}
      {cifras.map((c) => (
        <text key={c.id} class={clase(c.id)} x={c.x} y={c.y}>
          {c.texto}
        </text>
      ))}
    </svg>
  );
}
