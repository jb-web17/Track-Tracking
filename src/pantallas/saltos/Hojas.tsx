// Las hojas de Saltos horizontales (boceto/Saltos.dc.html): «Añadir intentos» y
// el menú de un intento, con sus campos: los apoyos y el calzado.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { puedeSerTestDistancia } from '../../dominio/distancias';
import { formatearEntero, formatearMarca } from '../../dominio/formato';
import { moverApoyos, type ComoSeSalta } from '../../dominio/horizontales';
import type { SerieHoriz, TipoEjercicio } from '../../dominio/tipos';
import { CampoCalzado } from '../carrera/campos';
import { Contador } from '../comunes';
import { AplicarDetras, HojaAnadirIntentos, MenuIntento } from '../intentos';
import { textoComo } from './logica';

const t = es.saltos;

/** Apoyos, o nº de saltos en multisaltos. Sin carrera no hay nada que elegir. */
function CampoApoyos({ tipo, apoyos, alCambiar }: { tipo: TipoEjercicio; apoyos: number; alCambiar: (apoyos: number) => void }) {
  if (tipo === 'salto_sin_carrera') return null;
  const nombre = tipo === 'multisaltos' ? es.marcas.saltos : es.marcas.apoyos;
  return (
    <div class="plan-fila">
      <span>{nombre}</span>
      <Contador nombre={nombre} valor={formatearEntero(apoyos)} alMover={(n) => alCambiar(moverApoyos(apoyos, n, tipo))} />
    </div>
  );
}

interface PropsIntentos {
  titulo: string;
  tipo: TipoEjercicio;
  partida: ComoSeSalta & { intentos: number };
  alAnadir: (intentos: number, como: ComoSeSalta) => void;
  alCerrar: () => void;
}

export function HojaIntentos({ titulo, tipo, partida, alAnadir, alCerrar }: PropsIntentos) {
  const [como, setComo] = useState<ComoSeSalta>({ apoyos: partida.apoyos, clavos: partida.clavos });
  return (
    <HojaAnadirIntentos titulo={titulo} intentos={partida.intentos} alAnadir={(intentos) => alAnadir(intentos, como)} alCerrar={alCerrar}>
      <CampoApoyos tipo={tipo} apoyos={como.apoyos} alCambiar={(apoyos) => setComo((c) => ({ ...c, apoyos }))} />
      <CampoCalzado clavos={como.clavos} alCambiar={(clavos) => setComo((c) => ({ ...c, clavos }))} />
    </HojaAnadirIntentos>
  );
}

interface PropsIntento {
  titulo: string;
  tipo: TipoEjercicio;
  serie: SerieHoriz;
  diaTest: boolean;
  /** La mejor marca anterior con sus apoyos y su calzado. */
  marca_cm: number | null;
  /** Los pendientes que vienen detrás en el ejercicio. */
  detras: readonly SerieHoriz[];
  alCambiar: (cambio: Partial<ComoSeSalta>) => void;
  alAplicar: (que: keyof ComoSeSalta) => void;
  alComentar: (texto: string) => void;
  alAlternarTest: () => void;
  alMarcarNulo: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  alEliminar: () => void;
  alCerrar: () => void;
}

export function HojaIntento({ tipo, marca_cm, detras, alCambiar, alAplicar, ...p }: PropsIntento) {
  const { serie } = p;
  const como = textoComo(tipo, serie);
  return (
    <MenuIntento {...p} comentarioEjemplo={t.hojaIntento.comentarioEjemplo} puedeSerTest={puedeSerTestDistancia(serie)}>
      {tipo !== 'salto_sin_carrera' && (
        <div class="plan-serie">
          <CampoApoyos tipo={tipo} apoyos={serie.apoyos} alCambiar={(apoyos) => alCambiar({ apoyos })} />
          <AplicarDetras
            serie={serie}
            detras={detras}
            que="apoyos"
            texto={tipo === 'multisaltos' ? es.ejercicios.saltos(serie.apoyos) : es.sesion.detalle.apoyos(serie.apoyos)}
            alAplicar={() => alAplicar('apoyos')}
          />
        </div>
      )}
      <div class="plan-serie">
        <CampoCalzado clavos={serie.clavos} alCambiar={(clavos) => alCambiar({ clavos })} />
        <AplicarDetras serie={serie} detras={detras} que="clavos" texto={es.marcas.calzados[serie.clavos ? 'clavos' : 'zapatillas']} alAplicar={() => alAplicar('clavos')} />
      </div>
      <span class="plan-nota">{marca_cm === null ? t.hojaIntento.sinMarca(como) : t.hojaIntento.marca(como, formatearMarca(marca_cm))}</span>
    </MenuIntento>
  );
}
