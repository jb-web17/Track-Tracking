// «Guardar tus tests en Marcas»: al terminar, qué marca se guarda de cada test
// que aún no la tiene (4.6). En gimnasio, una por ejercicio.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { formatearKg } from '../../dominio/formato';
import { eleccionesDePartida, testCon, type EleccionesTest, type EleccionTest, type TestSinMarca } from '../../dominio/marcasDeTest';
import type { Ejercicio } from '../../dominio/tipos';
import { Hoja } from '../comunes';
import { opcionesRM, textoValor, tituloDeClave, type OpcionRM } from '../marcas/logica';

const t = es.sesion.hojaTests;

/** La serie de la que sale el estimado. */
const elegidaDe = (x: Extract<TestSinMarca, { seccion: 'gym' }>) => x.series.find((s) => s.id === x.partida.serie_id)!;

/** «Sentadilla a 90° · 5 × 95 kg», «60 m · con clavos» o «Salto de longitud · 12 apoyos · con clavos». */
function nombreDe(x: TestSinMarca, ejercicios: readonly Ejercicio[]): string {
  if (x.seccion !== 'gym') return tituloDeClave(x.seccion, x.clave, ejercicios);
  const { reps, kg } = elegidaDe(x);
  return t.test(x.nombre, es.gimnasio.porKg(reps, formatearKg(kg)));
}

const opcionesDe = (x: TestSinMarca): OpcionRM[] =>
  x.seccion === 'gym' ? opcionesRM(testCon(x.series, elegidaDe(x), x.soloReal)) : [{ metodo: 'real', nombre: t.guardar, valor: textoValor(x.seccion, x.valor) }];

interface Props {
  tests: readonly TestSinMarca[];
  ejercicios: readonly Ejercicio[];
  /** «Guardar entreno» o «Guardar cambios». */
  boton: string;
  ocupado: boolean;
  alGuardar: (elecciones: EleccionesTest) => void;
  alCerrar: () => void;
}

export function HojaTests({ tests, ejercicios, boton, ocupado, alGuardar, alCerrar }: Props) {
  const [elecciones, setElecciones] = useState(() => eleccionesDePartida(tests));
  return (
    <Hoja titulo={t.titulo} sub={tests.some((x) => opcionesDe(x).length > 1) ? t.sub : t.subSinEstimar} alCerrar={alCerrar}>
      {tests.map((test) => {
        const elegir = (e: EleccionTest | null) => setElecciones((x) => ({ ...x, [test.id]: e }));
        const serie_id = test.seccion === 'gym' ? test.partida.serie_id : test.id;
        return (
          <div key={test.id} class="test">
            <span class="test-nombre">{nombreDe(test, ejercicios)}</span>
            <div class="opciones">
              {opcionesDe(test).map(({ metodo, nombre, valor }) => (
                <button key={metodo} aria-pressed={elecciones[test.id]?.metodo === metodo} onClick={() => elegir({ metodo, serie_id })}>
                  <span>{nombre}</span>
                  <strong>{valor}</strong>
                </button>
              ))}
              <button aria-pressed={!elecciones[test.id]} onClick={() => elegir(null)}>
                {t.no}
              </button>
            </div>
          </div>
        );
      })}
      <button class="boton boton-acento" disabled={ocupado} onClick={() => alGuardar(elecciones)}>
        {boton}
      </button>
    </Hoja>
  );
}
