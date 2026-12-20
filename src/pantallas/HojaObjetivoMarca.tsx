// El objetivo de un ejercicio de saltos o de lanzamientos: se escribe con el
// teclado de cifras, o se trae el de la última vez o la mejor marca.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { es } from '../textos/es';
import { formatearDiaMesAnio, formatearMarca } from '../dominio/formato';
import type { ObjetivoAnterior } from '../dominio/intentos';
import { Hoja } from './comunes';
import { centimetrosDe, MAX_CIFRAS_DISTANCIA, pulsarDistancia, textoDistancia } from './distancia';
import { TecladoCifras } from './TecladoCifras';
import type { Casilla } from './tiempo';

const t = es.objetivoMarca;

interface Props {
  nombre: string;
  /** Para qué intentos vale; sin decirlo, para todos los del ejercicio. */
  sub?: string;
  /** Qué se escribe: «Distancia (m)» o «Altura (m)». */
  contexto: string;
  /** Cómo se escribe: «Solo las cifras: 645 es 6,45 m». */
  ayuda: string;
  maxCifras?: number;
  objetivo_cm: number | null;
  ultimo: ObjetivoAnterior | null;
  /** La mejor marca anterior, con lo que se usa ahora. */
  marca_cm: number | null;
  hoy: string;
  /** Lo que se elige antes de escribirlo. */
  children?: ComponentChildren;
  alGuardar: (objetivo_cm: number | null) => void;
  alCerrar: () => void;
}

/** «Último: 6,40 m · 2 dic». */
export const textoUltimoObjetivo = (u: ObjetivoAnterior, hoy: string): string => es.carrera.ultimo(formatearMarca(u.objetivo_cm), formatearDiaMesAnio(u.fecha, hoy));

export function HojaObjetivoMarca({ nombre, sub = t.sub, contexto, ayuda, maxCifras = MAX_CIFRAS_DISTANCIA, objetivo_cm, ultimo, marca_cm, hoy, children, alGuardar, alCerrar }: Props) {
  const [casilla, setCasilla] = useState<Casilla>({ cifras: objetivo_cm === null ? '' : String(objetivo_cm), estreno: true });
  const traer = (cm: number) => setCasilla({ cifras: String(cm), estreno: true });
  const texto = textoDistancia(casilla.cifras);
  return (
    <Hoja titulo={t.titulo(nombre)} sub={sub} alCerrar={alCerrar}>
      {children}
      <div class="salto-objetivo">
        <span class={`casilla foco${texto ? ' escrita' : ''}`} role="status" aria-label={t.titulo(nombre)}>
          {texto || t.nada}
        </span>
        {objetivo_cm !== null && (
          <button class="boton-texto peligro" onClick={() => alGuardar(null)}>
            {t.quitar}
          </button>
        )}
      </div>
      {(ultimo || marca_cm !== null) && (
        <div class="atajos">
          {ultimo && <button onClick={() => traer(ultimo.objetivo_cm)}>{textoUltimoObjetivo(ultimo, hoy)}</button>}
          {marca_cm !== null && <button onClick={() => traer(marca_cm)}>{t.tuMarca(formatearMarca(marca_cm))}</button>}
        </div>
      )}
      <TecladoCifras
        contexto={contexto}
        nota={ayuda}
        puedeAceptar={centimetrosDe(casilla.cifras) !== null}
        alPulsar={(tecla) => setCasilla((c) => pulsarDistancia(c, tecla, maxCifras))}
        alAceptar={() => alGuardar(centimetrosDe(casilla.cifras))}
        alCerrar={alCerrar}
      />
    </Hoja>
  );
}
