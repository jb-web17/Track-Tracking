// Las hojas de Lanzamientos (boceto/Lanzamientos.dc.html): «Añadir intentos», el
// menú de un intento y el objetivo, con sus campos: el peso y el gesto.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { puedeSerTestDistancia } from '../../dominio/distancias';
import { formatearMarca, formatearPesoArtefacto } from '../../dominio/formato';
import type { ObjetivoAnterior } from '../../dominio/intentos';
import type { ComoSeLanza } from '../../dominio/lanzamientos';
import { GESTOS, type EjercicioLanz, type Gesto, type SerieLanz } from '../../dominio/tipos';
import { Opciones } from '../comunes';
import { OtroPeso, QuitarPesos } from '../ejercicios/pesos';
import { HojaObjetivoMarca } from '../HojaObjetivoMarca';
import { AplicarDetras, HojaAnadirIntentos, MenuIntento } from '../intentos';
import { textoComoLanz, textoPeso } from './logica';

const t = es.lanzamientos;

// ---------- El peso y el gesto ----------

/** Los pesos que ofrece el ejercicio, y cómo cambiar esa lista (4.2). */
export interface ListaDePesos {
  pesos: readonly number[];
  alOfrecer: (peso_g: number) => void;
  alDejarDeOfrecer: (peso_g: number) => void;
}

/** Un botón por peso. El elegido se ve aunque ya no esté en la lista. */
function ElegirPeso({ pesos, peso_g, alElegir }: { pesos: readonly number[]; peso_g: number | null; alElegir: (peso_g: number) => void }) {
  const visibles = peso_g === null ? pesos : [...new Set([...pesos, peso_g])].sort((a, b) => a - b);
  return (
    <div class="pesos-fila">
      {visibles.map((p) => (
        <button key={p} type="button" class="peso" aria-pressed={p === peso_g} onClick={() => alElegir(p)}>
          {formatearPesoArtefacto(p)}
        </button>
      ))}
    </div>
  );
}

function CampoPeso({ lista, peso_g, alElegir }: { lista: ListaDePesos; peso_g: number | null; alElegir: (peso_g: number) => void }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div class="campo">
      <span class="campo-nombre">{t.peso}</span>
      <ElegirPeso pesos={lista.pesos} peso_g={peso_g} alElegir={alElegir} />
      <button type="button" class="enlace-acento" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
        {abierta ? t.listaHecha : t.cambiarLista}
      </button>
      {abierta && (
        <>
          <span class="campo-ayuda">{t.listaNota}</span>
          <OtroPeso
            alGuardar={(p) => {
              lista.alOfrecer(p);
              alElegir(p);
            }}
          />
          <QuitarPesos pesos={lista.pesos} alQuitar={lista.alDejarDeOfrecer} />
        </>
      )}
    </div>
  );
}

function CampoGesto({ gesto, alElegir }: { gesto: Gesto; alElegir: (gesto: Gesto) => void }) {
  return (
    <div class="campo">
      <span class="campo-nombre">{t.gesto}</span>
      <Opciones valores={GESTOS} textos={es.gestos} valor={gesto} alElegir={alElegir} />
    </div>
  );
}

// ---------- «+ Intentos» ----------

interface PropsAnadir {
  titulo: string;
  lista: ListaDePesos;
  partida: ComoSeLanza & { intentos: number };
  alAnadir: (intentos: number, como: ComoSeLanza) => void;
  alCerrar: () => void;
}

export function HojaLanzamientos({ titulo, lista, partida, alAnadir, alCerrar }: PropsAnadir) {
  const [como, setComo] = useState<ComoSeLanza>({ peso_g: partida.peso_g, gesto: partida.gesto });
  /** Si se quita de la lista justo el peso elegido, se vuelve al propuesto: aquí aún no hay nada apuntado con él. */
  const alDejarDeOfrecer = (peso_g: number) => {
    lista.alDejarDeOfrecer(peso_g);
    const quedan = lista.pesos.filter((p) => p !== peso_g);
    const propuesto = quedan.find((p) => p === partida.peso_g) ?? quedan[0];
    if (peso_g === como.peso_g && propuesto !== undefined) setComo((c) => ({ ...c, peso_g: propuesto }));
  };
  return (
    <HojaAnadirIntentos titulo={titulo} intentos={partida.intentos} alAnadir={(intentos) => alAnadir(intentos, como)} alCerrar={alCerrar}>
      <CampoPeso lista={{ ...lista, alDejarDeOfrecer }} peso_g={como.peso_g} alElegir={(peso_g) => setComo((c) => ({ ...c, peso_g }))} />
      <CampoGesto gesto={como.gesto} alElegir={(gesto) => setComo((c) => ({ ...c, gesto }))} />
      <span class="plan-nota">{t.gestoNota}</span>
    </HojaAnadirIntentos>
  );
}

// ---------- Menú del intento ----------

interface PropsIntento {
  titulo: string;
  lista: ListaDePesos;
  serie: SerieLanz;
  diaTest: boolean;
  /** La mejor marca anterior con su peso y su gesto. */
  marca_cm: number | null;
  /** Los pendientes que vienen detrás en el ejercicio. */
  detras: readonly SerieLanz[];
  alCambiar: (cambio: Partial<ComoSeLanza>) => void;
  alAplicar: (que: keyof ComoSeLanza) => void;
  alComentar: (texto: string) => void;
  alAlternarTest: () => void;
  alMarcarNulo: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  alEliminar: () => void;
  alCerrar: () => void;
}

export function HojaLanzamiento({ lista, marca_cm, detras, alCambiar, alAplicar, ...p }: PropsIntento) {
  const { serie } = p;
  const como = textoComoLanz(serie);
  const aplicar = (que: keyof ComoSeLanza, texto: string) => <AplicarDetras serie={serie} detras={detras} que={que} texto={texto} alAplicar={() => alAplicar(que)} />;
  return (
    <MenuIntento {...p} comentarioEjemplo={t.comentarioEjemplo} puedeSerTest={puedeSerTestDistancia(serie)}>
      <div class="plan-serie">
        <CampoPeso lista={lista} peso_g={serie.peso_g} alElegir={(peso_g) => alCambiar({ peso_g })} />
        {aplicar('peso_g', textoPeso(serie.peso_g))}
      </div>
      <div class="plan-serie">
        <CampoGesto gesto={serie.gesto} alElegir={(gesto) => alCambiar({ gesto })} />
        {aplicar('gesto', es.gestos[serie.gesto])}
      </div>
      <span class="plan-nota">{marca_cm === null ? es.saltos.hojaIntento.sinMarca(como) : es.saltos.hojaIntento.marca(como, formatearMarca(marca_cm))}</span>
    </MenuIntento>
  );
}

// ---------- Objetivo ----------

interface PropsObjetivo {
  ejercicio: EjercicioLanz;
  pesos: readonly number[];
  /** El peso que se propone si aún no hay objetivo: el de ahora. */
  peso_g: number | null;
  ultimoDe: (peso_g: number | null) => ObjetivoAnterior | null;
  marcaDe: (peso_g: number | null) => number | null;
  hoy: string;
  alGuardar: (objetivo_cm: number | null, peso_g: number | null) => void;
  alCerrar: () => void;
}

/** El objetivo es de un peso (5.5): primero se elige cuál. */
export function HojaObjetivoLanz({ ejercicio, pesos, peso_g, ultimoDe, marcaDe, hoy, alGuardar, alCerrar }: PropsObjetivo) {
  const [peso, setPeso] = useState(ejercicio.objetivo_peso_g ?? peso_g);
  return (
    <HojaObjetivoMarca
      nombre={ejercicio.nombre}
      sub={t.objetivoSub}
      contexto={es.saltos.columnas.distancia}
      ayuda={t.ayuda}
      objetivo_cm={ejercicio.objetivo_cm}
      ultimo={ultimoDe(peso)}
      marca_cm={marcaDe(peso)}
      hoy={hoy}
      alGuardar={(cm) => alGuardar(cm, peso)}
      alCerrar={alCerrar}
    >
      <div class="campo">
        <span class="campo-nombre">{t.objetivoPeso}</span>
        <ElegirPeso pesos={pesos} peso_g={peso} alElegir={setPeso} />
      </div>
    </HojaObjetivoMarca>
  );
}
