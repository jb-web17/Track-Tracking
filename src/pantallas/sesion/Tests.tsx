// «Tus tests de hoy» (boceto/v2/Terminar.dc.html): al terminar, qué marca se
// guarda de cada test que aún no la tiene (4.6). Sale ya decidido: lo normal es
// guardar sin tocar nada.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import type { EleccionesTest, EleccionTest, TestSinMarca } from '../../dominio/marcasDeTest';
import type { Datos, Sesion } from '../../dominio/tipos';
import { tarjetaDeTest, type OpcionDeTest } from './tarjetaTest';

const t = es.sesion.tests;

interface Props {
  sesion: Sesion;
  datos: Datos;
  deHoy: boolean;
  tests: readonly TestSinMarca[];
  /** Una por test: lo que sale de partida o lo que se ha cambiado. */
  elecciones: EleccionesTest;
  alElegir: (id: string, eleccion: EleccionTest | null) => void;
  /** «Guardar entreno» o «Guardar cambios». */
  boton: string;
  ocupado: boolean;
  error: string | null;
  alGuardar: () => void;
  alVolver: () => void;
}

export function Tests({ sesion, datos, deHoy, tests, elecciones, alElegir, boton, ocupado, error, alGuardar, alVolver }: Props) {
  /** El que tiene «Cambiar» desplegado. */
  const [abierto, setAbierto] = useState<string | null>(null);
  return (
    <div class="pantalla">
      <div class="sesion-cabecera" style={{ paddingBottom: '10px' }}>
        <button class="boton-volver" aria-label={t.volver} onClick={alVolver}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{deHoy ? t.tituloHoy : t.titulo}</div>
          <div class="sesion-sub">{t.sub}</div>
        </div>
      </div>

      <div class="desplazable tests-lista">
        {tests.map((x) => (
          <Tarjeta
            key={x.id}
            test={x}
            sesion={sesion}
            datos={datos}
            elegido={elecciones[x.id] ?? null}
            abierta={abierto === x.id}
            alAlternar={() => setAbierto(abierto === x.id ? null : x.id)}
            alElegir={(e) => {
              if (e === null) setAbierto(null);
              alElegir(x.id, e);
            }}
          />
        ))}
      </div>

      <div class="pie pie-columna">
        {error && (
          <span class="error-texto" role="alert">
            {error}
          </span>
        )}
        <button class="boton boton-acento" style={{ fontSize: '15px' }} disabled={ocupado} onClick={alGuardar}>
          {ocupado ? es.sesion.guardandoEntreno : boton}
        </button>
      </div>
    </div>
  );
}

interface PropsTarjeta {
  test: TestSinMarca;
  sesion: Sesion;
  datos: Datos;
  /** `null`: no se guarda. */
  elegido: EleccionTest | null;
  abierta: boolean;
  alAlternar: () => void;
  alElegir: (e: EleccionTest | null) => void;
}

function Tarjeta({ test, sesion, datos, elegido, abierta, alAlternar, alElegir }: PropsTarjeta) {
  const partida: EleccionTest = test.seccion === 'gym' ? test.partida : { metodo: 'real', serie_id: test.id };
  const { nombre, valor, detalle, pie, metodos, series } = tarjetaDeTest(test, elegido ?? partida, sesion.fecha, datos);
  const conCambios = metodos.length > 0 || series.length > 0;
  const guarda = elegido !== null;

  return (
    <section class="test" aria-label={nombre}>
      <div class="test-cabecera">
        <span class="test-textos">
          <span class="test-nombre">{nombre}</span>
          {(detalle !== '' || !guarda) && <span class="test-detalle">{guarda ? detalle : t.noSeGuarda}</span>}
        </span>
        {guarda && <strong class="test-valor">{valor}</strong>}
      </div>

      {abierta && guarda && (
        <div class="test-cambios">
          {metodos.length > 0 && (
            <>
              <span class="test-rotulo">{t.porcentajes}</span>
              <div class="test-metodos">
                {metodos.map((o) => (
                  <Opcion key={o.clave} opcion={o} alElegir={alElegir} />
                ))}
              </div>
            </>
          )}
          {series.length > 0 && (
            <>
              <span class="test-rotulo">{t.serie}</span>
              <div class="test-series">
                {series.map((o) => (
                  <Opcion key={o.clave} opcion={o} alElegir={alElegir} />
                ))}
              </div>
            </>
          )}
          <button class="test-no" onClick={() => alElegir(null)}>
            {t.noGuardar}
          </button>
        </div>
      )}

      <div class="test-pie">
        <span>
          {guarda && pie && (
            <>
              {pie.texto} <strong>{pie.valor}</strong>
            </>
          )}
        </span>
        {/* Sin nada que cambiar, solo queda decidir si se guarda. */}
        {!guarda || !conCambios ? (
          <span class="test-guardar">
            <button aria-pressed={guarda} onClick={() => alElegir(partida)}>
              {t.guardar}
            </button>
            <button aria-pressed={!guarda} onClick={() => alElegir(null)}>
              {t.no}
            </button>
          </span>
        ) : (
          <button class="test-cambiar" aria-expanded={abierta} aria-label={t.cambiarAria(abierta ? t.listo : t.cambiar, nombre)} onClick={alAlternar}>
            {abierta ? t.listo : t.cambiar}
          </button>
        )}
      </div>
    </section>
  );
}

function Opcion({ opcion, alElegir }: { opcion: OpcionDeTest; alElegir: (e: EleccionTest) => void }) {
  return (
    <button aria-pressed={opcion.puesta} onClick={() => alElegir(opcion.eleccion)}>
      <strong>{opcion.titulo}</strong>
      <span>{opcion.nota}</span>
    </button>
  );
}
