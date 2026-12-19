// Los campos que comparten las hojas de Carrera: objetivos, vallas, calzado,
// distancias ya usadas y recuperación.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { ATAJOS_VALLAS, moverRecuperacion, moverVallas, type ObjetivoUsado } from '../../dominio/carrera';
import { formatearAlturaValla, formatearDuracion, formatearEntero, formatearMarca, formatearMetros } from '../../dominio/formato';
import type { SerieCarrera, Vallas } from '../../dominio/tipos';
import { Contador, Opciones } from '../comunes';
import { cifrasDeTiempo, pulsarTiempo, textoTiempo } from '../tiempo';
import { nombreDe, textoUltimo } from './logica';
import { TecladoTiempo } from './TecladoTiempo';

const t = es.carrera;

// ---------- Objetivos ----------

export interface FilaObjetivo extends Pick<SerieCarrera, 'distancia_m' | 'vallas'> {
  grupo: string;
  /** Las cifras que se ven. `'varios'`: no todas las series tienen el mismo. */
  cifras: string;
  ultimo: ObjetivoUsado | null;
}

interface PropsObjetivos {
  filas: readonly FilaObjetivo[];
  hoy: string;
  alEscribir: (grupo: string, cifras: string) => void;
}

/** Una línea por distancia: el objetivo, que se escribe con el teclado de tiempos, y «Último», que trae el que pusiste la última vez. */
export function CamposObjetivo({ filas, hoy, alEscribir }: PropsObjetivos) {
  const [foco, setFoco] = useState<{ grupo: string; estreno: boolean } | null>(null);
  return (
    <div class="objetivos">
      {filas.map(({ grupo, cifras, ultimo, ...que }) => {
        const nombre = nombreDe(que);
        const varios = cifras === 'varios';
        const enFoco = foco?.grupo === grupo;
        const escritas = varios ? '' : cifras;
        return (
          <div key={grupo} class="objetivo-grupo">
            <div class="objetivo-fila">
              <span class="objetivo-nombre">{nombre}</span>
              <button
                class={`casilla${enFoco ? ' foco' : ''}${cifras === '' ? '' : ' escrita'}`}
                aria-label={t.objetivoAria(nombre)}
                onClick={() => setFoco(enFoco ? null : { grupo, estreno: true })}
              >
                {varios ? t.varios : textoTiempo(cifras) || t.nada}
              </button>
              {cifras !== '' ? (
                <button class="boton-texto" aria-label={t.quitarObjetivoAria(nombre)} onClick={() => alEscribir(grupo, '')}>
                  {t.quitar}
                </button>
              ) : (
                ultimo && (
                  <button
                    class="objetivo-ultimo"
                    onClick={() => {
                      alEscribir(grupo, cifrasDeTiempo(ultimo.objetivo_cs));
                      setFoco(null);
                    }}
                  >
                    {textoUltimo(ultimo, hoy)}
                  </button>
                )
              )}
            </div>
            {enFoco && (
              <TecladoTiempo
                cifras={escritas}
                contexto={t.teclado.objetivo(nombre)}
                nota={t.teclado.ayuda}
                admiteVacio
                alPulsar={(tecla) => {
                  const casilla = pulsarTiempo({ cifras: escritas, estreno: foco.estreno }, tecla);
                  setFoco({ grupo, estreno: casilla.estreno });
                  alEscribir(grupo, casilla.cifras);
                }}
                alAceptar={() => setFoco(null)}
                alCerrar={() => setFoco(null)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Vallas y calzado ----------

interface PropsVallas {
  vallas: Vallas | null;
  /** Las que se ponen al pulsar «Con vallas». */
  partida: Vallas;
  alCambiar: (vallas: Vallas | null) => void;
}

export function CamposVallas({ vallas, partida, alCambiar }: PropsVallas) {
  const fila = (campo: keyof Vallas, nombre: string, texto: (n: number) => string, atajos?: readonly number[]) =>
    vallas && (
      <>
        <div class="plan-fila">
          <span>{nombre}</span>
          <Contador nombre={nombre} valor={texto(vallas[campo])} alMover={(n) => alCambiar(moverVallas(vallas, campo, n))} />
        </div>
        {atajos && <Atajos valores={atajos} texto={texto} valor={vallas[campo]} alElegir={(v) => alCambiar({ ...vallas, [campo]: v })} />}
      </>
    );
  return (
    <>
      <Opciones valores={['no', 'si']} textos={es.marcas.vallasOpciones} valor={vallas ? 'si' : 'no'} alElegir={(v) => alCambiar(v === 'si' ? (vallas ?? partida) : null)} />
      {fila('n', t.vallasN, formatearEntero)}
      {fila('altura_mm', t.vallasAltura, formatearAlturaValla, ATAJOS_VALLAS.altura_mm)}
      {fila('separacion_cm', t.vallasSeparacion, formatearMarca, ATAJOS_VALLAS.separacion_cm)}
    </>
  );
}

export function CampoCalzado({ clavos, alCambiar }: { clavos: boolean; alCambiar: (clavos: boolean) => void }) {
  return <Opciones valores={['zapatillas', 'clavos']} textos={es.marcas.calzados} valor={clavos ? 'clavos' : 'zapatillas'} alElegir={(v) => alCambiar(v === 'clavos')} />;
}

// ---------- Atajos ----------

interface PropsAtajos {
  valores: readonly number[];
  texto: (n: number) => string;
  /** El elegido; sin él, son botones que hacen algo al tocarlos. */
  valor?: number;
  alElegir: (n: number) => void;
}

export function Atajos({ valores, texto, valor, alElegir }: PropsAtajos) {
  return (
    <div class="atajos">
      {valores.map((v) => (
        <button key={v} aria-pressed={valor === undefined ? undefined : v === valor} onClick={() => alElegir(v)}>
          {texto(v)}
        </button>
      ))}
    </div>
  );
}

/** «Ya usadas:» y las distancias de este entreno y de los últimos. */
export function DistanciasUsadas({ distancias, alElegir }: { distancias: readonly number[]; alElegir: (distancia: number) => void }) {
  if (distancias.length === 0) return null;
  return (
    <div class="campo">
      <span class="campo-ayuda">{t.yaUsadas}</span>
      <Atajos valores={distancias} texto={formatearMetros} alElegir={alElegir} />
    </div>
  );
}

/** Una recuperación: sus atajos y − + de 30 en 30 s. */
export function CampoRecuperacion({ nombre, segundos, atajos, alCambiar }: { nombre: string; segundos: number; atajos: readonly number[]; alCambiar: (segundos: number) => void }) {
  return (
    <div class="campo">
      <div class="plan-fila">
        <span>{nombre}</span>
        <Contador nombre={nombre} valor={formatearDuracion(segundos)} alMover={(n) => alCambiar(moverRecuperacion(segundos, n))} />
      </div>
      <Atajos valores={atajos} texto={formatearDuracion} valor={segundos} alElegir={alCambiar} />
    </div>
  );
}
