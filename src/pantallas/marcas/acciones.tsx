// Lo que se hace con una marca desde cualquier detalle: abrirla, cambiar su RM,
// guardarla, borrarla e ir a su entreno, con las hojas que hacen falta.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { aplicarMarca, serieDeMarca, type CambioDeMarca, type ResultadoMarca } from '../../dominio/marcas';
import type { Datos, Fecha, Referencia, Sesion } from '../../dominio/tipos';
import { useHojas } from '../comunes';
import { lineasDeMarca } from '../sesion/edicion';
import { HojaBorrarMarca, HojaConfirmar, HojaMarcaDeTest } from './Hojas';

export interface PropsAcciones {
  datos: Datos;
  enCurso: Sesion | null;
  hoy: Fecha;
  /** Una marca escrita a mano o suelta: a su formulario. */
  alEditar: (marca: Referencia) => void;
  /** «Corregir en el entreno»: su entreno en edición, en la serie de la marca. */
  alCorregir: (sesion: Sesion, serieId: string) => void;
  alEscribir: (cambio: CambioDeMarca) => Promise<ResultadoMarca>;
}

export interface AccionesDeMarca {
  /** Tocar una marca: las que vienen de un test, en su hoja; las demás, en su formulario. */
  tocar: (marca: Referencia) => void;
  /** Guarda sin abrir la hoja; si cambia algo en los entrenos guardados, antes lo dice y pregunta. `alGuardar`: cuando ya está. */
  guardar: (marca: Referencia, alGuardar?: () => void) => void;
  /** Al entreno del que sale una marca, guardada o no, con su serie señalada. */
  corregir: (marca: Pick<Referencia, 'serie_id'>) => void;
  ocupado: boolean;
  /** Lo que ha fallado al guardar, si no hay una hoja que lo enseñe. */
  error: string | null;
  hojas: ComponentChildren;
}

type HojaMarcas = { tipo: 'test'; marca: Referencia } | { tipo: 'confirmar' | 'borrar'; marca: Referencia; lineas: string[]; alGuardar?: (() => void) | undefined };

export function useAccionesDeMarca({ datos, enCurso, hoy, alEditar, alCorregir, alEscribir }: PropsAcciones): AccionesDeMarca {
  const hojas = useHojas<HojaMarcas>();
  const { hoja, cerrar } = hojas;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tocar = (marca: Referencia) => {
    if (marca.serie_id === null) return alEditar(marca);
    setError(null);
    hojas.abrir({ tipo: 'test', marca });
  };

  const escribir = async (marca: Referencia, cambio: CambioDeMarca, alGuardar?: () => void) => {
    setOcupado(true);
    const r = await alEscribir(cambio);
    setOcupado(false);
    if (r.ok) {
      alGuardar?.();
      return cerrar();
    }
    setError(r.error);
    if (hoja) hojas.cambiar({ tipo: 'test', marca });
  };

  const guardar = (marca: Referencia, alGuardar?: () => void) => {
    setError(null);
    const previa = aplicarMarca(datos, { guardar: marca }, Date.now());
    if (!previa.ok) return setError(previa.error);
    const lineas = lineasDeMarca(previa.repercusion, datos);
    if (lineas.length === 0) return void escribir(marca, { guardar: marca }, alGuardar);
    const confirmar: HojaMarcas = { tipo: 'confirmar', marca, lineas, alGuardar };
    if (hoja) hojas.cambiar(confirmar);
    else hojas.abrir(confirmar);
  };

  const pedirBorrar = (marca: Referencia) => {
    const previa = aplicarMarca(datos, { borrar: marca.id }, Date.now());
    hojas.cambiar({ tipo: 'borrar', marca, lineas: previa.ok ? lineasDeMarca(previa.repercusion, datos) : [] });
  };

  const corregir = (marca: Pick<Referencia, 'serie_id'>) => {
    const origen = serieDeMarca(marca, datos.sesiones);
    if (origen) alCorregir(origen.sesion, origen.ctx.serie.id);
  };

  return {
    tocar,
    guardar,
    corregir,
    ocupado,
    error: hoja ? null : error,
    hojas: (
      <>
        {hoja?.tipo === 'test' && (
          <HojaMarcaDeTest
            key={hoja.marca.id}
            marca={hoja.marca}
            datos={datos}
            enCurso={enCurso}
            hoy={hoy}
            ocupado={ocupado}
            error={error}
            alGuardar={(marca) => guardar(marca)}
            alCorregir={() => corregir(hoja.marca)}
            alBorrar={() => pedirBorrar(hoja.marca)}
            alCerrar={cerrar}
          />
        )}
        {hoja?.tipo === 'confirmar' && <HojaConfirmar lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir(hoja.marca, { guardar: hoja.marca }, hoja.alGuardar)} alCerrar={cerrar} />}
        {hoja?.tipo === 'borrar' && (
          <HojaBorrarMarca marca={hoja.marca} datos={datos} lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir(hoja.marca, { borrar: hoja.marca.id })} alCerrar={cerrar} />
        )}
      </>
    ),
  };
}
