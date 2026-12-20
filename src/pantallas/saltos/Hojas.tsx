// Las hojas de Saltos horizontales (boceto/Saltos.dc.html): «Añadir intentos» y
// el menú de un intento.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { formatearEntero, formatearMarca } from '../../dominio/formato';
import { moverApoyos, moverIntentos, puedeSerTestSalto, type ComoSeSalta } from '../../dominio/horizontales';
import type { SerieHoriz, TipoEjercicio } from '../../dominio/tipos';
import { CampoCalzado } from '../carrera/campos';
import { Contador, Hoja } from '../comunes';
import { FinalMenuSerie } from '../seccion';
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

// ---------- «+ Intentos» ----------

interface PropsIntentos {
  titulo: string;
  tipo: TipoEjercicio;
  partida: ComoSeSalta & { intentos: number };
  alAnadir: (intentos: number, como: ComoSeSalta) => void;
  alCerrar: () => void;
}

export function HojaIntentos({ titulo, tipo, partida, alAnadir, alCerrar }: PropsIntentos) {
  const [intentos, setIntentos] = useState(partida.intentos);
  const [como, setComo] = useState<ComoSeSalta>({ apoyos: partida.apoyos, clavos: partida.clavos });
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <div class="plan-fila">
        <span>{t.intentos}</span>
        <Contador nombre={t.intentos} valor={formatearEntero(intentos)} alMover={(n) => setIntentos((x) => moverIntentos(x, n))} />
      </div>
      <CampoApoyos tipo={tipo} apoyos={como.apoyos} alCambiar={(apoyos) => setComo((c) => ({ ...c, apoyos }))} />
      <CampoCalzado clavos={como.clavos} alCambiar={(clavos) => setComo((c) => ({ ...c, clavos }))} />
      <button class="boton boton-acento" onClick={() => alAnadir(intentos, como)}>
        {t.anadirIntentos(intentos)}
      </button>
    </Hoja>
  );
}

// ---------- Menú del intento ----------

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

export function HojaIntento(p: PropsIntento) {
  const { serie, tipo } = p;
  const valido = serie.estado === 'hecha';
  /** «12 apoyos, también en los 3 pendientes de detrás», si alguno lo tiene distinto. */
  const aplicar = (que: keyof ComoSeSalta, texto: string) =>
    p.detras.some((s) => s[que] !== serie[que]) && (
      <button class="plan-siguientes" onClick={() => p.alAplicar(que)}>
        {t.hojaIntento.aplicar(texto, p.detras.length)}
      </button>
    );
  const textoTest = !valido ? t.hojaIntento.testPendiente : serie.es_test ? t.hojaIntento.esTest : es.gimnasio.hojaSerie.marcarTest;
  const como = textoComo(tipo, serie);
  return (
    <Hoja titulo={p.titulo} alCerrar={p.alCerrar}>
      {tipo !== 'salto_sin_carrera' && (
        <div class="plan-serie">
          <CampoApoyos tipo={tipo} apoyos={serie.apoyos} alCambiar={(apoyos) => p.alCambiar({ apoyos })} />
          {aplicar('apoyos', tipo === 'multisaltos' ? es.ejercicios.saltos(serie.apoyos) : es.sesion.detalle.apoyos(serie.apoyos))}
        </div>
      )}
      <div class="plan-serie">
        <CampoCalzado clavos={serie.clavos} alCambiar={(clavos) => p.alCambiar({ clavos })} />
        {aplicar('clavos', serie.clavos ? es.marcas.calzados.clavos : es.marcas.calzados.zapatillas)}
      </div>
      <span class="plan-nota">{p.marca_cm === null ? t.hojaIntento.sinMarca(como) : t.hojaIntento.marca(como, formatearMarca(p.marca_cm))}</span>

      <label class="campo">
        <span class="campo-nombre">
          {t.hojaIntento.comentario} <span class="campo-opcional">{es.sesion.opcional}</span>
        </span>
        <input
          class="entrada"
          autocomplete="off"
          placeholder={t.hojaIntento.comentarioEjemplo}
          value={serie.nota ?? ''}
          onInput={(e) => p.alComentar((e.target as HTMLInputElement).value)}
        />
      </label>

      {(p.diaTest || serie.es_test) && (
        <button class="boton-test" aria-pressed={valido && serie.es_test} disabled={!serie.es_test && !puedeSerTestSalto(serie)} onClick={p.alAlternarTest}>
          {textoTest}
        </button>
      )}
      <button class="boton boton-borde" disabled={serie.estado === 'nulo'} onClick={p.alMarcarNulo}>
        {t.hojaIntento.marcarNulo}
      </button>

      <FinalMenuSerie textos={t.hojaIntento} estado={serie.estado} alInsertar={p.alInsertar} alDejar={p.alDejar} alEliminar={p.alEliminar} alCerrar={p.alCerrar} />
    </Hoja>
  );
}
