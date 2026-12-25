// El detalle de un ejercicio de gimnasio (contrato, 4.6 y decisión 20): de qué RM
// salen sus %, la tabla en kg, la evolución y sus tests. Elegir otro RM se
// guarda al tocarlo y vale desde ese momento.
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { detalleDeGimnasio } from '../../dominio/detalleGimnasio';
import { formatearCifraKg, formatearKg, formatearPorcentaje } from '../../dominio/formato';
import { avisosRM, elegirRMDesdeAhora } from '../../dominio/marcas';
import { esAMano } from '../../dominio/referencias';
import type { Datos, Fecha, MetodoRM, Referencia, Sesion } from '../../dominio/tipos';
import type { AccionesDeMarca } from './acciones';
import { Evolucion } from './Evolucion';
import { describirClave, filaDeMarca, nombreDeRM, opcionesDeDetalle, textoAviso, textoUsan, textoValor, tituloDeClave } from './logica';

const t = es.marcas;

interface Props {
  ejercicioId: string;
  datos: Datos;
  enCurso: Sesion | null;
  hoy: Fecha;
  acciones: AccionesDeMarca;
  /** El botón «+ Añadir», junto a las marcas guardadas. */
  anadir: ComponentChildren;
}

export function DetalleGimnasio({ ejercicioId, datos, enCurso, hoy, acciones, anadir }: Props) {
  const d = useMemo(() => detalleDeGimnasio(datos, ejercicioId), [datos, ejercicioId]);
  /** Lo que el último cambio de RM hace en el entreno en curso. */
  const [avisos, setAvisos] = useState<string[]>([]);
  const marcas = d.tarjeta?.marcas ?? [];
  const usan = textoUsan(d.tarjeta?.usan ?? []);

  const elegir = (marca: Referencia, metodo: MetodoRM) => {
    if (metodo === marca.metodo) return;
    const nueva = elegirRMDesdeAhora(marca, metodo, datos.sesiones, enCurso, Date.now());
    const lineas = avisosRM(datos, enCurso, nueva).map((a) => textoAviso(a, hoy));
    acciones.guardar(nueva, () => setAvisos(lineas));
  };

  return (
    <>
      <div class="detalle-seccion">
        {d.calistenia ? <Lastre marca={d.tarjeta?.principal ?? null} /> : <DeDonde detalle={d} datos={datos} ocupado={acciones.ocupado} alElegir={elegir} />}
        {avisos.length > 0 && (
          <span class="aviso-verde" role="status">
            {avisos.join(' ')}
          </span>
        )}
        {acciones.error && (
          <span class="error-texto" role="alert">
            {acciones.error}
          </span>
        )}
        {d.tabla.length > 0 && (
          <dl class="tabla-pct">
            {d.tabla.map(({ pct, kg }) => (
              <div key={pct}>
                <dt>{formatearPorcentaje(pct / 100)}</dt>
                <dd>{formatearCifraKg(kg)}</dd>
              </div>
            ))}
          </dl>
        )}
        {usan && <p class="detalle-texto">{usan}</p>}
      </div>

      {d.evolucion.length > 0 && <Evolucion puntos={d.evolucion} />}

      <div class="detalle-seccion">
        <div class="detalle-titulo">
          <h2>{marcas.every(esAMano) ? t.gym.guardadas : t.gym.tests}</h2>
          {anadir}
        </div>
        <div class="marcas-tarjeta">
          {marcas.map((r) => {
            const f = filaDeMarca(r, d.calistenia, hoy);
            const titulo = tituloDeClave('gym', r.clave, datos.ejercicios);
            return (
              <button
                key={r.id}
                class="marcas-fila"
                aria-label={t.editarAria(titulo, t.partes([f.hecho, f.detalle, ...f.valores.map((v) => `${v.nombre} ${v.valor}`)]))}
                onClick={() => {
                  setAvisos([]);
                  acciones.tocar(r);
                }}
              >
                <span class="marcas-fila-textos">
                  <span class="test-hecho">{f.hecho}</span>
                  <span class="marcas-datos">
                    {f.detalle}
                    {r.id === d.tarjeta!.mejorId && <span class="insignia">{t.mejor}</span>}
                  </span>
                </span>
                <span class="test-valores">
                  {f.valores.map((v) => (
                    <span key={v.nombre}>
                      {v.nombre} <strong>{v.valor}</strong>
                    </span>
                  ))}
                </span>
                <span class="campo-flecha" aria-hidden="true">
                  ›
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Un RM sin nada que elegir. */
const UnRM = ({ valor, nombre }: { valor: string; nombre: string }) => (
  <div class="elegir-rm">
    <div class="un-rm">
      <strong>{valor}</strong>
      <span>{nombre}</span>
    </div>
  </div>
);

function Lastre({ marca }: { marca: Referencia | null }) {
  return (
    <>
      <h2>{t.gym.tuLastre}</h2>
      {marca && <UnRM valor={textoValor('gym', marca.clave, marca.valor)} nombre={nombreDeRM(marca)} />}
    </>
  );
}

interface PropsDeDonde {
  detalle: ReturnType<typeof detalleDeGimnasio>;
  datos: Datos;
  ocupado: boolean;
  alElegir: (marca: Referencia, metodo: MetodoRM) => void;
}

function DeDonde({ detalle: { vigente, porcentajesDe }, datos, ocupado, alElegir }: PropsDeDonde) {
  // Los de una variante sin RM propio salen de su base, y se eligen en el detalle de esa.
  if (porcentajesDe !== null) {
    const { nombre } = describirClave('gym', porcentajesDe, datos.ejercicios);
    return (
      <>
        <h2>{t.gym.salenDe}</h2>
        {vigente ? <UnRM valor={formatearKg(vigente.valor)} nombre={t.gym.sobre(nombre)} /> : <p class="detalle-texto">{t.gym.sinRMDe(nombre)}</p>}
        {vigente && <p class="detalle-texto">{t.gym.tusPesos}</p>}
      </>
    );
  }
  if (!vigente) return null;
  const opciones = vigente.test_gym ? opcionesDeDetalle(vigente.test_gym) : [];
  const sePuede = opciones.length > 1;
  return (
    <>
      <h2>{t.gym.salenDe}</h2>
      {sePuede ? (
        <div class="elegir-rm" role="group" aria-label={t.gym.salenDe}>
          {opciones.map((o) => (
            <button key={o.metodo} aria-pressed={o.metodo === vigente.metodo} disabled={ocupado} onClick={() => alElegir(vigente, o.metodo)}>
              <strong>{o.valor}</strong>
              <span>{o.nombre}</span>
            </button>
          ))}
        </div>
      ) : (
        <UnRM valor={formatearKg(vigente.valor)} nombre={nombreDeRM(vigente)} />
      )}
      <p class="detalle-texto">{sePuede ? t.gym.siLoCambias : t.gym.tusPesos}</p>
    </>
  );
}
