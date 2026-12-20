// Los textos de Carrera con el entreno del 30 nov de ejemplo_v1.json: 6 × 60 m,
// 3 × 150 m y 300 m, con clavos. Los objetivos y las vallas, que el archivo no
// trae, se ponen en la propia prueba.
import { bloquesDe, cambiarVallas, grupoDe, marcarHechaSinTiempo, ponerObjetivos, resumenCarrera } from '../../dominio/carrera';
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import type { SerieCarrera, Vallas } from '../../dominio/tipos';
import { diferenciaConMarca, diferenciaConObjetivo, leerObjetivos, noEsTiempo, nombreDe, textoObjetivos, textoResumen, textoTramo, textoUltimo, tituloDeSerie } from './logica';

// Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
const plano = (t: string | null) => t?.replace(/\s/g, ' ') ?? null;
const del30nov = () => datosDelEjemplo().sesiones.find((s) => s.fecha === '2026-11-30')!;
const VALLAS: Vallas = { n: 5, altura_mm: 914, separacion_cm: 914 };
const serie = (cambio: Partial<SerieCarrera>): SerieCarrera => ({ ...bloquesDe(del30nov())[1]!.series[0]!, ...cambio });

describe('lo que dice cada serie y cada bloque', () => {
  it('la distancia, con sus vallas', () => {
    expect(plano(nombreDe(serie({})))).toBe('150 m');
    expect(plano(nombreDe(serie({ distancia_m: 60, vallas: VALLAS })))).toBe('60 m vallas');
    expect(plano(textoTramo({ series: 3, distancia_m: 60, clavos: true, vallas: VALLAS }))).toBe('3 × 60 m · clavos · vallas 5 × 91,4 cm');
    expect(plano(textoTramo({ series: 1, distancia_m: 300, clavos: false, vallas: null }))).toBe('1 × 300 m');
    expect(tituloDeSerie(0, 2, 4)).toBe('Bloque 1 · Serie 3 de 4');
  });

  it('la diferencia con el objetivo, con su signo; sin objetivo o sin hacer, nada', () => {
    expect(plano(diferenciaConObjetivo(serie({ tiempo_cs: 1800, objetivo_cs: 1780 })))).toBe('+0,20 s');
    expect(plano(diferenciaConObjetivo(serie({ tiempo_cs: 1774, objetivo_cs: 1780 })))).toBe('-0,06 s');
    expect(diferenciaConObjetivo(serie({ tiempo_cs: 1800, objetivo_cs: null }))).toBeNull();
    expect(diferenciaConObjetivo(serie({ estado: 'pendiente', tiempo_cs: null, objetivo_cs: 1780 }))).toBeNull();
  });

  it('la diferencia con la mejor marca anterior', () => {
    expect(plano(diferenciaConMarca(serie({ tiempo_cs: 1830 }), 1820))).toBe('+0,10 s de tu mejor marca');
    expect(diferenciaConMarca(serie({ tiempo_cs: 1820 }), 1820)).toBe('igual que tu mejor marca');
    expect(diferenciaConMarca(serie({ tiempo_cs: 1820 }), null)).toBeNull();
    expect(diferenciaConMarca(serie({ tiempo_cs: null }), 1820)).toBeNull();
  });

  it('los objetivos del bloque: uno por distancia, y «varios» si no coinciden', () => {
    const bloque = bloquesDe(del30nov())[1]!;
    expect(textoObjetivos(bloque)).toBeNull();
    const con = bloquesDe(ponerObjetivos(del30nov(), bloque.id, { 150: 1780 }, true))[1]!;
    expect(plano(textoObjetivos(con))).toBe('150 m 17,80 s');
    const [primera, ...resto] = con.series;
    expect(textoObjetivos({ ...con, series: [{ ...primera!, objetivo_cs: 1700 }, ...resto] })!.replace(/\s/g, ' ')).toBe('150 m varios');
  });

  it('el resumen al pie', () => {
    const lineas = resumenCarrera(del30nov()).map(textoResumen);
    expect(lineas.map((l) => [plano(l.nombre), plano(l.detalle)])).toContainEqual(['150 m · clavos', '3 series · media 18,35 s']);
    const bloque = bloquesDe(del30nov())[1]!;
    const s = cambiarVallas(ponerObjetivos(del30nov(), bloque.id, { 150: 1780 }, true), bloque.series[0]!.id, VALLAS);
    const nombres = resumenCarrera(s).map((l) => plano(textoResumen(l).nombre));
    expect(nombres).toContain('150 m · vallas 5 × 91,4 cm · clavos');
    expect(resumenCarrera(s).map((l) => plano(textoResumen(l).detalle)).some((d) => /^2 series · media .+ · en objetivo \d de 2$/.test(d!))).toBe(true);
  });

  it('el resumen dice cuántas no tienen tiempo, y sin ninguno no hay media', () => {
    const [, de150, de300] = bloquesDe(del30nov());
    const s = marcarHechaSinTiempo(marcarHechaSinTiempo(del30nov(), de150!.series[2]!.id), de300!.series[0]!.id);
    const detalles = resumenCarrera(s).map((l) => plano(textoResumen(l).detalle));
    expect(detalles.slice(1)).toEqual(['3 series · 1 sin tiempo · media 18,15 s', '1 serie · 1 sin tiempo']);
  });

  it('«Último»: el tiempo y el día', () => {
    expect(plano(textoUltimo({ objetivo_cs: 785, fecha: '2026-11-23' }, '2026-12-19'))).toBe('Último: 7,85 s · 23 nov');
  });
});

describe('los objetivos escritos', () => {
  it('cada grupo en centésimas; vacío es quitarlo', () => {
    const conVallas = grupoDe({ distancia_m: 60, vallas: VALLAS });
    expect(leerObjetivos({ 150: '1780', [conVallas]: '' })).toEqual({ 150: 1780, [conVallas]: null });
    expect(leerObjetivos({})).toEqual({});
  });

  it('1:75,00 no es un tiempo: no se puede guardar', () => {
    expect(leerObjetivos({ 60: '742', 150: '17500' })).toBeNull();
    expect(['', '742', '17500'].map(noEsTiempo)).toEqual([false, false, true]);
  });
});
