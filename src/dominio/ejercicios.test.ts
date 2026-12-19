import { datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import {
  anadirPeso,
  baseDe,
  buscarParecido,
  cambiarNombre,
  crearEjercicio,
  elegirArtefacto,
  elegirRol,
  elegirTipo,
  esPesoValido,
  FORMULARIO_VACIO,
  loQueFalta,
  moverApoyos,
  moverDescanso,
  partirDe,
  quitarPeso,
  type FormularioEjercicio,
  type TipoCreable,
} from './ejercicios';
import { leerPesoArtefacto } from './formato';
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

  it('parecido: todas las palabras del más corto están en el otro', () => {
    expect(resumen('Press banca inclinado')).toEqual(['parecido', 'Press banca']);
    expect(resumen('Sentadilla')).toEqual(['parecido', 'Sentadilla a 90°']);
    expect(resumen('Longitud con plataforma 10 cm')).toEqual(['parecido', 'Salto de longitud']);
  });

  it('de varios parecidos, el más cercano', () => {
    expect(resumen('Peso muerto')).toEqual(['igual', 'Peso muerto']);
    expect(resumen('Peso muerto rumano con mancuernas')).toEqual(['parecido', 'Peso muerto rumano']); // no «Peso muerto»
  });

  it('nada en común, o menos de 3 letras: sin aviso', () => {
    expect(resumen('Zancadas')).toBeNull();
    expect(resumen('Sentadilla búlgara')).toBeNull(); // comparten «sentadilla», pero no «90»
    expect(resumen('pr')).toBeNull();
    expect(resumen('  ')).toBeNull();
  });

  it('un archivado con el mismo nombre impide crearlo, pero no se propone como parecido', () => {
    const ejercicios = catalogo();
    de(ejercicios, 'pre:press-banca').archivado = true;
    expect(resumen('press banca', ejercicios)).toEqual(['igual', 'Press banca']);
    expect(resumen('Press banca inclinado', ejercicios)).toBeNull();
  });

  it('al partir de un ejercicio, no avisa de que se parece a ese: ya se sabe', () => {
    const ejercicios = catalogo();
    const banca = de(ejercicios, 'pre:press-banca');
    expect(buscarParecido('Press banca inclinado', ejercicios, banca)).toBeNull();
    expect(buscarParecido('Press banca', ejercicios, banca)).toMatchObject({ grado: 'igual' }); // sin cambiar el nombre no se puede
    expect(buscarParecido('Sentadilla', ejercicios, banca)).toMatchObject({ grado: 'parecido' }); // con los demás, sí avisa
  });
});

describe('crear un ejercicio de cada tipo (4.2)', () => {
  it('gimnasio: rol, modalidad y rm_de_id; complementario y 2:00 de partida', () => {
    const e = crear(formulario('  Hip   thrust ', 'gym'));
    expect(e).toEqual({ ...COMUN, nombre: 'Hip thrust', tipo: 'gym', descanso_s: 120, rol: 'complementario', modalidad: 'peso_libre', rm_de_id: null });
    expect(errores(e)).toEqual([]);
  });

  it('gimnasio: el rol pone el descanso, 3:00, 2:00 y 2:00', () => {
    const f = formulario('Hip thrust', 'gym');
    expect(elegirRol(f, 'principal').descanso_s).toBe(180);
    expect(elegirRol(elegirRol(f, 'principal'), 'complementario').descanso_s).toBe(120);
    expect(elegirRol(f, 'transicion').descanso_s).toBe(120);
  });

  it('gimnasio: con el RM de otro ejercicio; en transición no se guarda', () => {
    const f = { ...formulario('Hip thrust', 'gym'), rm_de_id: 'pre:sentadilla' };
    expect(crear(f).rm_de_id).toBe('pre:sentadilla');
    expect(errores(crear(f))).toEqual([]);
    const transicion = crear(elegirRol(f, 'transicion'));
    expect('rm_de_id' in transicion).toBe(false);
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
      pesos_g: [4000, 5000, 6000, 7260],
      peso_defecto_g: 6000,
      gesto_defecto: 'completo',
      paso_g: 250,
    });
    expect(errores(e)).toEqual([]);
    expect(crear(elegirArtefacto(f, 'disco'))).toMatchObject({ pesos_g: [1000, 1500, 1750, 2000], peso_defecto_g: 1750, gesto_defecto: 'completo', paso_g: 250 });
    expect(crear(elegirArtefacto(f, 'jabalina'))).toMatchObject({ pesos_g: [600, 700, 800], peso_defecto_g: 700, paso_g: 50 });
    expect(crear(elegirArtefacto(f, 'balon'))).toMatchObject({ pesos_g: [3000, 4000, 5000, 6000], peso_defecto_g: 4000, gesto_defecto: 'parado', paso_g: 500 });
  });

  it('cambiar el formulario no cambia los pesos del catálogo', () => {
    const antes = structuredClone(de(catalogo(), 'pre:lanz-peso').pesos_g);
    const e = crear(anadirPeso(formulario('Bola', 'lanzamiento'), 8000));
    e.pesos_g!.push(9000);
    expect(crear(formulario('Bola', 'lanzamiento')).pesos_g).toEqual(antes);
  });

  it('al elegir otro tipo, los valores de partida son los del nuevo', () => {
    const f = elegirTipo(elegirRol(formulario('Algo', 'gym'), 'principal'), 'pertiga');
    expect(f).toMatchObject({ tipo: 'pertiga', descanso_s: 240, apoyos_defecto: 14 });
    expect(elegirTipo(f, 'pertiga')).toBe(f); // tocar el mismo no cambia nada
  });
});

describe('partir de un ejercicio existente: familias de un solo nivel (4.2)', () => {
  it('copia el tipo y los ajustes, y la variante cuelga de él', () => {
    const ejercicios = catalogo();
    const f = partirDe(de(ejercicios, 'pre:sentadilla'));
    expect(f).toMatchObject({ nombre: 'Sentadilla a 90°', tipo: 'gym', rol: 'principal', modalidad: 'peso_libre', descanso_s: 180, rm_de_id: null });
    const e = crear(cambiarNombre(f, 'Sentadilla profunda'));
    expect(e.base_id).toBe('pre:sentadilla');
    expect(errores(e)).toEqual([]);
  });

  it('de una variante: copia también su rm_de_id, y cuelga del principal, no de ella', () => {
    const ejercicios = catalogo();
    const profunda: Ejercicio = { ...de(ejercicios, 'pre:peso-muerto-rumano'), id: 'usr:profunda', nombre: 'Sentadilla profunda', predefinido: false, base_id: 'pre:sentadilla', rm_de_id: 'pre:sentadilla' };
    const conVariante = [...ejercicios, profunda];
    expect(errores(profunda)).toEqual([]);

    const e = crear(cambiarNombre(partirDe(profunda), 'Sentadilla profunda con pausa'));
    expect(baseDe(profunda)).toBe('pre:sentadilla');
    expect(e).toMatchObject({ base_id: 'pre:sentadilla', rm_de_id: 'pre:sentadilla', rol: 'complementario' });
    expect(errores(e, conVariante)).toEqual([]);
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
    expect(crear(cambiarNombre(partirDe(de(ejercicios, 'pre:jabalina')), 'Jabalina con 3 pasos'))).toMatchObject({ pesos_g: [600, 700, 800], paso_g: 50, base_id: 'pre:jabalina' });
  });
});

describe('lo que falta para poder crear', () => {
  it('primero el nombre, luego el tipo, luego los avisos de nombre', () => {
    const ejercicios = catalogo();
    const falta = (f: FormularioEjercicio) => loQueFalta(f, buscarParecido(f.nombre, ejercicios, f.copiado_de));
    expect(falta(FORMULARIO_VACIO)).toBe('nombre');
    expect(falta(cambiarNombre(FORMULARIO_VACIO, 'a'))).toBe('nombre');
    expect(falta(cambiarNombre(FORMULARIO_VACIO, 'Zancadas'))).toBe('tipo');
    expect(falta(formulario('press banca', 'gym'))).toBe('igual');
    expect(falta(formulario('Press banca inclinado', 'gym'))).toBe('parecido');
    expect(falta({ ...formulario('Press banca inclinado', 'gym'), es_otro: true })).toBeNull(); // «Es otro, crear»
    expect(falta(formulario('Zancadas', 'gym'))).toBeNull();
  });

  it('cambiar el nombre vuelve a preguntar por los parecidos', () => {
    const f = { ...formulario('Press banca inclinado', 'gym'), es_otro: true };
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
    expect(f).toMatchObject({ pesos_g: [4000, 5000, 5500, 6000, 7260], peso_defecto_g: 5500 });
    expect(anadirPeso(f, 5500).pesos_g).toHaveLength(5); // no se repite
  });

  it('quitar un peso: si era el de partida, pasa a serlo el primero; el último no se quita', () => {
    const f = elegirArtefacto(formulario('Bola', 'lanzamiento'), 'jabalina');
    expect(quitarPeso(f, 700)).toMatchObject({ pesos_g: [600, 800], peso_defecto_g: 600 });
    expect(quitarPeso(f, 600)).toMatchObject({ pesos_g: [700, 800], peso_defecto_g: 700 });
    const uno = quitarPeso(quitarPeso(f, 600), 700);
    expect(quitarPeso(uno, 800)).toBe(uno);
  });
});
