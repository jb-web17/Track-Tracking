// El detalle de una línea de Marcas. En gimnasio, sus % y sus tests
// (DetalleGimnasio.tsx). En lo demás, de momento, sus marcas guardadas y la
// mejor de los entrenos: los gráficos por periodos son el bloque 5 de la v2.
import { useMemo } from 'preact/hooks';
import { es } from '../../textos/es';
import { mayusculaInicial } from '../../dominio/formato';
import { lineasDeMarcas, type LineaMarcas } from '../../dominio/listaDeMarcas';
import type { MejorEnEntreno, TarjetaMarcas } from '../../dominio/marcas';
import type { Datos, Fecha, Referencia } from '../../dominio/tipos';
import { COLOR_SECCION } from '../comunes';
import { useAccionesDeMarca, type PropsAcciones } from './acciones';
import { DetalleGimnasio } from './DetalleGimnasio';
import { describirClave, detalleDeMarca, nombreDeLinea, textoEnEntreno, textoPrincipal, textoValor, tituloDeClave } from './logica';

const t = es.marcas;

interface Props extends PropsAcciones {
  /** La que se tocó en la lista. Lo que enseña sale siempre de los datos de ahora. */
  linea: LineaMarcas;
  /** «+ Añadir», con el ejercicio o la distancia ya puestos. Sin clave, solo la sección. */
  alAnadir: (clave: string | undefined) => void;
  alVolver: () => void;
}

export function Detalle(p: Props) {
  const { datos, hoy } = p;
  const linea = useMemo(() => lineasDeMarcas(datos).find((x) => x.id === p.linea.id) ?? null, [datos, p.linea.id]);
  const acciones = useAccionesDeMarca(p);
  // Al corregir una marca puede cambiar la clave más reciente; «+ Añadir» parte de la de ahora.
  const { seccion } = p.linea;
  const clave = (linea ?? p.linea).tipo === 'rodajes' ? undefined : (linea ?? p.linea).tarjetas[0]!.clave;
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
      </div>
      <div class="desplazable detalle">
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
          <div class="detalle-seccion">
            <div class="detalle-titulo">
              <h2>{t.gym.guardadas}</h2>
              {anadir}
            </div>
            {linea.tarjetas.map((x) => (
              <Tarjeta key={x.clave} tarjeta={x} suelta={linea.tipo === 'rodajes'} datos={datos} hoy={hoy} alTocar={acciones.tocar} alIrAlEntreno={acciones.corregir} />
            ))}
          </div>
        )}
      </div>
      {acciones.hojas}
    </div>
  );
}

interface PropsTarjeta {
  tarjeta: TarjetaMarcas;
  /** En Rodajes cada una es de una distancia: lleva su nombre. En lo demás, ya está arriba. */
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
      <div class="marca-cabecera">
        <span class="fila-textos">
          <span class="fila-nombre">{suelta ? titulo : mayusculaInicial(t.partes(describirClave(seccion, clave, datos.ejercicios).detalles))}</span>
        </span>
        <span class="marca-principal">{textoPrincipal(tarjeta)}</span>
      </div>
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
