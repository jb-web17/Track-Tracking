// Ver un entreno guardado (boceto/dia-y-mes; contrato, 8): sus cifras, una tarjeta
// por cada cosa que se hizo y cómo salió frente a la misma carga del ciclo
// anterior. Aquí no se cambia nada: «Editar» abre la edición (4.4.1). El cálculo
// está en dominio/verEntreno.ts y lo que dice, en logica.ts.
import { Fragment, type ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { es } from '../../textos/es';
import type { Datos, Fecha, Sesion } from '../../dominio/tipos';
import { verEntreno, type EntrenoVisto, type Tarjeta, type TarjetaAlturas, type TarjetaGym, type TarjetaMedida } from '../../dominio/verEntreno';
import { COLOR_SECCION } from '../comunes';
import { GraficoSeries } from '../graficos/GraficoSeries';
import { textoPertiga } from '../verticales/logica';
import {
  cifrasDeCabecera,
  descripcionDeGrafico,
  dibujoDe,
  escribirTarjeta,
  explicacion,
  filaDeAltura,
  intentosEscritos,
  subtitulo,
  textoAnteriorGym,
  textoNota,
  textoSerieGym,
  tieneGrafico,
  valoresDeTest,
  type CifraEscrita,
} from './logica';

const t = es.verEntreno;

interface Props {
  sesion: Sesion;
  datos: Datos;
  hoy: Fecha;
  /** Cuánto se ha bajado, en píxeles. Vive en App: al editar y volver, sigue donde estaba. */
  posicion: { current: number };
  alEditar: () => void;
  alVolver: () => void;
}

export function VerEntreno({ sesion, datos, hoy, posicion, alEditar, alVolver }: Props) {
  const visto = useMemo(() => verEntreno(sesion, datos), [sesion, datos]);
  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = posicion.current;
  }, []);
  const cifras = cifrasDeCabecera(visto);
  const texto = explicacion(visto, hoy);
  const comentario = sesion.comentario.trim();
  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={t.volver} onClick={alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <h1 class="sesion-titulo ver-titulo">{sesion.titulo.trim() || es.inicio.sinTitulo}</h1>
          <div class="sesion-sub">{subtitulo(sesion, visto, hoy)}</div>
        </div>
        <button class="ver-editar" onClick={alEditar}>
          {t.editar}
        </button>
      </div>

      <div class="desplazable ver" ref={lista} onScroll={(e) => (posicion.current = (e.currentTarget as HTMLElement).scrollTop)}>
        {cifras.length > 0 && (
          <dl class="ver-cifras">
            {cifras.map((c) => (
              <div key={c.nombre}>
                <dt>{c.nombre}</dt>
                <dd>{c.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        {comentario && <p class="ver-comentario">{comentario}</p>}
        {texto && <p class="ver-explicacion">{texto}</p>}
        {visto.tarjetas.map((x) =>
          x.tipo === 'transiciones' ? (
            <p key="transiciones" class="ver-explicacion">
              {t.transiciones(t.partes(x.nombres))}
            </p>
          ) : (
            <UnaTarjeta key={`${x.seccion}|${x.clave}`} tarjeta={x} datos={datos} comparadoCon={visto.comparadoCon} hoy={hoy} />
          ),
        )}
        {visto.tarjetas.length === 0 && <p class="ver-explicacion">{t.vacio}</p>}
      </div>
    </div>
  );
}

interface PropsTarjeta<T> {
  tarjeta: T;
  comparadoCon: EntrenoVisto['comparadoCon'];
  hoy: Fecha;
}

function UnaTarjeta({ tarjeta, datos, comparadoCon, hoy }: PropsTarjeta<Tarjeta> & { datos: Datos }) {
  const { nombre, detalle, media, cifra } = escribirTarjeta(tarjeta, datos.ejercicios);
  const etiqueta = tarjeta.test && <span class="insignia tuyo">{t.test}</span>;
  let contenido: ComponentChildren;
  if (tarjeta.tipo === 'gym') contenido = <SeriesGym tarjeta={tarjeta} comparadoCon={comparadoCon} hoy={hoy} />;
  else if (tarjeta.tipo === 'alturas') contenido = <Alturas tarjeta={tarjeta} unidad={datos.ajustes.unidad_agarre} />;
  else contenido = tieneGrafico(tarjeta) && <Medidas tarjeta={tarjeta} nombre={nombre} comparadoCon={comparadoCon} hoy={hoy} />;
  return (
    <section class="ver-tarjeta" style={{ '--seccion': COLOR_SECCION[tarjeta.seccion] }}>
      <div class="ver-tarjeta-cabecera">
        <h2>
          {nombre}
          {cifra && etiqueta}
        </h2>
        {cifra ? <UnaCifra {...cifra} verde={cifra.nombre === t.mejor} /> : etiqueta}
      </div>
      {(detalle || media) && (
        <p class="ver-detalle">
          {detalle}
          {media && (
            <>
              {' · '}
              <UnaCifra {...media} />
            </>
          )}
        </p>
      )}
      {contenido}
      {tarjeta.notas.map((n) => (
        <p key={n.puesto} class="ver-detalle">
          {textoNota(tarjeta, n)}
        </p>
      ))}
    </section>
  );
}

const UnaCifra = ({ nombre, valor, diferencia, juicio, verde }: CifraEscrita & { verde?: boolean }) => (
  <span class="ver-cifra">
    {nombre && `${nombre} `}
    <strong class={verde ? 'mejor' : undefined}>{valor}</strong>
    {diferencia !== null && (
      <>
        {' '}
        <span class={`resumen-diferencia ${juicio ?? ''}`}>{diferencia}</span>
      </>
    )}
  </span>
);

function Medidas({ tarjeta, nombre, comparadoCon, hoy }: PropsTarjeta<TarjetaMedida> & { nombre: string }) {
  const dibujo = dibujoDe(tarjeta);
  const mejorId = tarjeta.mejor!.id;
  const todos = intentosEscritos(tarjeta);
  return (
    <>
      <GraficoSeries dibujo={dibujo} mejorId={mejorId} descripcion={descripcionDeGrafico(tarjeta, nombre, comparadoCon, hoy)} />
      {!dibujo.todas && (
        <p class="ver-todas">
          {todos.map(({ id, texto }, i) => (
            <Fragment key={id}>
              {i > 0 && ' '}
              <span>
                <span class={id === mejorId ? 'mejor' : undefined}>{texto}</span>
                {i < todos.length - 1 && ' ·'}
              </span>
            </Fragment>
          ))}
        </p>
      )}
    </>
  );
}

/** En pértiga, encima de las alturas va con qué se saltaron, y otra vez cada vez que cambia. */
const Alturas = ({ tarjeta, unidad }: { tarjeta: TarjetaAlturas; unidad: Datos['ajustes']['unidad_agarre'] }) => (
  <ul class="ver-alturas">
    {tarjeta.filas.map((fila, n) => {
      const f = filaDeAltura(fila);
      const con = textoPertiga(fila, unidad);
      const antes = tarjeta.filas[n - 1];
      return (
        <Fragment key={n}>
          {con && (!antes || textoPertiga(antes, unidad) !== con) && <li class="ver-pertiga">{con}</li>}
          <li>
            <span class="solo-lectores">{f.aria}</span>
            <span aria-hidden="true">{f.altura}</span>
            <span aria-hidden="true" class="ver-saltos">
              {f.saltos.map((s, i) => (
                <span key={i} class={s.salvado ? 'mejor' : undefined}>
                  {s.simbolo}
                </span>
              ))}
            </span>
            <span aria-hidden="true" class="ver-cuantos">
              {f.cuantos}
            </span>
          </li>
        </Fragment>
      );
    })}
  </ul>
);

function SeriesGym({ tarjeta, comparadoCon, hoy }: PropsTarjeta<TarjetaGym>) {
  const anterior = textoAnteriorGym(tarjeta, comparadoCon, hoy);
  return (
    <>
      <ul class="ver-series">
        {tarjeta.series.map((s) => (
          <li key={s.id} class={s.test ? 'de-test' : undefined}>
            {textoSerieGym(s)}
          </li>
        ))}
      </ul>
      {tarjeta.rm && (
        <p class="ver-detalle">
          {valoresDeTest(tarjeta.rm).map(({ nombre, valor }, i) => (
            <span key={nombre}>
              {i > 0 && ' · '}
              {nombre}
              {valor && (
                <>
                  {' '}
                  <strong class={nombre === es.marcas.conRir ? 'con-rir' : undefined}>{valor}</strong>
                </>
              )}
            </span>
          ))}
        </p>
      )}
      {anterior && <p class="ver-detalle">{anterior}</p>}
    </>
  );
}
