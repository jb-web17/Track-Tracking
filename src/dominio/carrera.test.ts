// Lo que Carrera hace con el entreno (5.2, 6 y 8), con ejemplo_v1.json: 22 series
// en tres entrenos, todas hechas y con clavos, sin vallas, tests ni objetivos. El
// 30 nov tiene tres bloques: 6 × 60 m al 85 %, 3 × 150 m al 90 % y 300 m al 95 %.
// Lo que el archivo no trae se cambia en la propia prueba.
import { datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import {
  alternarTestCarrera,
  anadirBloque,
  aplicarASiguientes,
  apuntarTiempo,
  BLOQUE_DE_PARTIDA,
  bloquesDe,
  buscarSerieCarrera,
  cambiarCalzado,
  cambiarDistancia,
  cambiarIntensidad,
  cambiarObjetivo,
  cambiarSuperficie,
  cambiarVallas,
  calzadoDePartida,
  colorDe,
  dejarSerieCarrera,
  descansoTras,
  deshacerSerieCarrera,
  distanciasUsadas,
  distanciaTotal,
  elegirRpeCarrera,
  esRodaje,
  eliminarBloque,
  eliminarSerieCarrera,
  grupoDe,
  insertarSeriesCarrera,
  llevaRitmo,
  marcarHechaSinTiempo,
  moverRecuperacion,
  moverVallas,
  objetivosDeBloque,
  pendientesDetrasDe,
  ponerObjetivos,
  puedeSerTestCarrera,
  repetirBloque,
  resumenCarrera,
  ritmo,
  seriesCarrera,
  siguientePendienteCarrera,
  superficieDe,
  ultimoObjetivo,
  vallasDePartida,
  type BloqueNuevo,
} from './carrera';
import { calcularPR, marcasAnteriores } from './pr';
import { esMejor, mapearSeries, marcaDeSerie, seriesDeSesion } from './series';
import { crearBorrador } from './sesion';
import type { Datos, SerieCarrera, Sesion, Vallas } from './tipos';
import { validarDatos } from './validacion';

const VALLAS_60: Vallas = { n: 5, altura_mm: 914, separacion_cm: 914 };

const deFecha = (d: Datos, fecha: string): Sesion => d.sesiones.find((s) => s.fecha === fecha && bloquesDe(s).length > 0)!;
const del30nov = () => deFecha(datosDelEjemplo(), '2026-11-30');
const sinHacer = () =>
  mapearSeries(del30nov(), (s, seccion) => (seccion === 'carrera' ? ({ ...s, estado: 'pendiente', tiempo_cs: null, pr: false } as SerieCarrera) : s));

/** Una serie hecha en 21,00 s de objetivo, con el tiempo que se diga. */
const con21 = (tiempo_cs: number, cambio: Partial<SerieCarrera> = {}): SerieCarrera => ({ ...seriesCarrera(del30nov())[6]!, objetivo_cs: 2100, tiempo_cs, ...cambio });

/** Ids de mentira: n1, n2… */
const contador = () => {
  let n = 0;
  return () => `n${++n}`;
};
const id = (s: Sesion, bloque: number, serie: number) => bloquesDe(s)[bloque]!.series[serie]!.id;
const serie = (s: Sesion, serieId: string) => buscarSerieCarrera(s, serieId)!.serie;
const bloqueId = (s: Sesion, i: number) => bloquesDe(s)[i]!.id;
const objetivos = (s: Sesion, i: number) => bloquesDe(s)[i]!.series.map((x) => x.objetivo_cs);

/** Con otra versión de un entreno guardado, los datos siguen siendo válidos (12). */
const esValida = (s: Sesion) => {
  const d = datosDelEjemplo();
  const borrador: Sesion = { ...s, estado: 'borrador', fin_ms: null, duracion_s: null };
  expect(validarDatos({ ...d, sesiones: [...d.sesiones.filter((x) => x.id !== s.id && x.estado === 'guardada'), borrador] })).toEqual([]);
};

describe('color de una serie (5.2)', () => {
  it.each([
    [1994, 'rojo'],
    [1995, 'ambar'],
    [2057, 'ambar'],
    [2058, 'verde'],
    [2100, 'verde'],
    [2142, 'verde'],
    [2143, 'ambar'],
    [2205, 'ambar'],
    [2206, 'rojo'],
  ])('con 21,00 s de objetivo, %i centésimas es %s', (cs, color) => {
    expect(colorDe(con21(cs))).toBe(color);
  });

  it('las 22 series del ejemplo no tienen objetivo: ninguna lleva color, sea cual sea su intensidad', () => {
    const series = datosDelEjemplo().sesiones.flatMap(seriesCarrera);
    expect(series).toHaveLength(22);
    expect(series.map(colorDe)).toEqual(series.map(() => null));
  });

  it('un test no lleva color, ni una serie sin hacer', () => {
    expect(colorDe(con21(2100, { es_test: true }))).toBeNull();
    expect(colorDe(con21(2100, { estado: 'pendiente', tiempo_cs: null }))).toBeNull();
  });

  it('30 nov, 3 × 150 m con 17,80 s: 18,00 verde, 18,30 ámbar y 18,75 rojo', () => {
    const s = ponerObjetivos(del30nov(), bloqueId(del30nov(), 1), { '150': 1780 }, false);
    expect(bloquesDe(s)[1]!.series.map((x) => [x.tiempo_cs, colorDe(x)])).toEqual([[1800, 'verde'], [1830, 'ambar'], [1875, 'rojo']]);
  });
});

describe('objetivo del bloque (5.2)', () => {
  it('va a las pendientes; a las hechas, solo si se pide', () => {
    const s = dejarSerieCarrera(del30nov(), id(del30nov(), 1, 2), 'pendiente');
    const b = bloqueId(s, 1);
    expect(objetivos(ponerObjetivos(s, b, { '150': 1780 }, false), 1)).toEqual([null, null, 1780]);
    expect(objetivos(ponerObjetivos(s, b, { '150': 1780 }, true), 1)).toEqual([1780, 1780, 1780]);
  });

  it('con todas hechas, va a todas', () => {
    expect(objetivos(ponerObjetivos(del30nov(), bloqueId(del30nov(), 1), { '150': 1780 }, false), 1)).toEqual([1780, 1780, 1780]);
  });

  it('cada distancia, el suyo; con vallas, en su propia línea', () => {
    let s = sinHacer();
    const b = bloqueId(s, 0);
    s = insertarSeriesCarrera(s, b, 6, { distancia_m: 150, vallas: null }, ['a']);
    s = insertarSeriesCarrera(s, b, 7, { distancia_m: 60, vallas: VALLAS_60 }, ['b']);
    s = ponerObjetivos(s, b, { '60': 760, '150': 1900, [grupoDe({ distancia_m: 60, vallas: VALLAS_60 })]: 910 }, false);
    expect(objetivos(s, 0)).toEqual([760, 760, 760, 760, 760, 760, 1900, 910]);
    expect(objetivosDeBloque(bloquesDe(s)[0]!).map((g) => [g.grupo, g.objetivo_cs, g.hechas, g.porHacer])).toEqual([
      ['60', 760, 0, 6],
      ['150', 1900, 0, 1],
      ['60|5|914|914', 910, 0, 1],
    ]);
    esValida(s);
  });

  it('cambiarlo en una serie no cambia las demás: el bloque dice «varios»', () => {
    const s = ponerObjetivos(sinHacer(), bloqueId(sinHacer(), 1), { '150': 1780 }, false);
    const una = cambiarObjetivo(s, id(s, 1, 1), 1800);
    expect(objetivos(una, 1)).toEqual([1780, 1800, 1780]);
    expect(objetivosDeBloque(bloquesDe(una)[1]!)[0]!.objetivo_cs).toBe('varios');
    expect(objetivos(cambiarObjetivo(una, id(s, 1, 1), null), 1)).toEqual([1780, null, 1780]);
  });

  it('«Último»: la misma distancia con la misma intensidad, del entreno más reciente', () => {
    const d = datosDelEjemplo();
    // 60 m al 85 %: 7,70 s el 23 nov y 7,60 s el 30 nov.
    d.sesiones = d.sesiones.map((s) => {
      const cs = { '2026-11-23': 770, '2026-11-30': 760 }[s.fecha];
      const b = bloquesDe(s)[0];
      return cs && b ? ponerObjetivos(s, b.id, { '60': cs }, true) : s;
    });
    const hoy = crearBorrador('ses_hoy', Date.UTC(2026, 11, 19, 17), '2026-12-19');
    expect(ultimoObjetivo(d.sesiones, hoy, '60', 85)).toEqual({ objetivo_cs: 760, fecha: '2026-11-30' });
    expect(ultimoObjetivo(d.sesiones, hoy, '60', 90)).toBeNull();
    expect(ultimoObjetivo(d.sesiones, hoy, '150', 85)).toBeNull();
    // Al corregir el del 30 nov, «la última vez» es el 23.
    const nov30 = deFecha(d, '2026-11-30');
    expect(ultimoObjetivo(d.sesiones, nov30, '60', 85, bloqueId(nov30, 0))).toEqual({ objetivo_cs: 770, fecha: '2026-11-23' });
  });

  it('el objetivo de hoy no toca los entrenos guardados', () => {
    const d = datosDelEjemplo();
    const antes = structuredClone(d);
    const hoy = anadirBloque(crearBorrador('ses_hoy', 0, '2026-12-19'), { tramos: [{ series: 3, distancia_m: 150, clavos: true, vallas: null }], objetivos: { '150': 1700 }, ...BLOQUE_DE_PARTIDA }, d.ejercicios, contador());
    expect(objetivos(ponerObjetivos(hoy, bloqueId(hoy, 0), { '150': 1690 }, true), 0)).toEqual([1690, 1690, 1690]);
    expect(d).toEqual(antes);
  });
});

describe('diferencia con tu mejor marca (8)', () => {
  const diferencias = (fecha: string) => {
    const d = datosDelEjemplo();
    const s = deFecha(d, fecha);
    const anterior = marcasAnteriores(d.sesiones, d.referencias, s);
    return seriesDeSesion(s)
      .filter((c) => c.seccion === 'carrera')
      .map((c) => {
        const { distancia_m, tiempo_cs } = c.serie as SerieCarrera;
        const marca = anterior(c);
        return [distancia_m, marca === null ? null : tiempo_cs! - marca];
      });
  };

  it('30 nov: 60 m, -0,06 s; 150 m, +0,10 s; 300 m, sin marca anterior', () => {
    const d = diferencias('2026-11-30');
    expect(d[0]).toEqual([60, -6]);
    expect(d[6]).toEqual([150, 10]);
    expect(d[9]).toEqual([300, null]);
  });

  it('es la misma marca con la que se calcula el PR, en todas las secciones', () => {
    const d = datosDelEjemplo();
    const prs = calcularPR(d.sesiones, d.referencias);
    let comparadas = 0;
    for (const s of d.sesiones) {
      const anterior = marcasAnteriores(d.sesiones, d.referencias, s);
      const marcas = seriesDeSesion(s).flatMap((ctx) => ({ m: marcaDeSerie(ctx), marca: anterior(ctx) }));
      for (const { m, marca } of marcas) {
        if (!m) continue;
        // Es PR si mejora la anterior y ninguna otra de su clave la mejora más.
        const laMejor = !marcas.some((x) => x.m?.seccion === m.seccion && x.m.clave === m.clave && esMejor(x.m.valor, m.valor, m.mejorEs));
        const mejora = marca !== null && esMejor(m.valor, marca, m.mejorEs);
        if (laMejor || prs.has(m.serieId)) expect([m.serieId, prs.has(m.serieId)]).toEqual([m.serieId, laMejor && mejora]);
        comparadas++;
      }
    }
    expect(comparadas).toBeGreaterThan(22); // las de carrera y las de las demás secciones
  });
});

describe('cifras y resumen (8)', () => {
  it('ritmo: 46:50 en 10 km son 4:41 /km, y 3:20 en 1000 m, 3:20 /km', () => {
    expect([ritmo(281_000, 10_000), ritmo(20_000, 1000)]).toEqual([281, 200]);
    expect([999, 1000].map(llevaRitmo)).toEqual([false, true]);
  });

  it('un rodaje: desde 3000 m y sin vallas', () => {
    expect([2999, 3000, null].map((distancia_m) => esRodaje({ distancia_m, vallas: null }))).toEqual([false, true, false]);
    expect(esRodaje({ distancia_m: 3000, vallas: { n: 28, altura_mm: 914, separacion_cm: 8000 } })).toBe(false);
  });

  it('760 m el 23 nov, 600 m el 28 y 1.110 m el 30', () => {
    expect(['2026-11-23', '2026-11-28', '2026-11-30'].map((f) => distanciaTotal(deFecha(datosDelEjemplo(), f)))).toEqual([760, 600, 1110]);
  });

  it('30 nov: 60 m, media 7,53 s; 150 m, 18,35 s; 300 m, 38,10 s', () => {
    expect(resumenCarrera(del30nov()).map((l) => [l.clave, l.series, l.media_cs, l.enObjetivo, l.conObjetivo])).toEqual([
      ['60|1', 6, 753, 0, 0],
      ['150|1', 3, 1835, 0, 0],
      ['300|1', 1, 3810, 0, 0],
    ]);
  });

  it('las de zapatillas, en otra línea; «en objetivo» son las verdes', () => {
    let s = ponerObjetivos(del30nov(), bloqueId(del30nov(), 1), { '150': 1780 }, false);
    expect(resumenCarrera(s)[1]).toMatchObject({ conObjetivo: 3, enObjetivo: 1 });
    s = cambiarCalzado(s, id(s, 1, 2), false);
    expect(resumenCarrera(s).map((l) => [l.clave, l.series, l.media_cs])).toEqual([['60|1', 6, 753], ['150|1', 2, 1815], ['150|0', 1, 1875], ['300|1', 1, 3810]]);
  });

  it('una serie hecha sin tiempo suma series y metros, pero no entra en la media ni da marca', () => {
    let s = marcarHechaSinTiempo(del30nov(), id(del30nov(), 1, 2));
    expect(distanciaTotal(s)).toBe(1110);
    expect(resumenCarrera(s)[1]).toMatchObject({ clave: '150|1', series: 3, sinTiempo: 1, media_cs: 1815 });
    s = marcarHechaSinTiempo(s, id(s, 2, 0));
    expect(resumenCarrera(s)[2]).toMatchObject({ clave: '300|1', series: 1, sinTiempo: 1, media_cs: null });
    const ctx = seriesDeSesion(s).find((c) => c.serie.id === id(s, 2, 0))!;
    expect(marcaDeSerie(ctx)).toBeNull();
    const d = datosDelEjemplo();
    expect(validarDatos({ ...d, sesiones: d.sesiones.map((x) => (x.id === s.id ? s : x)) })).toEqual([]);
  });
});

describe('bloques', () => {
  const NUEVO: BloqueNuevo = {
    tramos: [
      { series: 3, distancia_m: 60, clavos: true, vallas: null },
      { series: 1, distancia_m: 150, clavos: false, vallas: null },
    ],
    objetivos: { '60': 780 },
    ...BLOQUE_DE_PARTIDA,
  };
  const catalogo = completarPredefinidos(datosDelEjemplo().ejercicios, 0);
  const vacio = () => crearBorrador('ses_hoy', 0, '2026-12-19');

  it('«3 × 60» y «1 × 150»: cuatro series en orden, con ids distintos; crea la sección', () => {
    const s = anadirBloque(vacio(), NUEVO, catalogo, contador());
    expect(bloquesDe(s)).toHaveLength(1);
    expect(bloquesDe(s)[0]).toMatchObject({ intensidad_pct: 85, recuperacion_bloque_s: 300 });
    expect(seriesCarrera(s).map((x) => [x.distancia_m, x.clavos, x.objetivo_cs, x.recuperacion_s, x.estado])).toEqual([
      [60, true, 780, 180, 'pendiente'],
      [60, true, 780, 180, 'pendiente'],
      [60, true, 780, 180, 'pendiente'],
      [150, false, null, 180, 'pendiente'],
    ]);
    expect(new Set([bloqueId(s, 0), ...seriesCarrera(s).map((x) => x.id)]).size).toBe(5);
    expect(superficieDe(s)).toBe('pista');
    esValida(s);
  });

  it('el segundo va detrás; sin series no crea nada', () => {
    const uno = anadirBloque(vacio(), NUEVO, catalogo, contador());
    expect(bloquesDe(anadirBloque(del30nov(), NUEVO, catalogo, contador()))).toHaveLength(4);
    expect(anadirBloque(uno, { ...NUEVO, tramos: [] }, catalogo, contador())).toBe(uno);
  });

  it('repetir: justo debajo, con los objetivos y sin nada de lo hecho', () => {
    let s = ponerObjetivos(del30nov(), bloqueId(del30nov(), 1), { '150': 1780 }, false);
    s = alternarTestCarrera(elegirRpeCarrera(s, id(s, 1, 0), 8), id(s, 1, 0));
    const r = repetirBloque(s, bloqueId(s, 1), contador());
    expect(bloquesDe(r).map((b) => b.series.length)).toEqual([6, 3, 3, 1]);
    const copia = bloquesDe(r)[2]!;
    expect(copia).toMatchObject({ intensidad_pct: 90, recuperacion_bloque_s: 300 });
    for (const x of copia.series) expect(x).toMatchObject({ distancia_m: 150, objetivo_cs: 1780, estado: 'pendiente', tiempo_cs: null, rpe: null, es_test: false, pr: false, clavos: true });
    expect(new Set(seriesCarrera(r).map((x) => x.id)).size).toBe(13);
    esValida(r);
  });

  it('eliminar; sin la última serie desaparece el bloque y, sin bloques, la sección', () => {
    expect(bloquesDe(eliminarBloque(del30nov(), bloqueId(del30nov(), 0))).map((b) => b.series.length)).toEqual([3, 1]);
    const sin300 = eliminarSerieCarrera(del30nov(), id(del30nov(), 2, 0));
    expect(bloquesDe(sin300)).toHaveLength(2);
    const sinNada = bloquesDe(sin300).reduce((s, b) => eliminarBloque(s, b.id), sin300);
    expect(sinNada.secciones.map((x) => x.tipo)).not.toContain('carrera');
  });

  it('la intensidad pasa por 70…100 y vuelve a empezar; la superficie, pista o calle', () => {
    let s = del30nov();
    const vistas = [0, 1, 2, 3].map(() => {
      s = cambiarIntensidad(s, bloqueId(s, 0));
      return bloquesDe(s)[0]!.intensidad_pct;
    });
    expect(vistas).toEqual([90, 95, 100, 70]);
    expect(superficieDe(cambiarSuperficie(s))).toBe('calle');
    expect(superficieDe(cambiarSuperficie(cambiarSuperficie(s)))).toBe('pista');
  });

  it('si una copia trae dos ejercicios de carrera, se ven y se cambian los bloques de los dos', () => {
    const s = structuredClone(del30nov());
    const sec = s.secciones.find((x) => x.tipo === 'carrera')!;
    const [uno, dos, tres] = sec.ejercicios[0]!.bloques;
    const base = sec.ejercicios[0]!;
    sec.ejercicios = [{ ...base, bloques: [uno!] }, { ...base, bloques: [dos!, tres!] }];
    expect(bloquesDe(s).map((b) => b.id)).toEqual(bloquesDe(del30nov()).map((b) => b.id));
    expect(bloquesDe(eliminarBloque(s, uno!.id))).toHaveLength(2);
  });
});

describe('series', () => {
  it('apuntar un tiempo, corregirlo, «No realizada» y «Dejar pendiente»', () => {
    const s = sinHacer();
    const x = id(s, 0, 0);
    expect(siguientePendienteCarrera(s)).toBe(x);
    const hecha = apuntarTiempo(s, x, 742);
    expect(serie(hecha, x)).toMatchObject({ estado: 'hecha', tiempo_cs: 742 });
    expect(siguientePendienteCarrera(hecha)).toBe(id(s, 0, 1));
    const conRpe = alternarTestCarrera(elegirRpeCarrera(hecha, x, 9), x);
    expect(serie(apuntarTiempo(conRpe, x, 745), x)).toMatchObject({ tiempo_cs: 745, rpe: 9, es_test: true });
    for (const estado of ['no_realizada', 'pendiente'] as const) {
      expect(serie(dejarSerieCarrera(conRpe, x, estado), x)).toMatchObject({ estado, tiempo_cs: null, rpe: null, es_test: false });
    }
    expect(apuntarTiempo(s, x, 0)).toBe(s);
    esValida(conRpe);
  });

  it('hecha sin tiempo: deja de ser test y no lleva color; después se le puede apuntar', () => {
    const s = cambiarObjetivo(sinHacer(), id(sinHacer(), 0, 0), 750);
    const x = id(s, 0, 0);
    const hecha = marcarHechaSinTiempo(s, x);
    expect(serie(hecha, x)).toMatchObject({ estado: 'hecha', tiempo_cs: null, objetivo_cs: 750 });
    expect(colorDe(serie(hecha, x))).toBeNull();
    expect(puedeSerTestCarrera(serie(hecha, x))).toBe(false);
    expect(siguientePendienteCarrera(hecha)).toBe(id(s, 0, 1));
    expect(serie(apuntarTiempo(hecha, x, 745), x)).toMatchObject({ estado: 'hecha', tiempo_cs: 745 });
    const test = alternarTestCarrera(apuntarTiempo(s, x, 745), x);
    expect(serie(marcarHechaSinTiempo(test, x), x)).toMatchObject({ tiempo_cs: null, es_test: false });
  });

  it('deshacer la deja pendiente; si era un test, al apuntarla otra vez lo sigue siendo', () => {
    const s = sinHacer();
    const x = id(s, 0, 0);
    const test = alternarTestCarrera(elegirRpeCarrera(apuntarTiempo(s, x, 745), x, 8), x);
    const pendiente = deshacerSerieCarrera(test, x);
    expect(serie(pendiente, x)).toMatchObject({ estado: 'pendiente', tiempo_cs: null, rpe: null, es_test: true });
    expect(serie(apuntarTiempo(pendiente, x, 740), x)).toMatchObject({ tiempo_cs: 740, es_test: true });
    expect(serie(deshacerSerieCarrera(marcarHechaSinTiempo(s, x), x), x)).toEqual(serie(s, x));
  });

  it('la siguiente pendiente puede estar en otro bloque', () => {
    const s = dejarSerieCarrera(del30nov(), id(del30nov(), 2, 0), 'pendiente');
    expect(siguientePendienteCarrera(s)).toBe(id(s, 2, 0));
    expect(siguientePendienteCarrera(del30nov())).toBeNull();
  });

  it('insertar debajo: la recuperación y el calzado de la anterior, y el objetivo de su distancia', () => {
    let s = ponerObjetivos(sinHacer(), bloqueId(sinHacer(), 0), { '60': 760 }, false);
    s = cambiarCalzado(s, id(s, 0, 1), false);
    s = insertarSeriesCarrera(s, bloqueId(s, 0), 2, { distancia_m: 60, vallas: null }, ['a', 'b']);
    expect(bloquesDe(s)[0]!.series.map((x) => x.id).slice(2, 4)).toEqual(['a', 'b']);
    expect(serie(s, 'a')).toMatchObject({ distancia_m: 60, clavos: false, recuperacion_s: 180, objetivo_cs: 760, estado: 'pendiente' });
    s = insertarSeriesCarrera(s, bloqueId(s, 0), 8, { distancia_m: 80, vallas: null }, ['c']);
    expect(serie(s, 'c')).toMatchObject({ distancia_m: 80, clavos: true, objetivo_cs: null });
  });

  it('cambiar la distancia o las vallas quita el objetivo; la misma distancia, no', () => {
    const s = ponerObjetivos(sinHacer(), bloqueId(sinHacer(), 0), { '60': 760 }, false);
    const x = id(s, 0, 0);
    expect(serie(cambiarDistancia(s, x, 80), x)).toMatchObject({ distancia_m: 80, objetivo_cs: null });
    expect(serie(cambiarDistancia(s, x, 60), x).objetivo_cs).toBe(760);
    expect(serie(cambiarVallas(s, x, VALLAS_60), x)).toMatchObject({ vallas: VALLAS_60, objetivo_cs: null });
  });

  it('«Aplicar a las siguientes» llega a los bloques de detrás y no toca las hechas', () => {
    let s = sinHacer();
    s = apuntarTiempo(s, id(s, 0, 2), 752);
    const x = id(s, 0, 1);
    expect(pendientesDetrasDe(s, x)).toHaveLength(7);
    const r = aplicarASiguientes(cambiarCalzado(s, x, false), x, 'calzado');
    expect(seriesCarrera(r).map((q) => q.clavos)).toEqual([true, false, true, false, false, false, false, false, false, false]);
    const conVallas = aplicarASiguientes(cambiarVallas(s, x, VALLAS_60), x, 'vallas');
    expect(seriesCarrera(conVallas).filter((q) => q.vallas !== null)).toHaveLength(8);
    expect(serie(conVallas, id(s, 0, 2)).vallas).toBeNull();
  });

  it('con vallas no puede ser un test, y ponérselas a uno lo quita', () => {
    const x = id(del30nov(), 0, 0);
    const test = alternarTestCarrera(del30nov(), x);
    expect(serie(test, x).es_test).toBe(true);
    const conVallas = cambiarVallas(test, x, VALLAS_60);
    expect(serie(conVallas, x).es_test).toBe(false);
    expect(puedeSerTestCarrera(serie(conVallas, x))).toBe(false);
    expect(serie(alternarTestCarrera(conVallas, x), x).es_test).toBe(false);
    expect(serie(alternarTestCarrera(sinHacer(), x), x).es_test).toBe(false); // sin tiempo
  });

  it('las recuperaciones van de 30 en 30 s, de 0 a 20 min, y las vallas tienen sus límites', () => {
    expect([moverRecuperacion(180, 1), moverRecuperacion(180, -1), moverRecuperacion(0, -1), moverRecuperacion(1200, 1)]).toEqual([210, 150, 0, 1200]);
    expect(moverVallas(VALLAS_60, 'altura_mm', 1).altura_mm).toBe(924);
    expect(moverVallas({ ...VALLAS_60, n: 1 }, 'n', -1).n).toBe(1);
  });
});

describe('descanso después de cada serie', () => {
  it('el de la serie; tras la última del bloque, el del bloque; tras la última del entreno, ninguno', () => {
    const s = del30nov();
    expect([id(s, 0, 0), id(s, 0, 5), id(s, 1, 0), id(s, 2, 0)].map((x) => descansoTras(s, x))).toEqual([180, 300, 180, 0]);
  });
});

describe('de dónde parte lo que se añade', () => {
  const hoy = () => crearBorrador('ses_hoy', Date.UTC(2026, 11, 19, 17), '2026-12-19');

  it('las distancias, el calzado y las vallas de los últimos entrenos', () => {
    const { sesiones } = datosDelEjemplo();
    expect(distanciasUsadas(sesiones, hoy())).toEqual([60, 150, 200, 300]);
    expect(calzadoDePartida(sesiones, hoy())).toBe(true);
    expect(vallasDePartida(sesiones, hoy())).toEqual({ n: 10, altura_mm: 914, separacion_cm: 914 });
    const nov30 = deFecha({ sesiones } as Datos, '2026-11-30');
    const conVallas = cambiarVallas(nov30, id(nov30, 0, 0), VALLAS_60);
    expect(vallasDePartida(sesiones.map((s) => (s === nov30 ? conVallas : s)), hoy())).toEqual(VALLAS_60);
  });

  it('sin ningún entreno: zapatillas y ninguna distancia', () => {
    expect(distanciasUsadas([], hoy())).toEqual([]);
    expect(calzadoDePartida([], hoy())).toBe(false);
  });
});
