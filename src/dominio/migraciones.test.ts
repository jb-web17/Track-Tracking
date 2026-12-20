// Migraciones del esquema (sección 13), sobre pruebas/ejemplo_v1.json. Lo que
// el archivo no trae (transición, variantes, un entreno en curso) se añade en
// la propia prueba, cambiando lo imprescindible.
import { es } from '../textos/es';
import { datosIniciales } from './ajustes';
import { ejemploV1 } from './ayuda-pruebas';
import { crearPredefinido, PREDEFINIDOS } from './catalogo';
import { leerCopia } from './copia';
import { esBorradorDeV2, migrarCopia, type CopiaSinTipo } from './migraciones';
import { validarCopia } from './validacion';

type Obj = Record<string, unknown>;

const ejercicios = (copia: CopiaSinTipo) => copia.ejercicios as Obj[];
const ejercicio = (copia: CopiaSinTipo, id: string) => ejercicios(copia).find((e) => e.id === id)!;
/** Los ejercicios de una sección en todas las sesiones de la copia. */
const deSeccion = (copia: CopiaSinTipo, tipo: string) =>
  (copia.sesiones as Obj[]).flatMap((s) => (s.secciones as Obj[]).filter((sec) => sec.tipo === tipo).flatMap((sec) => sec.ejercicios as Obj[]));

describe('de la v2 a la v3', () => {
  it('los datos no cambian: solo sube la versión. Es igual que pruebas/ejemplo_v3.json', async () => {
    const v2 = aV2(ejemploV1());
    const r = migrarCopia(v2, 3);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toEqual({ ...v2, version_esquema: 3, ajustes: { ...(v2.ajustes as Obj), version_esquema: 3 } });
    expect(validarCopia(r.copia)).toEqual([]);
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
    expect(validarCopia(r.copia)).toEqual([]);
  });

  it('lo demás no cambia. Es igual que pruebas/ejemplo_v4.json', async () => {
    const antes = v3();
    const r = migrarCopia(antes, 4);
    if (!r.ok) throw new Error(r.error);
    expect(r.copia).toEqual({ ...antes, version_esquema: 4, ajustes: { ...(antes.ajustes as Obj), version_esquema: 4 } });
    expect(validarCopia(r.copia)).toEqual([]);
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
    expect(validarCopia(r.copia)).toEqual([]);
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
    expect(validarCopia(copia)).toEqual([]);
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
    expect(validarCopia(copia)).toEqual([]);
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
    expect(validarCopia(copia)).toEqual([]);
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
    expect(validarCopia(copia)).toEqual([]);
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
    expect(validarCopia(copia)).toEqual([]);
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
