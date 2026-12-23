// Lo que dice el Resumen, con ejemplo_v1.json: la semana del 30 nov (Carga 2)
// frente a la del 23 (Carga 1). Las cifras de partida se prueban en
// dominio/resumen.test.ts.
import { datosDeDemo, datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { resumenSemanal, type Cifra, type FilaResumen } from '../../dominio/resumen';
import { cifrasDeCabecera, escribirFila, prsDeLaSemana, textoContexto } from './logica';

const datos = datosDelEjemplo();
/** Intl separa el número y su unidad con un espacio especial: aquí se compara como uno normal. */
const plano = <T,>(x: T): T => JSON.parse(JSON.stringify(x).replace(/[\u00a0\u202f]/g, ' ')) as T;
const segunda = resumenSemanal(datos, '2026-11-30')!;
const primera = resumenSemanal(datos, '2026-11-23')!;
const fila = (clave: string, r = segunda) => plano(escribirFila(r.secciones.flatMap((s) => s.filas).find((f) => f.clave === clave)!, datos.ejercicios));
const con = (clave: string, cambio: Partial<FilaResumen>) => escribirFila({ ...segunda.secciones.flatMap((s) => s.filas).find((f) => f.clave === clave)!, ...cambio }, datos.ejercicios);
const cifra = (valor: number | null, anterior: number | null, juicio: Cifra['juicio']): Cifra => ({ valor, anterior, diferencia: null, juicio });

describe('cada fila', () => {
  it('carrera: menos tiempo es mejor', () => {
    expect(fila('60|1')).toMatchObject({ nombre: '60 m', nueva: false, mejor: { nombre: 'Mejor', valor: '7,42 s', diferencia: '-0,06 s', antes: '7,48 s', juicio: 'mejor' } });
  });

  it('gimnasio: la serie, y la diferencia de su 1RM estimado; la intensidad no es mejor ni peor', () => {
    const f = fila('pre:sentadilla');
    expect(f.mejor).toEqual({ nombre: 'Mejor serie', valor: '95 kg × 5', diferencia: '+5,8 kg de 1RM', antes: '90 kg × 5', juicio: 'mejor' });
    expect(f.media).toMatchObject({ nombre: 'Intensidad media', juicio: null });
    expect(f.media.valor).toMatch(/^\d+ % del RM$/);
    expect(f.media.diferencia).toMatch(/^[+-]\d+ puntos?$/);
  });

  it('saltos: válidos y nulos aparte; con otros apoyos es otra fila, nueva', () => {
    expect(fila('pre:salto-longitud|12|1')).toMatchObject({ nombre: 'Salto de longitud', detalle: '12 apoyos · con clavos · 6 válidos · 1 nulo', mejor: { valor: '6,52 m', diferencia: '+11 cm', antes: '6,41 m' } });
    expect(fila('pre:salto-longitud|8|0')).toMatchObject({ nueva: true, mejor: { diferencia: null, antes: null, juicio: null } });
  });

  it('verticales: la mejor altura y el % de alturas salvadas', () => {
    const f = fila('pre:salto-altura|9|1');
    expect(f.detalle).toBe('9 apoyos · con clavos · 14 intentos');
    expect(f.mejor).toMatchObject({ valor: '1,85 m', diferencia: '+5 cm', juicio: 'mejor' });
    expect(f.media.nombre).toBe('Alturas salvadas');
    expect(f.media.valor).toMatch(/^\d+ %$/);
  });

  it('la diferencia cuadra con las cifras que se ven', () => {
    expect(con('60|1', { media: cifra(753.4, 756.6, 'mejor') }).media).toMatchObject({ valor: '7,53 s', antes: '7,57 s', diferencia: '-0,04 s' });
    expect(con('60|1', { media: cifra(753.4, 752.6, 'peor') }).media).toMatchObject({ diferencia: 'igual', juicio: 'igual' });
  });

  it('todo nulos: sin cifras; una sola serie se dice en singular', () => {
    const f = con('pre:salto-longitud|12|1', { mejor: cifra(null, 641, 'mejor'), media: cifra(null, null, null), n: 0, nulos: 3 });
    expect(f).toMatchObject({ detalle: '12 apoyos · con clavos · 0 válidos · 3 nulos', mejor: { valor: '—', diferencia: null, antes: null }, media: { valor: '—' } });
    expect(con('60|1', { n: 1 }).detalle).toBe('con clavos · 1 serie');
  });

  it('la primera semana no compara nada ni marca nada como nuevo', () => {
    expect(fila('60|1', primera)).toMatchObject({ nueva: false, mejor: { valor: '7,48 s', diferencia: null, antes: null, juicio: null } });
  });
});

it('el contexto de cada sección, con lo que cambia en %', () => {
  expect(plano(segunda.secciones.map(textoContexto))).toEqual(expect.arrayContaining(['Volumen 4245 kg (-22 %)', '1,11 km (-18 %)', '11 intentos (+22 %)']));
  expect(primera.secciones.map(textoContexto)).toContain('9 intentos');
});

it('la cabecera: entrenos, tiempo y RPE medio', () => {
  expect(plano(cifrasDeCabecera(segunda))).toEqual([
    { nombre: 'Entrenos', valor: '2', diferencia: '-2' },
    { nombre: 'Tiempo', valor: '2 h 17 min', diferencia: '-54 %' },
    { nombre: 'RPE medio', valor: '7,5', diferencia: '+1,2' },
  ]);
  expect(cifrasDeCabecera(primera).map((c) => c.diferencia)).toEqual([null, null, null]);
});

it('los PR de la semana', () => {
  expect(prsDeLaSemana(segunda, datos).map((p) => `${p.ejercicio}: ${p.detalle}`)).toContain('Salto de longitud: 6,52 m · 12 apoyos · con clavos');
  expect(prsDeLaSemana(segunda, datos)).toHaveLength(segunda.prs.length);
  // En gimnasio, cuál es y con qué RM (demo, semana del 7 dic).
  const demo = datosDeDemo();
  expect(plano(prsDeLaSemana(resumenSemanal(demo, '2026-12-07')!, demo).map((p) => `${p.ejercicio}: ${p.detalle}`))).toContain('Sentadilla: PR real · 125 kg');
});
