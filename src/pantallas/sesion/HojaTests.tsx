// «Guardar tus tests en Marcas»: al terminar, qué marca se guarda de cada test
// que aún no la tiene (4.6).
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { formatearKg } from '../../dominio/formato';
import { eleccionesDePartida, seEstima, type EleccionesTest, type MetodoTest, type TestSinMarca } from '../../dominio/marcasDeTest';
import { valorDesdeTest } from '../../dominio/referencias';
import { Hoja } from '../comunes';

const t = es.sesion.hojaTests;

interface Props {
  tests: readonly TestSinMarca[];
  /** «Guardar entreno» o «Guardar cambios». */
  boton: string;
  ocupado: boolean;
  alGuardar: (elecciones: EleccionesTest) => void;
  alCerrar: () => void;
}

export function HojaTests({ tests, boton, ocupado, alGuardar, alCerrar }: Props) {
  const [elecciones, setElecciones] = useState(() => eleccionesDePartida(tests));
  return (
    <Hoja titulo={t.titulo} sub={t.sub} alCerrar={alCerrar}>
      {tests.map((test) => {
        const metodos: MetodoTest[] = seEstima(test) ? ['real', 'epley'] : ['real'];
        const elegir = (m: MetodoTest | null) => setElecciones((e) => ({ ...e, [test.serie_id]: m }));
        return (
          <div key={test.serie_id} class="test">
            <span class="test-nombre">{t.test(test.nombre, es.gimnasio.porKg(test.reps, formatearKg(test.kg)))}</span>
            <div class="opciones">
              {metodos.map((m) => (
                <button key={m} aria-pressed={elecciones[test.serie_id] === m} onClick={() => elegir(m)}>
                  <span>{m === 'real' ? t.real : t.estimada}</span>
                  <strong>{formatearKg(valorDesdeTest(test.kg, test.reps, m))}</strong>
                </button>
              ))}
              <button aria-pressed={elecciones[test.serie_id] === null} onClick={() => elegir(null)}>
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
