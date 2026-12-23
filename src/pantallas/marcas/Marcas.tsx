// Marcas (contrato, 4.6 y 14): tus referencias, una tarjeta por cada cosa que se
// compara entre sí. Tocar una marca la abre: las escritas a mano, en su
// formulario (Marca.tsx); las que vienen de un test, en una hoja.
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { aplicarMarca, serieDeMarca, tarjetasDeMarcas, type CambioDeMarca, type MejorEnEntreno, type ResultadoMarca, type TarjetaMarcas } from '../../dominio/marcas';
import type { Datos, Fecha, Referencia, Sesion } from '../../dominio/tipos';
import { COLOR_SECCION, useHojas, verElegido } from '../comunes';
import { FILTROS, type Filtro } from '../ejercicios/logica';
import { lineasDeMarca } from '../sesion/edicion';
import { HojaBorrarMarca, HojaConfirmar, HojaMarcaDeTest } from './Hojas';
import { describirClave, detalleDeMarca, gruposDeMarcas, textoEnEntreno, textoPrincipal, textoUsan, textoValor, tituloDeClave } from './logica';

const t = es.marcas;

interface Props {
  datos: Datos;
  enCurso: Sesion | null;
  hoy: Fecha;
  // Los dos viven en App: al abrir una marca y volver, la lista sigue donde estaba.
  filtro: Filtro;
  alFiltrar: (filtro: Filtro) => void;
  /** Cuánto se ha bajado en la lista, en píxeles. No es un estado: cambia al desplazarse y no hay que volver a pintar. */
  posicion: { current: number };
  alAnadir: () => void;
  alEditar: (marca: Referencia) => void;
  /** «Corregir en el entreno»: su entreno en edición, en la serie de la marca. */
  alCorregir: (sesion: Sesion, serieId: string) => void;
  alEscribir: (cambio: CambioDeMarca) => Promise<ResultadoMarca>;
}

type HojaMarcas =
  | { tipo: 'test'; marca: Referencia }
  | { tipo: 'confirmar'; marca: Referencia; lineas: string[] }
  | { tipo: 'borrar'; marca: Referencia; lineas: string[] };

export function Marcas({ datos, enCurso, hoy, filtro, alFiltrar, posicion, alAnadir, alEditar, alCorregir, alEscribir }: Props) {
  const hojas = useHojas<HojaMarcas>();
  const { hoja, cerrar } = hojas;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tarjetas = useMemo(() => tarjetasDeMarcas(datos), [datos]);
  const grupos = useMemo(() => gruposDeMarcas(tarjetas, datos.ejercicios, filtro), [tarjetas, datos.ejercicios, filtro]);

  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = posicion.current;
  }, []);

  const tocar = (marca: Referencia) => {
    if (marca.serie_id === null) return alEditar(marca);
    setError(null);
    hojas.abrir({ tipo: 'test', marca });
  };

  const escribir = async (marca: Referencia, cambio: CambioDeMarca) => {
    setOcupado(true);
    const r = await alEscribir(cambio);
    setOcupado(false);
    if (r.ok) return cerrar();
    setError(r.error);
    hojas.cambiar({ tipo: 'test', marca });
  };

  const guardar = (marca: Referencia) => {
    const previa = aplicarMarca(datos, { guardar: marca }, Date.now());
    if (!previa.ok) return setError(previa.error);
    const lineas = lineasDeMarca(previa.repercusion, datos);
    if (lineas.length > 0) hojas.cambiar({ tipo: 'confirmar', marca, lineas });
    else void escribir(marca, { guardar: marca });
  };

  const pedirBorrar = (marca: Referencia) => {
    const previa = aplicarMarca(datos, { borrar: marca.id }, Date.now());
    hojas.cambiar({ tipo: 'borrar', marca, lineas: previa.ok ? lineasDeMarca(previa.repercusion, datos) : [] });
  };

  /** Al entreno del que sale una marca, guardada o no, con su serie señalada. */
  const corregir = (marca: Pick<Referencia, 'serie_id'>) => {
    const origen = serieDeMarca(marca, datos.sesiones);
    if (origen) alCorregir(origen.sesion, origen.ctx.serie.id);
  };

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{es.navegacion.marcas}</div>
        </div>
      </div>

      {tarjetas.length > 0 && (
        <div class="lista-filtros">
          <div class="filtros" ref={verElegido} role="group" aria-label={es.ejercicios.filtrosAria}>
            {FILTROS.map((f) => (
              <button
                key={f}
                aria-pressed={f === filtro}
                onClick={() => {
                  alFiltrar(f);
                  if (lista.current) lista.current.scrollTop = 0;
                }}
              >
                {f === 'todos' ? t.todas : es.secciones[f]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div class="desplazable lista-ejercicios" ref={lista} onScroll={(e) => (posicion.current = (e.currentTarget as HTMLElement).scrollTop)}>
        {grupos.map((g) => (
          <div key={g.seccion} class="lista-grupo">
            <span class="titulillo" style={{ color: COLOR_SECCION[g.seccion] }}>
              {es.ejercicios.grupo(es.secciones[g.seccion], g.tarjetas.length)}
            </span>
            {g.tarjetas.map((x) => (
              <Tarjeta key={x.clave} tarjeta={x} datos={datos} hoy={hoy} alTocar={tocar} alIrAlEntreno={corregir} />
            ))}
          </div>
        ))}
        {grupos.length === 0 && (
          <div class="vacia">
            {tarjetas.length === 0 ? (
              <>
                <span class="vacia-titulo">{t.vacia}</span>
                <span class="vacia-texto">{t.vaciaSub}</span>
              </>
            ) : (
              filtro !== 'todos' && <span class="vacia-texto">{t.vaciaSeccion(es.secciones[filtro])}</span>
            )}
          </div>
        )}
      </div>

      <div class="marcas-pie">
        <button class="boton boton-acento" onClick={alAnadir}>
          {t.anadir}
        </button>
      </div>

      {hoja?.tipo === 'test' && (
        <HojaMarcaDeTest
          key={hoja.marca.id}
          marca={hoja.marca}
          datos={datos}
          enCurso={enCurso}
          hoy={hoy}
          ocupado={ocupado}
          error={error}
          alGuardar={guardar}
          alCorregir={() => corregir(hoja.marca)}
          alBorrar={() => pedirBorrar(hoja.marca)}
          alCerrar={cerrar}
        />
      )}
      {hoja?.tipo === 'confirmar' && <HojaConfirmar lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir(hoja.marca, { guardar: hoja.marca })} alCerrar={cerrar} />}
      {hoja?.tipo === 'borrar' && (
        <HojaBorrarMarca marca={hoja.marca} datos={datos} lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir(hoja.marca, { borrar: hoja.marca.id })} alCerrar={cerrar} />
      )}
    </div>
  );
}

interface PropsTarjeta {
  tarjeta: TarjetaMarcas;
  datos: Datos;
  hoy: Fecha;
  alTocar: (marca: Referencia) => void;
  /** Ir a la serie de la que sale la mejor de los entrenos, para corregirla si se apuntó mal. */
  alIrAlEntreno: (mejor: MejorEnEntreno) => void;
}

function Tarjeta({ tarjeta, datos, hoy, alTocar, alIrAlEntreno }: PropsTarjeta) {
  const { seccion, clave, marcas, mejorId, enEntreno } = tarjeta;
  const { nombre, detalles } = describirClave(seccion, clave, datos.ejercicios);
  const titulo = tituloDeClave(seccion, clave, datos.ejercicios);
  const usan = textoUsan(tarjeta.usan);
  return (
    <section class="marca" aria-label={titulo}>
      <div class="marca-cabecera">
        <span class="fila-textos">
          <span class="fila-nombre">{nombre}</span>
          {detalles.length > 0 && <span class="fila-datos">{t.partes(detalles)}</span>}
        </span>
        <span class="marca-principal">{textoPrincipal(tarjeta)}</span>
      </div>
      {marcas.map((r) => {
        const valor = textoValor(seccion, r.valor);
        return (
          <button key={r.id} class="marca-fila" aria-label={t.editarAria(titulo, t.partes([valor, detalleDeMarca(r, hoy)]))} onClick={() => alTocar(r)}>
            <span class="marca-valor">{valor}</span>
            <span class="marca-detalle">{detalleDeMarca(r, hoy)}</span>
            {r.id === mejorId && <span class="insignia">{t.mejor}</span>}
            <span class="campo-flecha" aria-hidden="true">
              ›
            </span>
          </button>
        );
      })}
      {enEntreno && (
        <button
          class="marca-fila"
          aria-label={t.irAlEntrenoAria(t.partes([textoValor(seccion, enEntreno.valor), textoEnEntreno(enEntreno, hoy)]))}
          onClick={() => alIrAlEntreno(enEntreno)}
        >
          <span class="marca-valor">{textoValor(seccion, enEntreno.valor)}</span>
          <span class="marca-detalle">{textoEnEntreno(enEntreno, hoy)}</span>
          <span class="campo-flecha" aria-hidden="true">
            ›
          </span>
        </button>
      )}
      {usan && <span class="marca-pie">{usan}</span>}
    </section>
  );
}
