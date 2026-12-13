// Pantalla «Tus datos» (secciones 10 y 11): guardar una copia de seguridad,
// importar una, exportar a Excel y descargar las copias automáticas. No está en
// el boceto: sigue el estilo de Inicio (tarjetas) y de Sesión (cabecera).
// El trabajo con el almacén lo hace App; aquí solo se decide qué se ve.
import { useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { CopiaAutomatica, Meta } from '../../almacen/bd';
import type { ResultadoImportarCopia } from '../../almacen/copias';
import { leerCopia } from '../../dominio/copia';
import type { Datos, Instante, Sesion } from '../../dominio/tipos';
import type { ErrorValidacion } from '../../dominio/validacion';
import { Hoja } from '../comunes';
import type { Entrega } from './entregar';
import { avisoReemplazar, cuandoCopiaAutomatica, erroresVisibles, estadoCopia, lineasInforme, resumenArchivo } from './logica';

export type ModoImportar = 'reemplazar' | 'fusionar';

interface Props {
  datos: Datos;
  borrador: Sesion | null;
  meta: Meta | null;
  copias: readonly CopiaAutomatica[];
  /** Si el navegador tiene menú de compartir: entonces se ofrece también «descargar». */
  puedeCompartir: boolean;
  alVolver: () => void;
  alGuardarCopia: (soloDescargar: boolean) => Promise<Entrega | 'error'>;
  alExportarExcel: () => Promise<Entrega | 'error'>;
  alImportar: (texto: string, modo: ModoImportar) => Promise<ResultadoImportarCopia>;
  alDescargarAutomatica: (copia: CopiaAutomatica) => Promise<void>;
}

/** Un mensaje bajo el botón: verde si salió bien, rojo si falló, gris si no pasó nada (por ejemplo, se canceló). */
type Mensaje = null | { texto: string; tono: 'ok' | 'error' | 'neutro' };

type Importacion =
  | { fase: 'nada' }
  | { fase: 'leyendo' }
  | { fase: 'errores'; errores: ErrorValidacion[] }
  | { fase: 'lista'; texto: string; copia: Datos; exportadoEn: Instante; confirmar: boolean }
  | { fase: 'importando' }
  | { fase: 'hecho'; lineas: string[] };

export function TusDatos(props: Props) {
  const { datos, borrador, meta, copias, puedeCompartir, alVolver } = props;
  const [ocupado, setOcupado] = useState<null | 'copia' | 'excel'>(null);
  const [mensajeCopia, setMensajeCopia] = useState<Mensaje>(null);
  const [mensajeExcel, setMensajeExcel] = useState<Mensaje>(null);
  const [imp, setImp] = useState<Importacion>({ fase: 'nada' });
  const archivo = useRef<HTMLInputElement>(null);

  const guardarCopia = async (soloDescargar: boolean) => {
    setOcupado('copia');
    setMensajeCopia({ texto: es.datos.copia.generando, tono: 'neutro' });
    const r = await props.alGuardarCopia(soloDescargar);
    setOcupado(null);
    if (r === 'error') setMensajeCopia({ texto: es.datos.copia.error, tono: 'error' });
    else if (r === 'cancelado') setMensajeCopia({ texto: es.datos.copia.cancelada, tono: 'neutro' });
    else setMensajeCopia({ texto: es.datos.copia.guardada, tono: 'ok' });
  };

  const exportarExcel = async () => {
    setOcupado('excel');
    setMensajeExcel({ texto: es.datos.excel.generando, tono: 'neutro' });
    const r = await props.alExportarExcel();
    setOcupado(null);
    setMensajeExcel(r === 'error' ? { texto: es.datos.excel.error, tono: 'error' } : null);
  };

  const alElegirArchivo = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const elegido = input.files?.[0];
    input.value = ''; // así se puede volver a elegir el mismo archivo
    if (!elegido) return;
    setImp({ fase: 'leyendo' });
    const texto = await elegido.text();
    const leida = leerCopia(texto);
    setImp(leida.ok ? { fase: 'lista', texto, copia: leida.datos, exportadoEn: leida.exportadoEn, confirmar: false } : { fase: 'errores', errores: leida.errores });
  };

  const importar = async (texto: string, modo: ModoImportar) => {
    setImp({ fase: 'importando' });
    const r = await props.alImportar(texto, modo);
    if (r.ok) {
      setImp({ fase: 'hecho', lineas: modo === 'reemplazar' ? [es.datos.importar.reemplazado] : [es.datos.importar.fusionado, ...lineasInforme(r.informe)] });
    } else if ('errores' in r) {
      setImp({ fase: 'errores', errores: r.errores });
    } else {
      setImp({ fase: 'nada' }); // no ocurre: App siempre confirma, porque la hoja roja ya avisó
    }
  };

  const elegirArchivo = () => archivo.current?.click();

  return (
    <div class="pantalla">
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={es.datos.volver} onClick={alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{es.datos.titulo}</div>
          <div class="sesion-sub">{es.datos.sub}</div>
        </div>
      </div>

      <div class="desplazable datos-lista">
        {/* Copia de seguridad */}
        <div class="tarjeta">
          <span class="tarjeta-titulo">{es.datos.copia.titulo}</span>
          <span class="datos-texto">{es.datos.copia.explicacion}</span>
          {meta && (
            <div class="datos-estado">
              {estadoCopia(meta).map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          )}
          <button class="boton boton-acento" disabled={ocupado !== null} onClick={() => void guardarCopia(false)}>
            {es.datos.copia.guardar}
          </button>
          {puedeCompartir && (
            <button class="boton-texto datos-alternativa" disabled={ocupado !== null} onClick={() => void guardarCopia(true)}>
              {es.datos.copia.soloDescargar}
            </button>
          )}
          {mensajeCopia && <span class={`datos-mensaje ${mensajeCopia.tono}`}>{mensajeCopia.texto}</span>}
        </div>

        {/* Importar */}
        <div class="tarjeta">
          <span class="tarjeta-titulo">{es.datos.importar.titulo}</span>
          <span class="datos-texto">{es.datos.importar.explicacion}</span>
          <input ref={archivo} type="file" accept=".json,application/json" hidden onChange={(e) => void alElegirArchivo(e)} />

          {imp.fase === 'leyendo' && <span class="datos-mensaje neutro">{es.datos.importar.leyendo}</span>}
          {imp.fase === 'importando' && <span class="datos-mensaje neutro">{es.datos.importar.importando}</span>}

          {imp.fase === 'errores' && <ErroresArchivo errores={imp.errores} />}

          {imp.fase === 'lista' && (
            <>
              <span class="datos-estado">{resumenArchivo(imp.copia, imp.exportadoEn)}</span>
              <button class="boton boton-borde datos-opcion" onClick={() => void importar(imp.texto, 'fusionar')}>
                <span>{es.datos.importar.fusionar}</span>
                <span class="datos-opcion-sub">{es.datos.importar.fusionarSub}</span>
              </button>
              <button class="boton boton-borde datos-opcion datos-opcion-peligro" onClick={() => setImp({ ...imp, confirmar: true })}>
                <span>{es.datos.importar.reemplazar}</span>
                <span class="datos-opcion-sub">{es.datos.importar.reemplazarSub}</span>
              </button>
            </>
          )}

          {imp.fase === 'hecho' && (
            <div class="datos-estado">
              {imp.lineas.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          )}

          {imp.fase !== 'leyendo' && imp.fase !== 'importando' && (
            <button class={imp.fase === 'lista' ? 'boton-texto datos-alternativa' : 'boton boton-borde'} onClick={elegirArchivo}>
              {imp.fase === 'nada' ? es.datos.importar.elegir : es.datos.importar.otro}
            </button>
          )}
        </div>

        {/* Excel */}
        <div class="tarjeta">
          <span class="tarjeta-titulo">{es.datos.excel.titulo}</span>
          <span class="datos-texto">{es.datos.excel.explicacion}</span>
          <button class="boton boton-borde" disabled={ocupado !== null} onClick={() => void exportarExcel()}>
            {es.datos.excel.exportar}
          </button>
          {mensajeExcel && <span class={`datos-mensaje ${mensajeExcel.tono}`}>{mensajeExcel.texto}</span>}
        </div>

        {/* Copias automáticas, de la más nueva a la más vieja */}
        <div class="tarjeta">
          <span class="tarjeta-titulo">{es.datos.automaticas.titulo}</span>
          <span class="datos-texto">{es.datos.automaticas.explicacion}</span>
          {copias.length === 0 && <span class="datos-estado">{es.datos.automaticas.ninguna}</span>}
          {[...copias].reverse().map((c) => {
            const cuando = cuandoCopiaAutomatica(c.creado_en);
            return (
              <div key={c.id} class="datos-copia">
                <div class="datos-copia-textos">
                  <span class="datos-copia-cuando">{cuando}</span>
                  <span class="datos-copia-motivo">{c.motivo}</span>
                </div>
                <button class="boton-texto datos-descargar" aria-label={es.datos.automaticas.descargarAria(cuando)} onClick={() => void props.alDescargarAutomatica(c)}>
                  {es.datos.automaticas.descargar}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {imp.fase === 'lista' && imp.confirmar && (
        <Hoja titulo={es.datos.importar.hoja.titulo} peligro sinCruz alCerrar={() => setImp({ ...imp, confirmar: false })}>
          {avisoReemplazar(datos, imp.copia, borrador).map((l) => (
            <p key={l} class="hoja-texto">
              {l}
            </p>
          ))}
          <button class="boton boton-peligro" onClick={() => void importar(imp.texto, 'reemplazar')}>
            {es.datos.importar.hoja.confirmar}
          </button>
          <button class="boton boton-borde" onClick={() => setImp({ ...imp, confirmar: false })}>
            {es.datos.importar.hoja.cancelar}
          </button>
        </Hoja>
      )}
    </div>
  );
}

/** Los primeros errores del archivo y cuántos más hay. */
function ErroresArchivo({ errores }: { errores: ErrorValidacion[] }) {
  const { visibles, resto } = erroresVisibles(errores);
  return (
    <div class="datos-errores" role="alert">
      <strong>{es.datos.importar.noValido}</strong>
      {visibles.map((e, i) => (
        <span key={i}>
          {e.mensaje}
          {e.ruta !== 'archivo' && <span class="datos-errores-ruta"> ({e.ruta})</span>}
        </span>
      ))}
      {resto > 0 && <span>{es.datos.importar.masErrores(resto)}</span>}
    </div>
  );
}
