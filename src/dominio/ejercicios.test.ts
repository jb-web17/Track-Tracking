import { datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import {
  anadirPeso,
  baseDe,
  buscarParecido,
  cambiarNombre,
  crearEjercicio,
  elegirArtefacto,
  elegirTipo,
  esPesoValido,
  FORMULARIO_VACIO,
  loQueFalta,
  moverApoyos,
  moverDescanso,
  partirDe,
  quitarPeso,
  seHaUsado,
  type FormularioEjercicio,
  type TipoCreable,
} from './ejercicios';
import { leerPesoArtefacto } from './formato';
import { anadirEjercicios, crearBorrador } from './sesion';
import type { Ejercicio } from './tipos';
import { validarDatos } from './validacion';

const AHORA = 1796300000000;

/** El catálogo del ejemplo, con los predefinidos que le faltan, como al importarlo. */
const catalogo = (): Ejercicio[] => completarPredefinidos(datosDelEjemplo().ejercicios, AHORA);
const de = (lista: readonly Ejercicio[], id: string): Ejercicio => lista.find((e) => e.id === id)!;

/** El formulario con ese nombre y ese tipo, y los valores de partida del tipo. */
const formulario = (nombre: string, tipo: TipoCreable): FormularioEjercicio => elegirTipo(cambiarNombre(FORMULARIO_VACIO, nombre), tipo);
const crear = (f: FormularioEjercicio): Ejercicio => crearEjercicio(f, 'usr:nuevo', AHORA)!;

/** Los datos del ejemplo con ese ejercicio nuevo: lo que se guardaría. */
const errores = (e: Ejercicio, ejercicios = catalogo()) => validarDatos({ ...datosDelEjemplo(), ejercicios: [...ejercicios, e] });

/** Lo que es de cada registro, no del tipo de ejercicio. */
const COMUN = { id: 'usr:nuevo', creado_en: AHORA, actualizado_en: AHORA, predefinido: false, archivado: false, base_id: null };

describe('nombres que chocan con el catálogo', () => {
  const resumen = (nombre: string, ejercicios = catalogo()) => {
    const p = buscarParecido(nombre, ejercicios);
    return p ? [p.grado, p.ejercicio.nombre] : null;
  };

  it('igual: sin contar mayúsculas, acentos, signos ni espacios', () => {
    expect(resumen('Press  BANCA')).toEqual(['igual', 'Press banca']);
    expect(resumen('pértiga')).toEqual(['igual', 'Pértiga']);
    expect(resumen('SERIES Y RODAJES')).toEqual(['igual', 'Series y rodajes']);
  });

  it('igual: las mismas palabras, sin contar «de», «a», «salto»…, en cualquier orden', () => {
    expect(resumen('longitud')).toEqual(['igual', 'Salto de longitud']);
    expect(resumen('banca press')).toEqual(['igual', 'Press banca']);
    expect(resumen('Salto a pies juntos')).toEqual(['igual', 'Pies juntos']);
  });

  it('en gimnasio, «salto» sí distingue un ejercicio de otro', () => {
    expect(resumen('Sentadilla con saltos')).toEqual(['igual', 'Sentadilla con salto']);
    expect(resumen('Vertical')).toEqual(['parecido', 'Salto vertical']);
  });

  it('igual: en singular o en plural', () => {
    expect(resumen('Zancadas')).toEqual(['igual', 'Zancada']);
    expect(resumen('Dominada')).toEqual(['igual', 'Dominadas']);
  });

  it('parecido: todas las palabras del más corto están en el otro', () => {
    expect(resumen('Press banca con pausa')).toEqual(['parecido', 'Press banca']);
    expect(resumen('Sentadilla')).toEqual(['parecido', 'Sentadilla a 90°']); // a igual distancia, la base antes que una variante
    expect(resumen('Longitud con plataforma 10 cm')).toEqual(['parecido', 'Salto de longitud']);
  });

  it('de varios parecidos, el más cercano', () => {
    expect(resumen('Peso muerto')).toEqual(['igual', 'Peso muerto']);
    expect(resumen('Peso muerto rumano con mancuernas')).toEqual(['parecido', 'Peso muerto rumano']); // no «Peso muerto»
    expect(resumen('Press banca inclinado')).toEqual(['parecido', 'Press banca']); // y no «Press inclinado», que es variante
  });

  it('nada en común, o menos de 3 letras: sin aviso', () => {
    expect(resumen('Comba')).toBeNull();
    expect(resumen('Sentadilla isométrica')).toBeNull(); // comparten «sentadilla», pero no «90»
    expect(resumen('pr')).toBeNull();
    expect(resumen('  ')).toBeNull();
  });

  it('un archivado con el mismo nombre impide crearlo, pero no se propone como parecido', () => {
    const ejercicios = catalogo();
    de(ejercicios, 'pre:press-banca').archivado = true;
    expect(resumen('press banca', ejercicios)).toEqual(['igual', 'Press banca']);
    expect(resumen('Press banca con pausa', ejercicios)).toBeNull();
  });

  it('al partir de un ejercicio, no avisa de que se parece a ese: ya se sabe', () => {
    const ejercicios = catalogo();
    const banca = de(ejercicios, 'pre:press-banca');
    expect(buscarParecido('Press banca con pausa', ejercicios, banca)).toBeNull();
    expect(buscarParecido('Press banca', ejercicios, banca)).toMatchObject({ grado: 'igual' }); // sin cambiar el nombre no se puede
    expect(buscarParecido('Sentadilla', ejercicios, banca)).toMatchObject({ grado: 'parecido' }); // con los demás, sí avisa
  });
});

describe('crear un ejercicio de cada tipo (4.2)', () => {
  it('gimnasio: con carga, peso libre y 2:00 de partida', () => {
    const e = crear(formulario('  Press   Svend ', 'gym'));
    expect(e).toEqual({ ...COMUN, nombre: 'Press Svend', tipo: 'gym', descanso_s: 120, tipo_gym: 'carga', modalidad: 'peso_libre', rm_propio: false });
    expect(errores(e)).toEqual([]);
  });

  it('gimnasio: en transición no se guarda «% sobre el RM de»', () => {
    const transicion = crear({ ...formulario('Comba', 'gym'), tipo_gym: 'transicion', rm_propio: true });
    expect('rm_propio' in transicion).toBe(false);
    expect(errores(transicion)).toEqual([]);
  });

  it('saltos horizontales: apoyos (en multisaltos, el número de saltos; sin carrera, 0)', () => {
    const conCarrera = crear(formulario('Longitud desde tabla', 'salto_carrera'));
    expect(conCarrera).toEqual({ ...COMUN, nombre: 'Longitud desde tabla', tipo: 'salto_carrera', descanso_s: 180, apoyos_defecto: 12 });
    const sinCarrera = crear(formulario('Triple sin impulso', 'salto_sin_carrera'));
    expect(sinCarrera).toEqual({ ...COMUN, nombre: 'Triple sin impulso', tipo: 'salto_sin_carrera', descanso_s: 120, apoyos_defecto: 0 });
    const multi = crear(formulario('Quíntuple', 'multisaltos'));
    expect(multi).toEqual({ ...COMUN, nombre: 'Quíntuple', tipo: 'multisaltos', descanso_s: 180, apoyos_defecto: 5 });
    for (const e of [conCarrera, sinCarrera, multi]) expect(errores(e)).toEqual([]);
  });

  it('saltos verticales: además, la altura inicial y el paso (altura 1,70 m y 5 cm; pértiga 3,40 m y 10 cm)', () => {
    const altura = crear(formulario('Tijera', 'salto_altura'));
    expect(altura).toEqual({ ...COMUN, nombre: 'Tijera', tipo: 'salto_altura', descanso_s: 180, apoyos_defecto: 9, altura_inicial_cm: 170, paso_cm: 5 });
    const pertiga = crear(formulario('Garrocha', 'pertiga'));
    expect(pertiga).toEqual({ ...COMUN, nombre: 'Garrocha', tipo: 'pertiga', descanso_s: 240, apoyos_defecto: 14, altura_inicial_cm: 340, paso_cm: 10 });
    for (const e of [altura, pertiga]) expect(errores(e)).toEqual([]);
  });

  it('lanzamientos: pesos, peso de partida, gesto y el paso del artefacto elegido', () => {
    const f = formulario('Kettlebell de espaldas', 'lanzamiento');
    const e = crear(f);
    expect(e).toEqual({
      ...COMUN,
      nombre: 'Kettlebell de espaldas',
      tipo: 'lanzamiento',
      descanso_s: 120,
      pesos_g: [2000, 3000, 4000, 5000, 6000, 7260],
      peso_defecto_g: 6000,
      gesto_defecto: 'completo',
      paso_g: 250,
    });
    expect(errores(e)).toEqual([]);
    expect(crear(elegirArtefacto(f, 'disco'))).toMatchObject({ pesos_g: [600, 750, 800, 1000, 1500, 1750, 2000], peso_defecto_g: 1750, gesto_defecto: 'completo', paso_g: 250 });
    expect(crear(elegirArtefacto(f, 'jabalina'))).toMatchObject({ pesos_g: [300, 400, 500, 600, 700, 800], peso_defecto_g: 700, paso_g: 50 });
    expect(crear(elegirArtefacto(f, 'balon'))).toMatchObject({ pesos_g: [3000, 4000, 5000, 6000], peso_defecto_g: 4000, gesto_defecto: 'parado', paso_g: 500 });
  });

  it('cambiar el formulario no cambia los pesos del catálogo', () => {
    const antes = structuredClone(de(catalogo(), 'pre:lanz-peso').pesos_g);
    const e = crear(anadirPeso(formulario('Bola', 'lanzamiento'), 8000));
    e.pesos_g!.push(9000);
    expect(crear(formulario('Bola', 'lanzamiento')).pesos_g).toEqual(antes);
  });

  it('al elegir otro tipo, los valores de partida son los del nuevo', () => {
    const f = elegirTipo(formulario('Algo', 'gym'), 'pertiga');
    expect(f).toMatchObject({ tipo: 'pertiga', descanso_s: 240, apoyos_defecto: 14 });
    expect(elegirTipo(f, 'pertiga')).toBe(f); // tocar el mismo no cambia nada
  });
});

describe('partir de un ejercicio existente: familias de un solo nivel (4.2)', () => {
  it('copia el tipo y los ajustes, y la variante cuelga de él', () => {
    const ejercicios = catalogo();
    const f = partirDe(de(ejercicios, 'pre:sentadilla'));
    expect(f).toMatchObject({ nombre: 'Sentadilla a 90°', tipo: 'gym', tipo_gym: 'carga', modalidad: 'peso_libre', descanso_s: 180, rm_propio: false });
    const e = crear(cambiarNombre(f, 'Sentadilla con pausa'));
    expect(e).toMatchObject({ base_id: 'pre:sentadilla', rm_propio: false }); // sus % salen del RM de la base
    expect(errores(e)).toEqual([]);
  });

  it('de una variante: copia también su rm_propio, y cuelga de la base, no de ella', () => {
    const ejercicios = catalogo();
    const copiar = (id: string, nombre: string) => crear(cambiarNombre(partirDe(de(ejercicios, id)), nombre));
    expect(baseDe(de(ejercicios, 'pre:sentadilla-profunda'))).toBe('pre:sentadilla');
    const profunda = copiar('pre:sentadilla-profunda', 'Sentadilla profunda con pausa');
    expect(profunda).toMatchObject({ base_id: 'pre:sentadilla', rm_propio: false, modalidad: 'peso_libre' });
    const multipower = copiar('pre:sentadilla-multipower', 'Sentadilla en multipower con pausa');
    expect(multipower).toMatchObject({ base_id: 'pre:sentadilla', rm_propio: true, modalidad: 'maquina' });
    for (const e of [profunda, multipower]) expect(errores(e)).toEqual([]);
  });

  it('si se quita la copia deja de ser variante, y «Él mismo» ya no se guarda', () => {
    const f = { ...partirDe(de(catalogo(), 'pre:sentadilla-multipower')), copiado_de: null };
    expect(crear(cambiarNombre(f, 'Otra cosa'))).toMatchObject({ base_id: null, rm_propio: false });
  });

  it('si luego se le cambia el tipo, deja de ser variante', () => {
    const f = elegirTipo(partirDe(de(catalogo(), 'pre:salto-longitud')), 'multisaltos');
    expect(f.copiado_de).toBeNull();
    const e = crear(cambiarNombre(f, 'Segundos de longitud'));
    expect(e).toMatchObject({ tipo: 'multisaltos', base_id: null, apoyos_defecto: 5 });
    expect(errores(e)).toEqual([]);
  });

  it('copia los valores de verticales y lanzamientos que no se preguntan', () => {
    const ejercicios = catalogo();
    expect(crear(cambiarNombre(partirDe(de(ejercicios, 'pre:altura-carrera-corta')), 'Altura con 3 apoyos'))).toMatchObject({
      base_id: 'pre:altura-carrera-corta',
      altura_inicial_cm: 160,
      paso_cm: 5,
      apoyos_defecto: 5,
      descanso_s: 150,
    });
    expect(crear(cambiarNombre(partirDe(de(ejercicios, 'pre:jabalina')), 'Jabalina con 3 pasos'))).toMatchObject({ pesos_g: [300, 400, 500, 600, 700, 800], paso_g: 50, base_id: 'pre:jabalina' });
  });
});

describe('lo que falta para poder crear', () => {
  it('primero el nombre, luego el tipo, luego los avisos de nombre', () => {
    const ejercicios = catalogo();
    const falta = (f: FormularioEjercicio) => loQueFalta(f, buscarParecido(f.nombre, ejercicios, f.copiado_de));
    expect(falta(FORMULARIO_VACIO)).toBe('nombre');
    expect(falta(cambiarNombre(FORMULARIO_VACIO, 'a'))).toBe('nombre');
    expect(falta(cambiarNombre(FORMULARIO_VACIO, 'Comba'))).toBe('tipo');
    expect(falta(formulario('press banca', 'gym'))).toBe('igual');
    expect(falta(formulario('Press banca con pausa', 'gym'))).toBe('parecido');
    expect(falta({ ...formulario('Press banca con pausa', 'gym'), es_otro: true })).toBeNull(); // «Es otro, crear»
    expect(falta(formulario('Comba', 'gym'))).toBeNull();
  });

  it('cambiar el nombre vuelve a preguntar por los parecidos', () => {
    const f = { ...formulario('Press banca con pausa', 'gym'), es_otro: true };
    expect(cambiarNombre(f, 'Press banca declinado').es_otro).toBe(false);
  });
});

describe('apoyos, descanso y pesos del artefacto', () => {
  it('apoyos: de 1 a 60; en multisaltos, al menos 2', () => {
    const f = formulario('Algo', 'salto_carrera');
    expect(moverApoyos(f, 1).apoyos_defecto).toBe(13);
    expect(moverApoyos(f, -20).apoyos_defecto).toBe(1);
    expect(moverApoyos(f, 100).apoyos_defecto).toBe(60);
    expect(moverApoyos(formulario('Algo', 'multisaltos'), -20).apoyos_defecto).toBe(2);
  });

  it('descanso: de 15 en 15 s, entre 0:15 y 10:00', () => {
    const f = formulario('Algo', 'gym');
    expect(moverDescanso(f, 2).descanso_s).toBe(150);
    expect(moverDescanso(f, -50).descanso_s).toBe(15);
    expect(moverDescanso(f, 50).descanso_s).toBe(600);
  });

  it('«Otro peso»: en kg, de 100 g a 30 kg; entra en orden y pasa a ser el de partida', () => {
    expect(leerPesoArtefacto('7,26')).toBe(7260);
    expect(leerPesoArtefacto('0,8')).toBe(800);
    expect(leerPesoArtefacto('8')).toBe(8000);
    expect([leerPesoArtefacto('0,09'), leerPesoArtefacto('31'), leerPesoArtefacto('ocho'), leerPesoArtefacto('')].some(esPesoValido)).toBe(false);
    expect([100, 7260, 30000].every(esPesoValido)).toBe(true);

    const f = anadirPeso(formulario('Bola', 'lanzamiento'), 5500);
    expect(f).toMatchObject({ pesos_g: [2000, 3000, 4000, 5000, 5500, 6000, 7260], peso_defecto_g: 5500 });
    expect(anadirPeso(f, 5500).pesos_g).toHaveLength(7); // no se repite
  });

  it('quitar un peso: si era el de partida, pasa a serlo el más cercano; el último no se quita', () => {
    const f = elegirArtefacto(formulario('Bola', 'lanzamiento'), 'jabalina');
    expect(quitarPeso(f, 700)).toMatchObject({ pesos_g: [300, 400, 500, 600, 800], peso_defecto_g: 600 });
    expect(quitarPeso(f, 600)).toMatchObject({ pesos_g: [300, 400, 500, 700, 800], peso_defecto_g: 700 });
    const uno = [300, 400, 500, 600, 700].reduce(quitarPeso, f);
    expect(quitarPeso(uno, 800)).toBe(uno);
  });
});

describe('quitar de la lista uno propio: si se ha usado, solo se archiva', () => {
  const mio = crear(formulario('Comba', 'gym'));
  const datos = () => ({ ...datosDelEjemplo(), ejercicios: [...catalogo(), mio] });

  it('recién creado, no', () => {
    expect(seHaUsado('usr:nuevo', datos())).toBe(false);
  });

  it('en un entreno guardado, en el que está en curso o en el que se edita', () => {
    expect(seHaUsado('pre:sentadilla', datos())).toBe(true);
    const enCurso = anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-08'), [mio], datos().ejercicios);
    expect(seHaUsado('usr:nuevo', datos(), [enCurso])).toBe(true);
  });

  it('con una marca, con una variante o si de él sale el RM de otro', () => {
    const d = datos();
    const marca = { ...d.referencias[0]!, seccion: 'gym' as const, clave: 'usr:nuevo' };
    expect(seHaUsado('usr:nuevo', { ...d, referencias: [marca] })).toBe(true);
    expect(seHaUsado('usr:nuevo', { ...d, ejercicios: [...d.ejercicios, { ...mio, id: 'usr:variante', base_id: 'usr:nuevo' }] })).toBe(true);
    const sesion = structuredClone(d.sesiones.find((s) => s.secciones.some((x) => x.tipo === 'gym'))!);
    for (const x of sesion.secciones) if (x.tipo === 'gym') x.ejercicios[0]!.rm_de_id = 'usr:nuevo';
    expect(seHaUsado('usr:nuevo', { ...d, sesiones: [sesion] })).toBe(true);
  });
});
