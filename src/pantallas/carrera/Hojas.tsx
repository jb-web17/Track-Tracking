// Las hojas de Carrera (boceto/Carrera.dc.html): «Nuevo bloque», «+ Serie», el
// menú de una serie, los objetivos de un bloque y la pregunta antes de
// eliminarlo.
import { useEffect, useRef, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import {
  ATAJOS_RECUPERACION_S,
  BLOQUE_DE_PARTIDA,
  grupoDe,
  INTENSIDADES,
  LIMITE_SERIES,
  moverNumeroDeSeries,
  objetivosDeBloque,
  puedeSerTestCarrera,
  type BloqueNuevo,
  type Objetivos,
  type ObjetivoUsado,
  type Tramo,
} from '../../dominio/carrera';
import { formatearDuracion, formatearEntero, formatearMetros } from '../../dominio/formato';
import type { BloqueCarrera, SerieCarrera, Vallas } from '../../dominio/tipos';
import { Contador, Hoja, Opciones } from '../comunes';
import { leerDistancia } from '../marcas/formulario';
import { ElegirRpe, FinalMenuSerie } from '../seccion';
import { centesimasDe, cifrasDeTiempo } from '../tiempo';
import { Atajos, CampoCalzado, CampoRecuperacion, CamposObjetivo, CamposVallas, DistanciasUsadas, type FilaObjetivo } from './campos';
import { leerObjetivos, textoIntensidad, textoTramo, type ObjetivosEscritos } from './logica';

const t = es.carrera;

/** «Último»: el objetivo de la última vez para ese grupo y esa intensidad. */
type BuscarUltimo = (grupo: string, intensidad_pct: number) => ObjetivoUsado | null;

// ---------- Distancia y número de series ----------

interface PropsTramo {
  distancia: string;
  series: number;
  alEscribir: (distancia: string) => void;
  alMover: (pasos: number) => void;
}

function CamposTramo({ distancia, series, alEscribir, alMover }: PropsTramo) {
  return (
    <div class="campos-fila">
      <label class="campo">
        <span class="campo-nombre">{es.marcas.distancia}</span>
        <input
          class="entrada"
          inputMode="numeric"
          autocomplete="off"
          placeholder={t.distanciaEjemplo}
          value={distancia}
          onInput={(e) => alEscribir((e.target as HTMLInputElement).value)}
        />
      </label>
      <div class="campo campo-series">
        <span class="campo-nombre">{t.numSeries}</span>
        <Contador nombre={t.numSeries} valor={formatearEntero(series)} alMover={alMover} />
      </div>
    </div>
  );
}

// ---------- «Nuevo bloque» ----------

interface PropsBloque {
  hoy: string;
  usadas: readonly number[];
  clavos: boolean;
  vallasDePartida: Vallas;
  ultimo: BuscarUltimo;
  alCrear: (bloque: BloqueNuevo) => void;
  alCerrar: () => void;
}

export function HojaBloque({ hoy, usadas, clavos: clavosDePartida, vallasDePartida, ultimo, alCrear, alCerrar }: PropsBloque) {
  const [tramos, setTramos] = useState<readonly Tramo[]>([]);
  const [distancia, setDistancia] = useState('');
  const [series, setSeries] = useState<number>(LIMITE_SERIES.min);
  const [clavos, setClavos] = useState(clavosDePartida);
  const [vallas, setVallas] = useState<Vallas | null>(null);
  const [escritos, setEscritos] = useState<ObjetivosEscritos>({});
  const [bloque, setBloque] = useState<Omit<BloqueNuevo, 'tramos' | 'objetivos'>>(BLOQUE_DE_PARTIDA);

  const metros = leerDistancia(distancia);
  const tramo = (distancia_m: number): Tramo => ({ series, distancia_m, clavos, vallas });
  const anadir = (distancia_m: number) => {
    setTramos((lista) => [...lista, tramo(distancia_m)]);
    setDistancia('');
    setSeries(LIMITE_SERIES.min);
  };
  // Lo que está escrito y aún no se ha añadido también entra al crear el bloque.
  const todos = metros === null ? tramos : [...tramos, tramo(metros)];
  const total = todos.reduce((n, x) => n + x.series, 0);
  const objetivos = leerObjetivos(escritos);
  const filas = [...new Map(todos.map((x) => [grupoDe(x), x]))].map(
    ([grupo, { distancia_m, vallas: v }]): FilaObjetivo => ({ grupo, distancia_m, vallas: v, cifras: escritos[grupo] ?? '', ultimo: ultimo(grupo, bloque.intensidad_pct) }),
  );

  return (
    <Hoja titulo={t.hojaBloque.titulo} alCerrar={alCerrar}>
      <div class="plan-serie">
        <span class="plan-nota">{t.hojaBloque.enOrden}</span>
        {tramos.length === 0 ? (
          <span class="plan-nota">{t.hojaBloque.vacio}</span>
        ) : (
          <div class="tramos">
            {tramos.map((x, i) => (
              <span key={i} class="tramo">
                {textoTramo(x)}
                <button aria-label={t.hojaBloque.quitarAria(textoTramo(x))} onClick={() => setTramos((lista) => lista.filter((_, j) => j !== i))}>
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <CamposTramo distancia={distancia} series={series} alEscribir={setDistancia} alMover={(n) => setSeries((x) => moverNumeroDeSeries(x, n))} />
      <DistanciasUsadas distancias={usadas} alElegir={anadir} />
      <CampoCalzado clavos={clavos} alCambiar={setClavos} />
      <CamposVallas vallas={vallas} partida={vallasDePartida} alCambiar={setVallas} />
      <button class="boton boton-borde" disabled={metros === null} onClick={() => metros !== null && anadir(metros)}>
        {metros === null ? t.escribeDistancia : t.anadir(t.porMetros(series, formatearMetros(metros)))}
      </button>

      {filas.length > 0 && (
        <div class="campo">
          <span class="campo-nombre">
            {t.objetivo} <span class="campo-opcional">{es.sesion.opcional}</span>
          </span>
          <CamposObjetivo filas={filas} hoy={hoy} alEscribir={(grupo, cifras) => setEscritos((e) => ({ ...e, [grupo]: cifras }))} />
        </div>
      )}

      <CampoRecuperacion
        nombre={t.hojaBloque.entreSeries}
        segundos={bloque.recuperacion_s}
        atajos={ATAJOS_RECUPERACION_S.series}
        alCambiar={(recuperacion_s) => setBloque((b) => ({ ...b, recuperacion_s }))}
      />
      <CampoRecuperacion
        nombre={t.hojaBloque.trasBloque}
        segundos={bloque.recuperacion_bloque_s}
        atajos={ATAJOS_RECUPERACION_S.bloque}
        alCambiar={(recuperacion_bloque_s) => setBloque((b) => ({ ...b, recuperacion_bloque_s }))}
      />
      <div class="campo">
        <span class="campo-nombre">{t.hojaBloque.intensidad}</span>
        <Atajos valores={INTENSIDADES} texto={textoIntensidad} valor={bloque.intensidad_pct} alElegir={(intensidad_pct) => setBloque((b) => ({ ...b, intensidad_pct }))} />
        <span class="campo-ayuda">{t.hojaBloque.intensidadNota}</span>
      </div>

      <button class="boton boton-acento" disabled={total === 0 || objetivos === null} onClick={() => objetivos && alCrear({ ...bloque, tramos: todos, objetivos })}>
        {total === 0 ? t.hojaBloque.sinSeries : t.hojaBloque.crear(total)}
      </button>
    </Hoja>
  );
}

// ---------- «+ Serie» e «Insertar serie debajo» ----------

interface PropsAnadir {
  titulo: string;
  /** La serie anterior: de ella salen la distancia y las vallas. */
  anterior: SerieCarrera;
  usadas: readonly number[];
  vallasDePartida: Vallas;
  alAnadir: (series: number, que: { distancia_m: number; vallas: Vallas | null }) => void;
  alCerrar: () => void;
}

export function HojaAnadirSerie({ titulo, anterior, usadas, vallasDePartida, alAnadir, alCerrar }: PropsAnadir) {
  const [distancia, setDistancia] = useState(anterior.distancia_m === null ? '' : String(anterior.distancia_m));
  const [series, setSeries] = useState<number>(LIMITE_SERIES.min);
  const [vallas, setVallas] = useState(anterior.vallas);
  const metros = leerDistancia(distancia);
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <CamposTramo distancia={distancia} series={series} alEscribir={setDistancia} alMover={(n) => setSeries((x) => moverNumeroDeSeries(x, n))} />
      <DistanciasUsadas distancias={usadas} alElegir={(d) => setDistancia(String(d))} />
      <CamposVallas vallas={vallas} partida={vallasDePartida} alCambiar={setVallas} />
      <span class="plan-nota">{t.hojaAnadir.hereda}</span>
      <button class="boton boton-acento" disabled={metros === null} onClick={() => metros !== null && alAnadir(series, { distancia_m: metros, vallas })}>
        {metros === null ? t.escribeDistancia : t.anadir(t.porMetros(series, formatearMetros(metros)))}
      </button>
    </Hoja>
  );
}

// ---------- Menú de la serie ----------

interface PropsSerie {
  titulo: string;
  serie: SerieCarrera;
  hoy: string;
  /** Es la última del bloque: detrás va la recuperación del bloque, no la suya. */
  ultimaDelBloque: boolean;
  diaTest: boolean;
  /** Las pendientes que vienen detrás. */
  siguientes: readonly SerieCarrera[];
  vallasDePartida: Vallas;
  ultimo: ObjetivoUsado | null;
  alCambiarDistancia: (distancia_m: number) => void;
  alCambiarObjetivo: (objetivo_cs: number | null) => void;
  alMoverRecuperacion: (pasos: number) => void;
  alCambiarCalzado: (clavos: boolean) => void;
  alCambiarVallas: (vallas: Vallas | null) => void;
  alAplicar: (que: 'calzado' | 'vallas') => void;
  alElegirRpe: (rpe: number) => void;
  alAlternarTest: () => void;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  alEliminar: () => void;
  alCerrar: () => void;
}

export function HojaSerieCarrera(p: PropsSerie) {
  const { serie } = p;
  const grupo = grupoDe(serie);
  const hecha = serie.estado === 'hecha';
  /** Lo que se está escribiendo como objetivo. Solo hace falta si aún no es un tiempo. */
  const [escrito, setEscrito] = useState<{ grupo: string; cifras: string } | null>(null);
  const cifras = escrito?.grupo === grupo ? escrito.cifras : serie.objetivo_cs === null ? '' : cifrasDeTiempo(serie.objetivo_cs);

  const otroCalzado = p.siguientes.filter((s) => s.clavos !== serie.clavos).length;
  const otrasVallas = p.siguientes.filter((s) => grupoDe({ distancia_m: 0, vallas: s.vallas }) !== grupoDe({ distancia_m: 0, vallas: serie.vallas })).length;

  let test: string = es.gimnasio.hojaSerie.marcarTest;
  if (!hecha || serie.tiempo_cs === null) test = t.hojaSerie.testPendiente;
  else if (serie.es_test) test = es.gimnasio.hojaSerie.esTest;
  else if (serie.vallas) test = t.hojaSerie.testConVallas;

  return (
    <Hoja titulo={p.titulo} alCerrar={p.alCerrar}>
      <CampoDistancia distancia={serie.distancia_m} alCambiar={p.alCambiarDistancia} />

      <div class="campo">
        <span class="campo-nombre">{t.objetivo}</span>
        <CamposObjetivo
          key={grupo}
          filas={[{ grupo, distancia_m: serie.distancia_m, vallas: serie.vallas, cifras, ultimo: p.ultimo }]}
          hoy={p.hoy}
          alEscribir={(_, nuevas) => {
            setEscrito({ grupo, cifras: nuevas });
            p.alCambiarObjetivo(centesimasDe(nuevas));
          }}
        />
      </div>

      {!p.ultimaDelBloque && (
        <div class="plan-fila">
          <span>{t.hojaSerie.recuperacion}</span>
          <Contador nombre={t.hojaSerie.recuperacion} valor={formatearDuracion(serie.recuperacion_s)} alMover={p.alMoverRecuperacion} />
        </div>
      )}

      <div class="plan-serie">
        <CampoCalzado clavos={serie.clavos} alCambiar={p.alCambiarCalzado} />
        {otroCalzado > 0 && (
          <button class="plan-siguientes" onClick={() => p.alAplicar('calzado')}>
            {t.hojaSerie.aplicar(serie.clavos ? es.marcas.calzados.clavos : es.marcas.calzados.zapatillas, otroCalzado)}
          </button>
        )}
      </div>

      <div class="plan-serie">
        <CamposVallas vallas={serie.vallas} partida={p.vallasDePartida} alCambiar={p.alCambiarVallas} />
        {otrasVallas > 0 && (
          <button class="plan-siguientes" onClick={() => p.alAplicar('vallas')}>
            {t.hojaSerie.aplicar(serie.vallas ? es.marcas.vallasOpciones.si : es.marcas.vallasOpciones.no, otrasVallas)}
          </button>
        )}
      </div>

      <ElegirRpe rpe={serie.rpe} hecha={hecha} alElegir={p.alElegirRpe} />

      {(p.diaTest || serie.es_test) && (
        <button class="boton-test" aria-pressed={hecha && serie.es_test} disabled={!serie.es_test && !puedeSerTestCarrera(serie)} onClick={p.alAlternarTest}>
          {test}
        </button>
      )}

      <FinalMenuSerie estado={serie.estado} alInsertar={p.alInsertar} alDejar={p.alDejar} alEliminar={p.alEliminar} alCerrar={p.alCerrar} />
    </Hoja>
  );
}

/**
 * La distancia se cambia al salir del campo, no con cada cifra: al escribir 150
 * pasaría por 1 y por 15, y cada cambio quita el objetivo.
 */
function CampoDistancia({ distancia, alCambiar }: { distancia: number | null; alCambiar: (distancia_m: number) => void }) {
  const [texto, setTexto] = useState(distancia === null ? '' : String(distancia));
  const aplicar = () => {
    const metros = leerDistancia(texto);
    if (metros !== null && metros !== distancia) alCambiar(metros);
  };
  // Si la hoja se cierra con «atrás» sin salir del campo, también.
  const alCerrar = useRef(aplicar);
  alCerrar.current = aplicar;
  useEffect(() => () => alCerrar.current(), []);
  return (
    <label class="campo">
      <span class="campo-nombre">{es.marcas.distancia}</span>
      <input class="entrada" inputMode="numeric" autocomplete="off" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} onBlur={aplicar} />
      <span class="campo-ayuda">{t.hojaSerie.distanciaNota}</span>
    </label>
  );
}

// ---------- Objetivo del bloque ----------

interface PropsObjetivo {
  numero: number;
  bloque: BloqueCarrera;
  hoy: string;
  ultimo: BuscarUltimo;
  alGuardar: (objetivos: Objetivos, tambienHechas: boolean) => void;
  alCerrar: () => void;
}

export function HojaObjetivo({ numero, bloque, hoy, ultimo, alGuardar, alCerrar }: PropsObjetivo) {
  const [escritos, setEscritos] = useState<ObjetivosEscritos>({});
  const [hechas, setHechas] = useState<'no' | 'si'>('no');
  const grupos = objetivosDeBloque(bloque);
  const objetivos = leerObjetivos(escritos);
  // Solo hay algo que elegir donde quedan series por hacer y ya hay alguna hecha.
  const yaHechas = grupos.reduce((n, g) => (g.porHacer > 0 ? n + g.hechas : n), 0);
  const filas = grupos.map((g): FilaObjetivo => {
    const { grupo, distancia_m, vallas, objetivo_cs } = g;
    const guardado = objetivo_cs === null ? '' : objetivo_cs === 'varios' ? 'varios' : cifrasDeTiempo(objetivo_cs);
    return { grupo, distancia_m, vallas, cifras: escritos[grupo] ?? guardado, ultimo: ultimo(grupo, bloque.intensidad_pct) };
  });
  return (
    <Hoja titulo={t.hojaObjetivo.titulo(numero)} sub={t.hojaObjetivo.sub} alCerrar={alCerrar}>
      <CamposObjetivo filas={filas} hoy={hoy} alEscribir={(grupo, cifras) => setEscritos((e) => ({ ...e, [grupo]: cifras }))} />
      {yaHechas > 0 && <Opciones valores={['no', 'si']} textos={{ no: t.hojaObjetivo.soloPendientes, si: t.hojaObjetivo.tambienHechas(yaHechas) }} valor={hechas} alElegir={setHechas} />}
      <button class="boton boton-acento" disabled={objetivos === null} onClick={() => objetivos && alGuardar(objetivos, hechas === 'si')}>
        {t.hojaObjetivo.guardar}
      </button>
    </Hoja>
  );
}

// ---------- Eliminar un bloque con series hechas ----------

export function HojaEliminarBloque({ numero, hechas, alEliminar, alCerrar }: { numero: number; hechas: number; alEliminar: () => void; alCerrar: () => void }) {
  return (
    <Hoja titulo={t.hojaEliminar.titulo(numero)} sub={es.gimnasio.hojaQuitar.sub(hechas)} alCerrar={alCerrar} sinCruz>
      <button class="boton boton-peligro" onClick={alEliminar}>
        {t.hojaEliminar.boton}
      </button>
      <button class="boton boton-borde" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}
