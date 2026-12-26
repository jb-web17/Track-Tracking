// El gráfico de los últimos tests de un ejercicio: el RM estimado y el real. SVG
// propio, sin librería. Cada punto lleva su cifra: la lista de debajo los tiene todos.
import { es } from '../../textos/es';
import type { PuntoEvolucion } from '../../dominio/detalleGimnasio';
import { formatearCifraKg, formatearDiaMes, formatearKg } from '../../dominio/formato';
import { trazo } from '../graficos/lienzo';
import { dibujarEvolucion, LIENZO, type PuntoDibujado } from './grafico';

const t = es.marcas;

export function Evolucion({ puntos }: { puntos: readonly PuntoEvolucion[] }) {
  const { x, estimado, real } = dibujarEvolucion(puntos);
  const dos = estimado.length > 0;
  const nombreEstimado = puntos.every((p) => p.estimado === null || p.conRir) ? es.rm.epley_rir : es.rm.estimado;
  const fecha = (p: PuntoEvolucion) => (p.fecha === null ? t.sinFecha : formatearDiaMes(p.fecha));
  const descripcion = t.gym.evolucionAria(
    puntos.map((p) =>
      t.gym.puntoAria(fecha(p), [...(p.estimado === null ? [] : [t.yEstimado(formatearKg(p.estimado))]), ...(p.real === null ? [] : [t.yReal(formatearKg(p.real))])]),
    ),
  );
  const puntosYCifras = (serie: readonly PuntoDibujado[], clase: string) => (
    <g class={clase}>
      {serie.map((p) => (
        <g key={p.id}>
          <circle cx={p.x} cy={p.y} r={4.5} />
          <text x={p.x} y={p.debajo ? p.y + 19 : p.y - 11}>
            {formatearCifraKg(p.valor)}
          </text>
        </g>
      ))}
    </g>
  );
  return (
    <section class="evolucion">
      <h2>{t.gym.evolucion}</h2>
      <svg viewBox={`0 0 ${LIENZO.ancho} ${LIENZO.alto}`} role="img" aria-label={descripcion}>
        <line x1={0} y1={LIENZO.eje} x2={LIENZO.ancho} y2={LIENZO.eje} />
        {puntos.map((p, i) => (
          <text key={p.id} class="evolucion-fecha" x={x[i]} y={LIENZO.fechas}>
            {fecha(p)}
          </text>
        ))}
        {/* Las dos líneas primero: ninguna pasa por encima de una cifra. */}
        <polyline class="linea-real" points={trazo(real)} />
        {dos && <polyline class="linea-estimado" points={trazo(estimado)} />}
        {puntosYCifras(real, 'linea-real')}
        {puntosYCifras(estimado, 'linea-estimado')}
      </svg>
      <div class="evolucion-leyenda" aria-hidden="true">
        {dos && <span class="leyenda-estimado">{nombreEstimado}</span>}
        <span class="leyenda-real">{es.rm.real}</span>
      </div>
    </section>
  );
}
