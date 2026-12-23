// Migraciones del esquema (sección 13), sobre pruebas/ejemplo_v1.json. Lo que
// el archivo no trae (transición, variantes, un entreno en curso) se añade en
// la propia prueba, cambiando lo imprescindible.
import { es } from '../textos/es';
import { datosIniciales } from './ajustes';
import { ejemploV1 } from './ayuda-pruebas';
import { crearPredefinido, PREDEFINIDOS } from './catalogo';
import { leerCopia } from './copia';
import { esBorradorDeV2, migrarCopia, type CopiaSinTipo } from './migraciones';
import { recalcularPR } from './pr';
import { seriesDeSesion } from './series';
import type { Datos, Sesion } from './tipos';
import { validarCopia } from './validacion';
import demo from '../../pruebas/demo_corta.json';

type Obj = Record<string, unknown>;

const ejercicios = (copia: CopiaSinTipo) => copia.ejercicios as Obj[];
const ejercicio = (copia: CopiaSinTipo, id: string) => ejercicios(copia).find((e) => e.id === id)!;
/** La validación es la de la última versión: una copia de una intermedia se acaba de migrar antes de validarla. */
function erroresAlDia(copia: CopiaSinTipo) {
  const r = migrarCopia(copia);
  if (!r.ok) throw new Error(r.error);
  return validarCopia(r.copia);
}
/** Los ejercicios de una sección en todas las sesiones de la copia. */
const deSeccion = (copia: CopiaSinTipo, tipo: string) =>
  (copia.sesiones as Obj[]).flatMap((s) => (s.secciones as Obj[]).filter((sec) => sec.tipo === tipo).flatMap((sec) => sec.ejercicios as Obj[]));

describe('de la v2 a la v3', () => {
  it('los datos no cambian: solo sube la versión. Es igual que pruebas/ejemplo_v3.json', async () => {
    const v2 = aV2(ejemploV1());
    const r = migrarCopia(v2, 3);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toEqual({ ...v2, version_esquema: 3, ajustes: { ...(v2.ajustes as Obj), version_esquema: 3 } });
    expect(erroresAlDia(r.copia)).toEqual([]);
    await expect(JSON.stringify(r.copia, null, 1)).toMatchFileSnapshot('../../pruebas/ejemplo_v3.json');
  });
});

describe('de la v3 a la v4', () => {
  const v3 = () => {
    const r = migrarCopia(ejemploV1(), 3);
    if (!r.ok) throw new Error(r.error);
    return r.copia;
  };

  it('las marcas de saltos verticales llevan los apoyos: los de su serie o, escritas a mano, los del ejercicio', () => {
    const antes = v3();
    const altura = deSeccion(antes, 'vert')[0]!;
    const serie = (altura.series as Obj[]).find((s) => s.estado === 'salvado')!;
    serie.apoyos = 5;
    const [una] = antes.referencias as Obj[];
    const marca = (id: string, cambios: Obj): Obj => ({ ...una, id, seccion: 'vert', metodo: 'manual', reps_test: null, serie_id: null, valor: serie.altura_cm, ...cambios });
    const otras = antes.referencias as Obj[];
    const nuevas = [
      marca('ref_test', { clave: 'pre:salto-altura|1', metodo: 'real', serie_id: serie.id }),
      marca('ref_a_mano', { clave: 'pre:salto-altura|0' }),
    ];
    const r = migrarCopia({ ...antes, referencias: [...otras, ...nuevas] }, 4);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia.referencias).toEqual([...otras, { ...nuevas[0], clave: 'pre:salto-altura|5|1' }, { ...nuevas[1], clave: 'pre:salto-altura|9|0' }]);
    expect(erroresAlDia(r.copia)).toEqual([]);
  });

  it('lo demás no cambia. Es igual que pruebas/ejemplo_v4.json', async () => {
    const antes = v3();
    const r = migrarCopia(antes, 4);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toEqual({ ...antes, version_esquema: 4, ajustes: { ...(antes.ajustes as Obj), version_esquema: 4 } });
    expect(erroresAlDia(r.copia)).toEqual([]);
    await expect(JSON.stringify(r.copia, null, 1)).toMatchFileSnapshot('../../pruebas/ejemplo_v4.json');
  });
});

describe('de la v4 a la v5', () => {
  const v4 = () => {
    const r = migrarCopia(ejemploV1(), 4);
    if (!r.ok) throw new Error(r.error);
    return r.copia;
  };
  const aV5 = (copia: CopiaSinTipo) => {
    const r = migrarCopia(copia, 5);
    if (!r.ok) throw new Error(r.error);
    expect(erroresAlDia(r.copia)).toEqual([]);
    return r.copia;
  };

  it('los lanzamientos predefinidos suman los pesos oficiales que faltaban, como en el catálogo', () => {
    const antes = v4();
    const viejos: Record<string, number[]> = { 'pre:lanz-peso': [4000, 5000, 6000, 7260], 'pre:disco': [1000, 1500, 1750, 2000], 'pre:martillo': [4000, 5000, 6000, 7260], 'pre:jabalina': [600, 700, 800] };
    const lanz = PREDEFINIDOS.filter((p) => p.tipo === 'lanzamiento').map((p) => ({ ...crearPredefinido(p, 0), pesos_g: viejos[p.id] ?? p.pesos_g! }));
    antes.ejercicios = [...ejercicios(antes).filter((e) => e.tipo !== 'lanzamiento'), ...lanz];
    const despues = aV5(antes);
    for (const p of PREDEFINIDOS.filter((x) => x.tipo === 'lanzamiento')) {
      expect(ejercicio(despues, p.id)).toMatchObject({ pesos_g: p.pesos_g, peso_defecto_g: p.peso_defecto_g, actualizado_en: 0 });
    }
  });

  it('respeta lo que hizo el usuario: los pesos que añadió o quitó, y sus propios lanzamientos', () => {
    const antes = v4();
    const peso = ejercicio(antes, 'pre:lanz-peso');
    Object.assign(peso, { pesos_g: [3000, 4000, 6250, 7260], peso_defecto_g: 6250 }); // sin 5 ni 6 kg, y con dos suyos
    ejercicios(antes).push({ ...peso, id: 'usr:bola', nombre: 'Bola', predefinido: false, pesos_g: [4000], peso_defecto_g: 4000 });
    const despues = aV5(antes);
    expect(ejercicio(despues, 'pre:lanz-peso')).toMatchObject({ pesos_g: [2000, 3000, 4000, 6250, 7260], peso_defecto_g: 6250 });
    expect(ejercicio(despues, 'usr:bola').pesos_g).toEqual([4000]);
  });

  it('lo demás no cambia. Es igual que pruebas/ejemplo_v5.json', async () => {
    const antes = v4();
    const despues = aV5(antes);
    const sinPesos = (c: CopiaSinTipo) => ({ ...c, ejercicios: ejercicios(c).map(({ pesos_g: _, ...e }) => e) });
    expect(sinPesos(despues)).toEqual({ ...sinPesos(antes), version_esquema: 5, ajustes: { ...(antes.ajustes as Obj), version_esquema: 5 } });
    await expect(JSON.stringify(despues, null, 1)).toMatchFileSnapshot('../../pruebas/ejemplo_v5.json');
  });
});

describe('de la v5 a la v6', () => {
  const TEST_125 = 'ser_f38b2ffc-80a4-df5a-51c9-bc701e7ea419'; // demo_corta: sentadilla 1 × 125 del 9 dic
  const migrada = (copia: CopiaSinTipo, hasta: number) => {
    const r = migrarCopia(copia, hasta);
    if (!r.ok) throw new Error(r.error);
    return r.copia;
  };
  /** La demo en la v5, con cambios en el test, en su marca y en el entreno. */
  function demoV5({ serie = {}, marca = {}, entreno = {} }: { serie?: Obj; marca?: Obj; entreno?: Obj } = {}) {
    const v5 = migrada(structuredClone(demo) as CopiaSinTipo, 5);
    const sesion = (v5.sesiones as Obj[]).find((s) => s.fecha === '2026-12-09')!;
    Object.assign(sesion, entreno);
    Object.assign(deSeccion(v5, 'gym').flatMap((e) => e.series as Obj[]).find((s) => s.id === TEST_125)!, serie);
    Object.assign((v5.referencias as Obj[]).find((r) => r.serie_id === TEST_125)!, marca);
    return v5;
  }
  function aV6(v5: CopiaSinTipo) {
    const v6 = migrada(v5, 6);
    expect(validarCopia(v6)).toEqual([]);
    const marca = (v6.referencias as Obj[]).find((r) => r.id === 'ref_sentadilla_dic')!;
    return { v6, marca, entreno: (v6.sesiones as Obj[]).find((s) => s.fecha === '2026-12-09')! };
  }

  it('el ejercicio es un test si alguna de sus series lo era; el RIR, sin apuntar', () => {
    const { v6 } = aV6(demoV5());
    for (const ej of deSeccion(v6, 'gym')) {
      const series = ej.series as Obj[];
      expect(ej.es_test).toBe(series.some((s) => s.id === TEST_125));
      for (const s of series) expect(s.rir).toBeNull();
    }
    for (const tipo of ['carrera', 'horiz', 'vert', 'lanz']) expect(deSeccion(v6, tipo).some((e) => 'es_test' in e)).toBe(false);
  });

  it('un entreno con un test de gimnasio pasa a ser un día de test; los demás no cambian', () => {
    const v5 = demoV5({ entreno: { es_dia_test: false } });
    const { v6, entreno } = aV6(v5);
    expect(entreno.es_dia_test).toBe(true);
    const otros = (c: CopiaSinTipo) => (c.sesiones as Obj[]).filter((s) => s.fecha !== '2026-12-09').map((s) => s.es_dia_test);
    expect(otros(v6)).toEqual(otros(v5));
  });

  it('la marca de una serie toma sus kg y sus reps, y su elección cuenta desde el test', () => {
    const { marca } = aV6(demoV5({ serie: { kg: 110, reps: 3 }, marca: { valor: 121, metodo: 'epley', reps_test: 3 } }));
    expect(marca).toMatchObject({
      valor: 121,
      metodo: 'epley',
      test_gym: { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: null } },
      elecciones: [{ metodo: 'epley', desde_ms: null }],
    });
  });

  it('una estimada que perdió su serie recupera el peso exacto', () => {
    for (const [kg, reps, valor] of [[95, 5, 110.75], [102.5, 8, 129.75], [41.25, 12, 57.75], [120, 1, 120]] as const) {
      const { marca } = aV6(demoV5({ marca: { serie_id: null, metodo: 'epley', valor, reps_test: reps } }));
      expect(marca, `${reps} × ${kg}`).toMatchObject({ valor, test_gym: { real: { kg, reps }, estimado: { kg, reps, rir: null } } });
    }
  });

  it('si los datos no cuadran con su valor, se queda solo con el valor', () => {
    const { marca } = aV6(demoV5({ marca: { serie_id: null, metodo: 'epley', valor: 110.5, reps_test: null } }));
    expect(marca).toMatchObject({ valor: 110.5, metodo: 'epley', test_gym: null, elecciones: [] });
  });

  it('una serie que ya no da el valor de su marca no lo cambia', () => {
    const { marca } = aV6(demoV5({ marca: { valor: 130 } })); // la serie es de 125
    expect(marca).toMatchObject({ valor: 130, test_gym: { real: { kg: 130, reps: 1 } } });
  });

  it('en calistenia no hay estimado, salvo en las que ya se guardaron con él', () => {
    const enDominadas = (marca: Obj) => {
      const v5 = demoV5({ marca: { serie_id: null, clave: 'pre:dominadas', reps_test: 5, ...marca } });
      if (!ejercicio(v5, 'pre:dominadas')) ejercicios(v5).push(crearPredefinido(PREDEFINIDOS.find((p) => p.id === 'pre:dominadas')!, 0) as unknown as Obj);
      return aV6(v5).marca.test_gym;
    };
    expect(enDominadas({ metodo: 'real', valor: 20 })).toEqual({ real: { kg: 20, reps: 5 }, estimado: null });
    expect(enDominadas({ metodo: 'epley', valor: 23.25 })).toEqual({ real: { kg: 20, reps: 5 }, estimado: { kg: 20, reps: 5, rir: null } });
  });

  it('dos tests del mismo ejercicio en un entreno se quedan como están, cada marca con su serie', () => {
    const v5 = demoV5();
    const sentadilla = deSeccion(v5, 'gym').find((e) => (e.series as Obj[]).some((s) => s.id === TEST_125))!;
    const otra = (sentadilla.series as Obj[]).find((s) => s.id !== TEST_125 && s.estado === 'hecha')!;
    Object.assign(otra, { es_test: true, kg: 100, reps: 5 });
    const [primera] = (v5.referencias as Obj[]).filter((r) => r.serie_id === TEST_125);
    (v5.referencias as Obj[]).push({ ...primera, id: 'ref_otra', serie_id: otra.id, metodo: 'epley', valor: 116.75, reps_test: 5 });
    const { v6, marca } = aV6(v5);
    expect([marca, (v6.referencias as Obj[]).at(-1)!].map((r) => [r.valor, r.test_gym])).toEqual([
      [125, { real: { kg: 125, reps: 1 }, estimado: { kg: 125, reps: 1, rir: null } }],
      [116.75, { real: { kg: 100, reps: 5 }, estimado: { kg: 100, reps: 5, rir: null } }],
    ]);
  });

  it('las marcas a mano y las de las demás secciones no llevan nada de esto', () => {
    const { v6 } = aV6(demoV5({ marca: { metodo: 'manual', serie_id: null, reps_test: null } }));
    const sinTest = (v6.referencias as Obj[]).filter((r) => r.metodo === 'manual' || r.seccion !== 'gym');
    expect(sinTest).toHaveLength(2);
    for (const r of sinTest) expect(r).toMatchObject({ test_gym: null, elecciones: [] });
  });

  it('en los dos archivos de ejemplo no cambia ningún PR', () => {
    for (const v5 of [demoV5(), migrada(ejemploV1(), 5)]) {
      const pr = (c: CopiaSinTipo) => (c.sesiones as unknown as Sesion[]).flatMap((s) => seriesDeSesion(s).filter((x) => x.serie.pr).map((x) => x.serie.id));
      const v6 = migrada(v5, 6) as unknown as Datos;
      expect(pr(recalcularPR(v6) as unknown as CopiaSinTipo)).toEqual(pr(v5));
    }
  });

  it('lo demás no cambia. Es igual que pruebas/ejemplo_v6.json', async () => {
    const v5 = migrada(ejemploV1(), 5);
    const v6 = migrada(v5, 6);
    expect(validarCopia(v6)).toEqual([]);
    const sinLoNuevo = JSON.parse(JSON.stringify(v6, (k, v: unknown) => (['rir', 'test_gym', 'elecciones'].includes(k) ? undefined : v))) as CopiaSinTipo;
    for (const ej of deSeccion(sinLoNuevo, 'gym')) delete ej.es_test;
    expect(sinLoNuevo).toEqual({ ...v5, version_esquema: 6, ajustes: { ...(v5.ajustes as Obj), version_esquema: 6 } });
    await expect(JSON.stringify(v6, null, 1)).toMatchFileSnapshot('../../pruebas/ejemplo_v6.json');
  });
});

function aV2(copia: CopiaSinTipo): CopiaSinTipo {
  const r = migrarCopia(copia, 2);
  if (!r.ok) throw new Error(r.error);
  return r.copia;
}

describe('migrar paso a paso', () => {
  it('una copia que ya está en la versión pedida no cambia', () => {
    expect(migrarCopia(ejemploV1(), 1)).toEqual({ ok: true, copia: ejemploV1(), desde: 1 });
  });

  it('aplica las migraciones en orden, sube la versión y no toca la copia original', () => {
    const original = ejemploV1();
    const migraciones = {
      1: (c: CopiaSinTipo) => ({ ...c, paso_1: true }),
      2: (c: CopiaSinTipo) => ({ ...c, paso_2: c.paso_1 === true }),
    };
    const r = migrarCopia(original, 3, migraciones);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toMatchObject({ version_esquema: 3, paso_1: true, paso_2: true, ajustes: { version_esquema: 3 } });
    expect(original).toEqual(ejemploV1());
  });

  it('avisa si falta una migración o si la copia es más nueva', () => {
    expect(migrarCopia(ejemploV1(), 3, { 1: (c) => c })).toEqual({ ok: false, error: es.importar.faltaMigracion(2) });
    expect(migrarCopia({ ...ejemploV1(), version_esquema: 5 }, 2)).toEqual({ ok: false, error: es.importar.versionMasNueva(5, 2) });
  });
});

describe('de la v1 a la v2', () => {
  it('ejemplo_v1.json migrado es válido y es igual que pruebas/ejemplo_v2.json', async () => {
    const copia = aV2(ejemploV1());
    expect(erroresAlDia(copia)).toEqual([]);
    // Si la migración cambia a propósito, el archivo se regenera con: npx vitest run -u src/dominio/migraciones.test.ts
    await expect(JSON.stringify(copia, null, 1)).toMatchFileSnapshot('../../pruebas/ejemplo_v2.json');
  });

  /** Los 7 de gimnasio tal como los creaba la app con el esquema v1. */
  const GYM_V1 = [
    ['pre:sentadilla', 'Sentadilla', 'principal', 'empuje', 'inferior', 'peso_libre', 180],
    ['pre:press-banca', 'Press banca', 'principal', 'empuje', 'superior', 'peso_libre', 180],
    ['pre:peso-muerto', 'Peso muerto', 'principal', 'traccion', 'inferior', 'peso_libre', 180],
    ['pre:peso-muerto-rumano', 'Peso muerto rumano', 'complementario', 'traccion', 'inferior', 'peso_libre', 120],
    ['pre:remo-sentado', 'Remo sentado', 'complementario', 'traccion', 'superior', 'maquina', 90],
    ['pre:dominadas', 'Dominadas', 'complementario', 'traccion', 'superior', 'calistenia', 90],
    ['pre:saltos-cajon', 'Saltos al cajón', 'transicion', 'empuje', 'inferior', 'calistenia', 60],
  ] as const;
  const CREADO = 1796000000000;

  /** El ejemplo con el catálogo entero de la v1 (el archivo solo trae 8 de los 21 que había). */
  function conCatalogoV1(): CopiaSinTipo {
    const gym = GYM_V1.map(([id, nombre, rol, patron, zona, modalidad, descanso_s]) => ({
      id, nombre, tipo: 'gym', descanso_s, rol, patron, zona, modalidad,
      predefinido: true, archivado: false, base_id: null, creado_en: CREADO, actualizado_en: CREADO,
    }));
    const resto = PREDEFINIDOS.filter((p) => p.tipo !== 'gym').map((p) => crearPredefinido(p, CREADO)); // estos no cambian
    return { ...ejemploV1(), ejercicios: [...gym, ...resto] };
  }

  it('un catálogo de la v1 sin tocar queda igual que el de una instalación nueva', () => {
    const porId = (lista: Obj[]) => new Map(lista.map((e) => [e.id, e]));
    const v1 = conCatalogoV1();
    const estaban = new Set(ejercicios(v1).map((e) => e.id));
    const nuevos = (datosIniciales(CREADO).ejercicios as unknown as Obj[]).filter((e) => estaban.has(e.id));
    expect(nuevos).toHaveLength(21);
    expect(porId(ejercicios(aV2(v1)))).toEqual(porId(nuevos));
  });

  it('quita patrón, zona y rol; pone tipo_gym en gimnasio y rm_propio solo en los que llevan carga', () => {
    const copia = aV2(conCatalogoV1());
    for (const e of ejercicios(copia)) {
      expect(['patron', 'zona', 'rol', 'rm_de_id'].some((c) => c in e), String(e.id)).toBe(false);
      expect('tipo_gym' in e, String(e.id)).toBe(e.tipo === 'gym');
      expect('rm_propio' in e, String(e.id)).toBe(e.tipo_gym === 'carga');
    }
    expect(ejercicio(copia, 'pre:press-banca')).toMatchObject({ tipo_gym: 'carga', rm_propio: false }); // era principal
    expect(ejercicio(copia, 'pre:remo-sentado')).toMatchObject({ tipo_gym: 'carga', rm_propio: false }); // era complementario
    expect(ejercicio(copia, 'pre:saltos-cajon').tipo_gym).toBe('transicion');
  });

  it('una variante del usuario sigue calculando sobre su propio RM; una sin base no usa el campo', () => {
    const v1 = conCatalogoV1();
    const mia = (id: string, cambios: Obj) => ({ ...ejercicio(v1, 'pre:sentadilla'), id, nombre: id, predefinido: false, ...cambios });
    ejercicios(v1).push(
      mia('usr:pausa', { base_id: 'pre:sentadilla' }),
      mia('usr:suelta', {}),
      mia('usr:salto', { base_id: 'pre:saltos-cajon', rol: 'transicion' }),
      mia('usr:rumano-deficit', { base_id: 'pre:peso-muerto-rumano' }),
    );
    const copia = aV2(v1);
    expect(ejercicio(copia, 'usr:pausa').rm_propio).toBe(true);
    expect(ejercicio(copia, 'usr:suelta').rm_propio).toBe(false);
    expect('rm_propio' in ejercicio(copia, 'usr:salto')).toBe(false);
    // El rumano ya es una variante: las suyas pasan a colgar del peso muerto.
    expect(ejercicio(copia, 'usr:rumano-deficit')).toMatchObject({ base_id: 'pre:peso-muerto', rm_propio: true });
    expect(erroresAlDia(copia)).toEqual([]);
  });

  it('el borrador del esquema 2 (con rol y rm_de_id) se pone al día sin perder de qué RM salían los %', () => {
    const borrador = aV2(conCatalogoV1());
    const roles: Record<string, string> = Object.fromEntries(GYM_V1.map(([id, , rol]) => [id, rol]));
    for (const e of ejercicios(borrador)) {
      if (e.tipo !== 'gym') continue;
      delete e.tipo_gym;
      delete e.rm_propio;
      Object.assign(e, { rol: roles[String(e.id)], base_id: null, ...(roles[String(e.id)] === 'transicion' ? {} : { rm_de_id: null }) });
    }
    const mia = (id: string, cambios: Obj) => ({ ...ejercicio(borrador, 'pre:sentadilla'), id, nombre: id, predefinido: false, base_id: 'pre:sentadilla', ...cambios });
    ejercicios(borrador).push(mia('usr:con-base', { rm_de_id: 'pre:sentadilla' }), mia('usr:propio', {}));
    const rumano = deSeccion(borrador, 'gym')[1]!;
    rumano.rm_de_id = 'pre:sentadilla'; // ese entreno se calculó con el RM de la sentadilla

    expect(esBorradorDeV2(borrador)).toBe(true);
    const copia = aV2(borrador);
    expect(esBorradorDeV2(copia)).toBe(false);
    expect(erroresAlDia(copia)).toEqual([]);
    expect([ejercicio(copia, 'usr:con-base').rm_propio, ejercicio(copia, 'usr:propio').rm_propio]).toEqual([false, true]);
    expect(ejercicio(copia, 'pre:peso-muerto-rumano')).toMatchObject({ base_id: 'pre:peso-muerto', rm_propio: false, descanso_s: 180 });
    expect(deSeccion(copia, 'gym')[1]!.rm_de_id).toBe('pre:sentadilla');
    expect(aV2(copia)).toEqual(copia); // y ya no cambia más
  });

  it('los ajustes pierden los objetivos por distancia, también los del borrador del esquema 2', () => {
    const v1 = ejemploV1();
    expect(v1.ajustes).toHaveProperty('objetivos_distancia_cs');
    const copia = aV2(v1);
    const { objetivos_distancia_cs, ...resto } = v1.ajustes as Obj;
    expect(copia.ajustes).toEqual({ ...resto, version_esquema: 2 });
    const borrador = { ...copia, ajustes: { ...(copia.ajustes as Obj), objetivos_distancia_cs } };
    expect([esBorradorDeV2(borrador), esBorradorDeV2(copia)]).toEqual([true, false]);
    expect(aV2(borrador)).toEqual(copia);
    expect(datosIniciales(CREADO).ajustes).not.toHaveProperty('objetivos_distancia_cs');
  });

  it('respeta lo que el usuario había cambiado: descansos y nombre', () => {
    const v1 = conCatalogoV1();
    ejercicio(v1, 'pre:dominadas').descanso_s = 150;
    ejercicio(v1, 'pre:sentadilla').nombre = 'Sentadilla trasera';
    const copia = aV2(v1);
    expect(ejercicio(copia, 'pre:dominadas').descanso_s).toBe(150);
    expect(ejercicio(copia, 'pre:peso-muerto-rumano').descanso_s).toBe(180); // este no lo había tocado
    expect(ejercicio(copia, 'pre:remo-sentado').descanso_s).toBe(120);
    expect(ejercicio(copia, 'pre:sentadilla').nombre).toBe('Sentadilla trasera');
  });

  it('no renombra la sentadilla si el usuario ya tiene otra con ese nombre: habría dos iguales', () => {
    const v1 = ejemploV1();
    ejercicios(v1).push({ ...ejercicio(v1, 'pre:sentadilla'), id: 'usr:s90', nombre: 'sentadilla a 90º', predefinido: false });
    const copia = aV2(v1);
    expect(ejercicio(copia, 'pre:sentadilla').nombre).toBe('Sentadilla');
    expect(erroresAlDia(copia)).toEqual([]);
  });

  it('una variante de una variante pasa a colgar de la base; si dan vueltas, quedan sueltas', () => {
    const v1 = ejemploV1();
    const longitud = ejercicio(v1, 'pre:salto-longitud');
    const variante = (id: string, base_id: string) => ({ ...longitud, id, nombre: id, base_id, predefinido: false });
    ejercicios(v1).push(
      variante('usr:plataforma', 'pre:salto-longitud'),
      variante('usr:plataforma-alta', 'usr:plataforma'),
      variante('usr:a', 'usr:b'),
      variante('usr:b', 'usr:a'),
    );
    const copia = aV2(v1);
    expect(['usr:plataforma', 'usr:plataforma-alta', 'usr:a', 'usr:b'].map((id) => ejercicio(copia, id).base_id)).toEqual([
      'pre:salto-longitud',
      'pre:salto-longitud',
      null,
      null,
    ]);
    expect(erroresAlDia(copia)).toEqual([]);
  });

  it('en las sesiones, cada ejercicio de gimnasio usa su propio RM, también en el entreno en curso', () => {
    const v1 = ejemploV1();
    Object.assign((v1.sesiones as Obj[])[5]!, { estado: 'borrador', fin_ms: null, duracion_s: null });
    const copia = aV2(v1);
    const gym = deSeccion(copia, 'gym');
    expect(gym.map((ej) => ej.ejercicio_id)).toEqual([
      'pre:sentadilla', 'pre:peso-muerto-rumano', // 24-nov
      'pre:press-banca', // 26-nov
      'pre:sentadilla', 'pre:peso-muerto-rumano', // 1-dic, en curso
    ]);
    for (const ej of gym) expect(ej.rm_de_id).toBe(ej.ejercicio_id);
    for (const tipo of ['carrera', 'horiz', 'vert', 'lanz']) expect(deSeccion(copia, tipo).some((ej) => 'rm_de_id' in ej)).toBe(false);
    expect(gym[0]!.nombre).toBe('Sentadilla'); // el entreno conserva el nombre con el que se hizo (principio 7)
  });

  it('no toca actualizado_en: una copia vieja recién migrada no debe ganar a los datos de ahora', () => {
    const fechas = (copia: CopiaSinTipo) => [...ejercicios(copia), ...(copia.sesiones as Obj[]), ...(copia.referencias as Obj[])].map((r) => r.actualizado_en);
    expect(fechas(aV2(ejemploV1()))).toEqual(fechas(ejemploV1()));
  });

  it('una copia v1 estropeada da sus errores, no rompe la migración', () => {
    const v1 = ejemploV1();
    Object.assign(v1, { ejercicios: null, sesiones: [null, { secciones: [{ tipo: 'gym', ejercicios: 'nada' }] }] });
    const r = leerCopia(JSON.stringify(v1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.map((e) => e.ruta)).toEqual(expect.arrayContaining(['ejercicios', 'sesiones[0]', 'sesiones[1].secciones[0].ejercicios']));
  });
});
