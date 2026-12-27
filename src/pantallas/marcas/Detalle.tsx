// El detalle de una línea de Marcas. En gimnasio, sus % y sus tests
// (DetalleGimnasio.tsx). En lo demás, el gráfico día a día y la tabla
// (DetalleDias.tsx) y, al final y plegadas, sus marcas guardadas.
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { es } from '../../textos/es';
import { lineasDeMarcas, type LineaMarcas } from '../../dominio/listaDeMarcas';
import type { MejorEnEntreno, TarjetaMarcas } from '../../dominio/marcas';
import type { Datos, Fecha, Referencia, Sesion } from '../../dominio/tipos';
import { COLOR_SECCION } from '../comunes';
import { useAccionesDeMarca, type PropsAcciones } from './acciones';
import { DetalleDias, type EstadoDetalle } from './DetalleDias';
import { DetalleGimnasio } from './DetalleGimnasio';
import { opcionesDeClave } from './dias';
import { detalleDeMarca, nombreDeLinea, textoEnEntreno, textoPrincipal, textoValor, tituloDeClave } from './logica';

const t = es.marcas;

interface Props extends PropsAcciones {
  /** La que se tocó en la lista. Lo que enseña sale siempre de los datos de ahora. */
  linea: LineaMarcas;
  /** «+ Añadir», con el ejercicio o la distancia ya puestos. Sin clave, solo la sección. */
  alAnadir: (clave: string | undefined) => void;
  /** Lo elegido: la clave, el periodo y el día. Vive en App: al abrir un entreno y volver, sigue igual. */
  estado: EstadoDetalle;
  alCambiar: (cambio: Partial<EstadoDetalle>) => void;
  /** Cuánto se ha bajado, en píxeles. */
  posicion: { current: number };
  /** «Ver el entreno» del día elegido. */
  alVer: (sesion: Sesion) => void;
  alVolver: () => void;
}

export function Detalle(p: Props) {
  const { datos, hoy, estado, alCambiar, posicion } = p;
  const linea = useMemo(() => lineasDeMarcas(datos).find((x) => x.id === p.linea.id) ?? null, [datos, p.linea.id]);
  const acciones = useAccionesDeMarca(p);
  // Al corregir una marca puede cambiar la clave más reciente; «+ Añadir» parte de la de ahora.
  const { seccion } = p.linea;
  const { tipo, tarjetas } = linea ?? p.linea;
  const elegida = tipo === 'rodajes' ? undefined : (tarjetas.find((x) => x.clave === estado.clave) ?? tarjetas[0]!);
  const clave = elegida?.clave;
  const opciones = linea && elegida && seccion !== 'gym' ? opcionesDeClave(tarjetas, elegida.clave, datos.ejercicios) : null;
  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = posicion.current;
  }, []);
  const anadir = (
    <button class="boton-anadir-marca" aria-label={t.anadirAria} onClick={() => p.alAnadir(clave)}>
      {t.anadir}
    </button>
  );
  return (
    <div class="pantalla" style={{ '--seccion': COLOR_SECCION[seccion] }}>
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={t.volver} onClick={p.alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="detalle-nombre">{nombreDeLinea(linea ?? p.linea, datos.ejercicios)}</div>
        </div>
        {opciones &&
          (opciones.otra ? (
            <button class="detalle-forma" aria-label={t.dias.cambiarAria(opciones.forma, opciones.otra.nombre)} onClick={() => alCambiar({ clave: opciones.otra!.clave })}>
              {t.dias.calzado(opciones.forma)}
            </button>
          ) : (
            <span class="detalle-forma">{opciones.forma}</span>
          ))}
      </div>
      <div class="desplazable detalle" ref={lista} onScroll={(e) => (posicion.current = (e.currentTarget as HTMLElement).scrollTop)}>
        {linea === null ? (
          <div class="detalle-seccion">
            <div class="detalle-titulo">
              <h2>{t.gym.guardadas}</h2>
              {anadir}
            </div>
            <p class="detalle-texto">{t.vaciaDetalle}</p>
          </div>
        ) : seccion === 'gym' ? (
          <DetalleGimnasio ejercicioId={clave!} datos={datos} enCurso={p.enCurso} hoy={hoy} acciones={acciones} anadir={anadir} />
        ) : (
          <>
            {opciones && opciones.variantes.length > 0 && (
              <div class="filtros detalle-variantes" role="group" aria-label={t.dias.variantes[seccion]}>
                {opciones.variantes.map((v) => (
                  <button key={v.nombre} aria-pressed={v.elegida} onClick={() => alCambiar({ clave: v.clave })}>
                    {v.nombre}
                  </button>
                ))}
              </div>
            )}
            <DetalleDias seccion={seccion} tarjeta={elegida ?? null} datos={datos} hoy={hoy} estado={estado} alCambiar={alCambiar} alVer={p.alVer} />
            <Guardadas tarjetas={elegida ? [elegida] : linea.tarjetas} abiertas={estado.guardadas} alDesplegar={() => alCambiar({ guardadas: !estado.guardadas })} anadir={anadir}>
              {(x) => <Tarjeta key={x.clave} tarjeta={x} suelta={linea.tipo === 'rodajes'} datos={datos} hoy={hoy} alTocar={acciones.tocar} alIrAlEntreno={acciones.corregir} />}
            </Guardadas>
          </>
        )}
      </div>
      {acciones.hojas}
    </div>
  );
}

interface PropsGuardadas {
  tarjetas: readonly TarjetaMarcas[];
  abiertas: boolean;
  alDesplegar: () => void;
  anadir: ComponentChildren;
  children: (tarjeta: TarjetaMarcas) => ComponentChildren;
}

/** «Marcas guardadas · 3», plegado. Dentro, «+ Añadir» y cada marca. */
function Guardadas({ tarjetas, abiertas, alDesplegar, anadir, children }: PropsGuardadas) {
  return (
    <div class="detalle-guardadas">
      <button class="resumen-seccion-cabecera" aria-expanded={abiertas} onClick={alDesplegar}>
        <span class="resumen-seccion-nombre">{t.dias.guardadas(tarjetas.reduce((n, x) => n + x.marcas.length, 0))}</span>
        <span class="resumen-seccion-flecha" aria-hidden="true">
          ▾
        </span>
      </button>
      {abiertas && (
        <div class="detalle-seccion">
          {tarjetas.map(children)}
          {anadir}
        </div>
      )}
    </div>
  );
}

interface PropsTarjeta {
  tarjeta: TarjetaMarcas;
  /** En Rodajes cada una es de una distancia: lleva su nombre y la mejor. En lo demás, ya están arriba. */
  suelta: boolean;
  datos: Datos;
  hoy: Fecha;
  alTocar: (marca: Referencia) => void;
  /** Ir a la serie de la que sale la mejor de los entrenos, para corregirla si se apuntó mal. */
  alIrAlEntreno: (mejor: MejorEnEntreno) => void;
}

/** Las marcas de una clave: las guardadas y la mejor hecha en un entreno. */
function Tarjeta({ tarjeta, suelta, datos, hoy, alTocar, alIrAlEntreno }: PropsTarjeta) {
  const { seccion, clave, marcas, enEntreno } = tarjeta;
  const titulo = tituloDeClave(seccion, clave, datos.ejercicios);
  const valorDe = (valor: number) => textoValor(seccion, clave, valor);
  return (
    <section class="marca" aria-label={titulo}>
      {suelta && (
        <div class="marca-cabecera">
          <span class="fila-textos">
            <span class="fila-nombre">{titulo}</span>
          </span>
          <span class="marca-principal">{textoPrincipal(tarjeta)}</span>
        </div>
      )}
      {marcas.map((r) => (
        <button key={r.id} class="marca-fila" aria-label={t.editarAria(titulo, t.partes([valorDe(r.valor), detalleDeMarca(r, hoy)]))} onClick={() => alTocar(r)}>
          <span class="marca-valor">{valorDe(r.valor)}</span>
          <span class="marca-detalle">{detalleDeMarca(r, hoy)}</span>
          <span class="campo-flecha" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
      {enEntreno && (
        <button class="marca-fila" aria-label={t.irAlEntrenoAria(t.partes([valorDe(enEntreno.valor), textoEnEntreno(enEntreno, hoy)]))} onClick={() => alIrAlEntreno(enEntreno)}>
          <span class="marca-valor">{valorDe(enEntreno.valor)}</span>
          <span class="marca-detalle">{textoEnEntreno(enEntreno, hoy)}</span>
          <span class="campo-flecha" aria-hidden="true">
            ›
          </span>
        </button>
      )}
    </section>
  );
}
