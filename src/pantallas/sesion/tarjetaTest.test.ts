// Las tarjetas de «Tus tests de hoy», con la sentadilla del 1 dic de
// ejemplo_v1.json (5 × 95, 95, 92,5, 92,5 y 90) puesta como test.
import { datosDelEjemplo, ponerTest } from '../../dominio/ayuda-pruebas';
import { ejerciciosGym } from '../../dominio/gimnasio';
import { testsSinMarca, type EleccionTest, type TestGym } from '../../dominio/marcasDeTest';
import type { SerieGym } from '../../dominio/tipos';
import { tarjetaDeTest, type OpcionDeTest } from './tarjetaTest';

const plano = (t: string) => t.replace(/\s/g, ' ');
const deUna = (o: OpcionDeTest) => plano(`${o.puesta ? '*' : ''}${o.titulo} ${o.nota}`).trim();

/** `cambios`: a las primeras series del ejercicio. */
function preparar(cambios: Partial<SerieGym>[] = []) {
  const datos = datosDelEjemplo();
  const sesion = datos.sesiones.find((s) => s.fecha === '2026-12-01')!;
  const { series } = ejerciciosGym(sesion)[0]!;
  ponerTest(sesion, series[0]!.id).es_test = false;
  cambios.forEach((c, i) => Object.assign(series[i]!, c));
  const test = testsSinMarca(sesion, datos)[0] as TestGym;
  const ver = (elegido: EleccionTest = test.partida, x: TestGym = test) => {
    const t = tarjetaDeTest(x, elegido, sesion.fecha, datos);
    return { ...t, valor: plano(t.valor), detalle: plano(t.detalle), pie: t.pie && plano(`${t.pie.texto} ${t.pie.valor}`).trim(), metodos: t.metodos.map(deUna), series: t.series.map(deUna), opciones: t };
  };
  return { datos, sesion, test, ver };
}

describe('la tarjeta de un test de gimnasio', () => {
  it('sale decidida: el estimado con RIR, de dónde sale y el 80 %', () => {
    const { ver } = preparar([{ kg: 110, reps: 3, rir: 1 }]);
    expect(ver()).toMatchObject({
      nombre: 'Sentadilla',
      valor: '124,75 kg',
      detalle: 'RM estimado con RIR · 3 × 110 kg',
      pie: 'Tu 80 %: 100 kg',
      metodos: ['110 kg Real', '121 kg Est. sin RIR', '*124,75 kg Est. con RIR'],
    });
  });

  it('las series iguales salen una vez, y sin RIR no se dice nada', () => {
    const { ver } = preparar([{ kg: 110, reps: 3, rir: 1 }]);
    expect(ver().series).toEqual(['*3 × 110 kg RIR 1', '5 × 95 kg', '5 × 92,5 kg', '5 × 90 kg']);
  });

  it('con un solo estimado, «RM estimado» a secas', () => {
    const { ver } = preparar();
    expect(ver()).toMatchObject({ valor: '110,75 kg', detalle: 'RM estimado · 5 × 95 kg', metodos: ['95 kg Real', '*110,75 kg Estimado'] });
  });

  it('cambiar de serie conserva el RM elegido, y elegir otro RM conserva la serie', () => {
    const { ver } = preparar([{ kg: 110, reps: 3, rir: 1 }, { kg: 105, reps: 5, rir: 0 }]);
    const sinRir = ver().opciones.metodos[1]!.eleccion;
    expect(ver(sinRir)).toMatchObject({ valor: '121 kg', detalle: 'RM estimado sin RIR · 3 × 110 kg' });
    const otra = ver(sinRir).opciones.series[1]!.eleccion;
    expect(otra.metodo).toBe('epley');
    expect(ver(otra)).toMatchObject({ valor: '122,5 kg', detalle: 'RM estimado · 5 × 105 kg' });
    const real = ver(otra).opciones.metodos[0]!.eleccion;
    expect(ver(real)).toMatchObject({ valor: '110 kg', detalle: 'RM real', pie: 'Tu 80 %: 87,5 kg' }); // el real es el de la más pesada
  });

  it('1 × 120 sin RIR: solo el real; al elegir una serie de 5, su estimado', () => {
    const { ver } = preparar([{ kg: 120, reps: 1 }]);
    expect(ver()).toMatchObject({ valor: '120 kg', detalle: 'RM real', metodos: [] });
    expect(ver(ver().opciones.series[1]!.eleccion)).toMatchObject({ valor: '110,75 kg', detalle: 'RM estimado · 5 × 95 kg' });
  });

  it('si sus % salen de otro ejercicio lo dice, y solo se elige la serie', () => {
    const { test, ver } = preparar();
    const variante: TestGym = { ...test, rmDe: 'pre:press-banca' };
    expect(ver(test.partida, variante)).toMatchObject({ pie: 'Sus % salen de Press banca', metodos: [] });
    expect(ver(test.partida, variante).series.length).toBeGreaterThan(1);
  });

  it('calistenia: el lastre, sin nada que cambiar ni 80 %', () => {
    const { test, ver } = preparar();
    expect(ver({ ...test.partida, metodo: 'real' }, { ...test, soloReal: true })).toMatchObject({ valor: '95 kg', detalle: 'RM real', pie: null, metodos: [], series: [] });
  });

  it('en un entreno antiguo, con una marca posterior, no habla de tus pesos de ahora', () => {
    const { datos, ver } = preparar();
    const suya = datos.referencias.find((r) => r.seccion === 'gym')!;
    datos.referencias.push({ ...suya, id: 'ref_posterior', clave: 'pre:sentadilla', fecha: '2026-12-15' });
    expect(ver().pie).toBeNull();
  });
});

it('en carrera, la distancia y el tiempo, sin nada que elegir', () => {
  const { sesion, datos } = preparar();
  const t = tarjetaDeTest({ seccion: 'carrera', id: 'x', clave: '60|1', valor: 742 }, { metodo: 'real', serie_id: 'x' }, sesion.fecha, datos);
  expect({ ...t, valor: plano(t.valor), nombre: plano(t.nombre) }).toEqual({ nombre: '60 m · con clavos', valor: '7,42 s', detalle: '', pie: null, metodos: [], series: [] });
});
