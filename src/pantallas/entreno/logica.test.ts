import { datosDeDemo } from '../../dominio/ayuda-pruebas';
import type { SeriesDeTest } from '../../dominio/tipos';
import { verEntreno, type TarjetaGym, type TarjetaMedida } from '../../dominio/verEntreno';
import { cifrasDeCabecera, escribirTarjeta, explicacion, filaDeAltura, subtitulo, textoAnteriorGym, textoNota, textoSerieGym, valoresDeTest } from './logica';

const HOY = '2026-12-26';
const datos = datosDeDemo();
const del = (fecha: string) => {
  const sesion = datos.sesiones.find((s) => s.fecha === fecha)!;
  return { sesion, visto: verEntreno(sesion, datos) };
};

const medida = (extra: Partial<TarjetaMedida>): TarjetaMedida => ({
  tipo: 'medida',
  seccion: 'carrera',
  clave: '60|0',
  nombre: 'Series y rodajes',
  test: false,
  notas: [],
  intentos: [
    { id: 'a', valor: 805 },
    { id: 'b', valor: 825 },
  ],
  series: 2,
  sinTiempo: 0,
  nulos: 0,
  mejor: { id: 'a', valor: 805 },
  media: { valor: 815, anterior: 840, diferencia: -25, juicio: 'mejor' },
  anteriores: [],
  intensidades: [85],
  ritmo_s: null,
  ...extra,
});
const escribir = (x: Partial<TarjetaMedida>) => escribirTarjeta(medida(x), datos.ejercicios);

it('la cabecera: solo lo que tiene dato, y el año si no es el de hoy', () => {
  const { sesion, visto } = del('2026-12-07');
  expect(subtitulo(sesion, visto, HOY)).toBe('Lunes, 7 dic · Carga 2');
  expect(subtitulo(sesion, { ...visto, semana: null }, '2027-01-02')).toMatch(/2026$/);
  expect(cifrasDeCabecera(visto)).toEqual([
    { nombre: 'Duración', valor: '1 h' },
    { nombre: 'Distancia', valor: '540 m' },
    { nombre: 'Series', valor: '6' },
    { nombre: 'RPE', valor: '7' },
  ]);
  const cifras = { duracion_s: 6900, distancia_m: null, volumen_kg: 12_420, tests: null, series: 0, rpe: null };
  expect(cifrasDeCabecera({ ...visto, cifras }).map((c) => c.valor)).toEqual(['1 h 55', '12.420 kg']);
});

it('la comparación se dice una vez, y la línea gris solo si se dibuja', () => {
  const visto = { ...del('2026-12-07').visto, comparadoCon: { fecha: '2026-11-16', tipo: 'Carga 3' } };
  const anteriores = [{ id: 'x', valor: 831 }];
  expect(explicacion({ ...visto, tarjetas: [medida({ anteriores }), medida({ anteriores })] }, HOY)).toBe('Comparado con el 16 nov, tu Carga 3 anterior (línea gris). Más arriba, más rápido.');
  expect(explicacion({ ...visto, tarjetas: [] }, HOY)).toBe('Comparado con el 16 nov, tu Carga 3 anterior.');
});

describe('las tarjetas', () => {
  it('carrera: series, intensidad y calzado; la media, con su diferencia', () => {
    expect(escribir({})).toEqual({ nombre: '60 m', detalle: '2 series · 85 % · sin clavos', media: null, cifra: { nombre: 'Media', valor: '8,15 s', diferencia: '-0,25 s', juicio: 'mejor' } });
    expect(escribir({ series: 4, sinTiempo: 1, intensidades: [85, 90] }).detalle).toBe('4 series · 1 sin tiempo · 85 % y 90 % · sin clavos');
  });

  it('una sola serie: la cifra y ya; desde 1000 m, con el ritmo', () => {
    const media = { valor: 174_864, anterior: 176_696, diferencia: -1832, juicio: 'mejor' as const };
    const x = escribir({ clave: '6000|0', series: 1, intentos: [{ id: 'a', valor: 174_864 }], mejor: { id: 'a', valor: 174_864 }, media, intensidades: [70], ritmo_s: 291.44 });
    expect(x).toMatchObject({ detalle: '1 serie · 70 % · sin clavos · 4:51 /km', cifra: { nombre: '', valor: '29:08,64', diferencia: '-18,32 s' } });
  });

  it('saltos: la mejor arriba y la media detrás; los nulos solo se cuentan si no hay gráfico', () => {
    const salto = { seccion: 'horiz' as const, clave: 'pre:salto-longitud|12|1', nombre: 'Salto de longitud', nulos: 1, media: { valor: 637, anterior: 633, diferencia: 4, juicio: 'mejor' as const } };
    const x = escribir({ ...salto, intentos: [{ id: 'a', valor: 634 }, { id: 'n', valor: null }, { id: 'b', valor: 640 }], mejor: { id: 'b', valor: 640 } });
    expect(x).toEqual({
      nombre: 'Salto de longitud',
      detalle: '12 apoyos · con clavos',
      media: { nombre: 'media', valor: '6,37 m', diferencia: '+0,04 m', juicio: 'mejor' },
      cifra: { nombre: 'Mejor', valor: '6,40 m', diferencia: null, juicio: null },
    });
    const una = escribir({ ...salto, intentos: [{ id: 'a', valor: 637 }, { id: 'n', valor: null }], mejor: { id: 'a', valor: 637 } });
    expect(una).toMatchObject({ detalle: '12 apoyos · con clavos · 1 nulo', media: null, cifra: { nombre: '', valor: '6,37 m', diferencia: '+0,04 m' } });
  });

  it('altura: cuántos saltos válidos y una fila por altura', () => {
    const altura = del('2026-12-09').visto.tarjetas.find((x) => x.tipo === 'alturas')!;
    expect(escribirTarjeta(altura, datos.ejercicios)).toMatchObject({ detalle: '9 apoyos · con clavos · 2 de 6 saltos válidos', cifra: { nombre: 'Mejor', valor: '1,70 m' } });
    const escribirFila = (f: Parameters<typeof filaDeAltura>[0]) => {
      const { altura, saltos, cuantos } = filaDeAltura(f);
      return [altura, saltos.map((s) => s.simbolo).join(' '), cuantos];
    };
    expect(altura.filas.map(escribirFila)).toEqual([
      ['1,65 m', 'O', '1 de 1'],
      ['1,70 m', 'X O', '1 de 2'],
      ['1,75 m', 'X X X', '0 de 3'],
    ]);
    // En un entreno se repite una altura ya salvada. Pasarla no es un salto.
    expect(escribirFila({ altura_cm: 180, resultados: ['salvado', 'fallo', 'salvado', 'salvado'] })).toEqual(['1,80 m', 'O X O O', '3 de 4']);
    expect(escribirFila({ altura_cm: 185, resultados: ['pasado'] })).toEqual(['1,85 m', '–', '']);
    expect(filaDeAltura({ altura_cm: 185, resultados: ['pasado', 'fallo'] }).cuantos).toBe('0 de 1');
  });
});

it('gimnasio: cada serie, lo de la otra vez y las notas', () => {
  const s = (reps: number, kg: number) => ({ id: '', reps, kg, test: false });
  expect([s(12, 102.5), s(8, 0)].map(textoSerieGym)).toEqual(['12 × 102,5', '8 reps']);
  const x = { ...del('2026-12-09').visto.tarjetas[0], anteriores: [s(12, 60), s(11, 60)], igual: false } as TarjetaGym;
  const con = { fecha: '2026-11-17', tipo: 'Carga 3' };
  expect(textoAnteriorGym(x, con, HOY)).toBe('El 17 nov: 12 × 60 · 11 × 60');
  expect(textoAnteriorGym({ ...x, igual: true }, con, HOY)).toBe('Igual que el 17 nov');
  expect(textoAnteriorGym({ ...x, anteriores: [] }, con, HOY)).toBeNull();
  expect(textoNota(x, { puesto: 3, texto: 'Molestia' })).toBe('Serie 3: Molestia');
});

it('los RM de un test: con RIR, sin apuntarlo, de una repetición y en calistenia', () => {
  const de = (estimado: SeriesDeTest['estimado']) => valoresDeTest({ real: { kg: 117.5, reps: 5 }, estimado }).map((v) => (v.valor ? `${v.nombre} ${v.valor}` : v.nombre));
  expect(de({ kg: 117.5, reps: 5, rir: 2 })).toEqual(['RIR 2', 'Con RIR 145 kg', 'Sin RIR 137 kg']);
  expect(de({ kg: 117.5, reps: 5, rir: null })).toEqual(['Sin RIR 137 kg']);
  expect(de({ kg: 117.5, reps: 1, rir: null })).toEqual(['Real 117,5 kg']);
  expect(de(null)).toEqual(['Lastre 117,5 kg']);
});
