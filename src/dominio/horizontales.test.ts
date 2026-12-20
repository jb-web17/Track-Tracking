// Lo que Saltos horizontales hace con el entreno (5.3, 6 y 8), con ejemplo_v1.json:
// 24 nov, 9 intentos con 12 apoyos y clavos (3 nulos); 1 dic, 7 con 12 apoyos y
// clavos (1 nulo) y 4 con 8 apoyos y zapatillas. No trae objetivos ni tests: lo
// que falta se cambia en la propia prueba.
import { datosDeDemo, datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import { colorDeDistancia, moverIntentos, puedeSerTestDistancia } from './distancias';
import {
  alternarTestSalto,
  aplicarADetras,
  apuntarDistancia,
  buscarIntento,
  cambiarComoSeSalta,
  cambiarDescansoSalto,
  comentarIntento,
  dejarIntento,
  ejerciciosHoriz,
  eliminarIntento,
  insertarIntentos,
  moverApoyos,
  partidaDeIntentos,
  pendientesDetrasDeIntento,
  ponerObjetivoSalto,
  quitarSalto,
  resumenSaltos,
  siguienteIntento,
  siguienteSinIntentos,
  ultimoObjetivoSalto,
} from './horizontales';
import { mejoresAnteriores } from './pr';
import { anadirEjercicios, crearBorrador } from './sesion';
import type { SerieHoriz, Sesion } from './tipos';
import { validarDatos } from './validacion';

const catalogo = completarPredefinidos([], 0);
const de = (id: string) => catalogo.find((e) => e.id === id)!;
const sesionDel = (fecha: string, d = datosDelEjemplo()): Sesion => d.sesiones.find((s) => s.fecha === fecha && ejerciciosHoriz(s).length > 0)!;
const nov24 = () => sesionDel('2026-11-24');
const dic1 = () => sesionDel('2026-12-01');
const id = (s: Sesion, ejercicio: number, intento: number) => ejerciciosHoriz(s)[ejercicio]!.series[intento]!.id;
const serie = (s: Sesion, serieId: string) => buscarIntento(s, serieId)!.serie;
/** Como entreno en curso: uno guardado no puede tener pendientes (6). */
const valida = (s: Sesion) =>
  expect(validarDatos({ ...datosDelEjemplo(), sesiones: [{ ...s, estado: 'borrador', fin_ms: null, duracion_s: null }], referencias: [] })).toEqual([]);

/** El 1 dic con todos los intentos por hacer. */
const sinHacer = () => ejerciciosHoriz(dic1()).flatMap((e) => e.series).reduce((s, x) => dejarIntento(s, x.id, 'pendiente'), dic1());

describe('añadir', () => {
  const nueva = () => anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-08'), [de('pre:salto-longitud'), de('pre:multisaltos')], catalogo);

  it('los ejercicios entran vacíos y sin objetivo', () => {
    expect(ejerciciosHoriz(nueva())).toEqual([
      { ejercicio_id: 'pre:salto-longitud', nombre: 'Salto de longitud', descanso_s: 180, objetivo_cm: null, series: [] },
      { ejercicio_id: 'pre:multisaltos', nombre: 'Multisaltos', descanso_s: 180, objetivo_cm: null, series: [] },
    ]);
    expect([siguienteSinIntentos(nueva()), siguienteSinIntentos(nueva(), 1), siguienteSinIntentos(dic1())]).toEqual([0, 1, null]);
    valida(nueva());
  });

  it('un ejercicio vacío: 3 intentos, los apoyos del catálogo y el calzado de la última vez', () => {
    const { sesiones } = datosDelEjemplo();
    expect(partidaDeIntentos(sesiones, nueva(), 0, 12)).toEqual({ intentos: 3, apoyos: 12, clavos: false }); // lo último del 1 dic fue en zapatillas
    expect(partidaDeIntentos(sesiones.filter((s) => s.fecha < '2026-12-01'), nueva(), 0, 12).clavos).toBe(true);
    expect(partidaDeIntentos(sesiones, nueva(), 1, 5)).toEqual({ intentos: 3, apoyos: 5, clavos: false }); // nunca se ha hecho
  });

  it('con intentos, uno más como el último', () => {
    expect(partidaDeIntentos([], dic1(), 1, 12)).toEqual({ intentos: 1, apoyos: 8, clavos: false });
  });

  it('se insertan pendientes en su sitio', () => {
    const s = insertarIntentos(dic1(), 0, 2, { apoyos: 10, clavos: false }, ['a', 'b']);
    expect(ejerciciosHoriz(s)[0]!.series.map((x) => x.id).slice(1, 5)).toEqual([id(dic1(), 0, 1), 'a', 'b', id(dic1(), 0, 2)]);
    expect(serie(s, 'a')).toEqual({ id: 'a', estado: 'pendiente', es_test: false, nota: null, pr: false, apoyos: 10, distancia_cm: null, clavos: false });
    valida(s);
  });

  it('límites: de 1 a 12 intentos y de 1 a 60 apoyos, al menos 2 en multisaltos', () => {
    expect([moverIntentos(1, -1), moverIntentos(12, 1)]).toEqual([1, 12]);
    expect([moverApoyos(1, -1, 'salto_carrera'), moverApoyos(2, -1, 'multisaltos'), moverApoyos(60, 1, 'salto_carrera')]).toEqual([1, 2, 60]);
  });

  it('quitar los ejercicios; sin ninguno desaparece la sección', () => {
    const uno = quitarSalto(dic1(), 0);
    expect(ejerciciosHoriz(uno).map((e) => e.series.length)).toEqual([4]);
    expect(quitarSalto(uno, 0).secciones.map((s) => s.tipo)).toEqual(['gym', 'vert']);
    expect(quitarSalto(uno, 5)).toBe(uno);
  });

  it('el descanso va pasando por la lista', () => {
    expect(ejerciciosHoriz(cambiarDescansoSalto(dic1(), 0)).map((e) => e.descanso_s)).toEqual([240, 180]);
  });
});

describe('los intentos', () => {
  it('apuntar, corregir y pasar de nulo a válido', () => {
    const x = id(sinHacer(), 0, 0);
    let s = apuntarDistancia(sinHacer(), x, 645);
    expect(serie(s, x)).toMatchObject({ estado: 'hecha', distancia_cm: 645 });
    s = apuntarDistancia(s, x, 655);
    expect(serie(s, x).distancia_cm).toBe(655);
    s = dejarIntento(s, x, 'nulo');
    expect(serie(s, x)).toMatchObject({ estado: 'nulo', distancia_cm: null });
    valida(s);
    expect(serie(apuntarDistancia(s, x, 640), x)).toMatchObject({ estado: 'hecha', distancia_cm: 640 });
    expect(apuntarDistancia(s, x, 0)).toBe(s);
  });

  it('al dejarlo nulo, pendiente o no realizado pierde la distancia y el test, no el comentario', () => {
    const x = id(dic1(), 0, 0);
    const hecho = alternarTestSalto(comentarIntento(dic1(), x, 'Pisé la tabla'), x);
    expect(serie(hecho, x).es_test).toBe(true);
    for (const estado of ['nulo', 'pendiente', 'no_realizada'] as const) {
      const s = dejarIntento(hecho, x, estado);
      expect(serie(s, x)).toMatchObject({ estado, distancia_cm: null, es_test: false, nota: 'Pisé la tabla', apoyos: 12, clavos: true });
      valida(s);
    }
    expect(serie(comentarIntento(hecho, x, ''), x).nota).toBeNull();
  });

  it('un nulo o un pendiente no puede ser test', () => {
    const nulo = ejerciciosHoriz(dic1())[0]!.series.find((s) => s.estado === 'nulo')!;
    expect(puedeSerTestDistancia(nulo)).toBe(false);
    expect(serie(alternarTestSalto(dic1(), nulo.id), nulo.id).es_test).toBe(false);
  });

  it('«También en los de detrás» no toca los hechos ni el otro ejercicio', () => {
    let s = sinHacer();
    const [a, b, c] = [id(s, 0, 0), id(s, 0, 1), id(s, 0, 2)];
    s = apuntarDistancia(s, b, 640);
    s = cambiarComoSeSalta(cambiarComoSeSalta(s, a, { clavos: false }), a, { apoyos: 10 });
    expect(pendientesDetrasDeIntento(s, a)).toHaveLength(5);
    const calzado = aplicarADetras(s, a, 'clavos');
    expect([b, c].map((x) => serie(calzado, x).clavos)).toEqual([true, false]);
    expect(serie(calzado, c).apoyos).toBe(12); // solo el calzado
    expect(serie(aplicarADetras(s, a, 'apoyos'), c).apoyos).toBe(10);
    expect(ejerciciosHoriz(calzado)[1]).toEqual(ejerciciosHoriz(s)[1]);
  });

  it('el siguiente es el primer pendiente, aunque sea de otro ejercicio', () => {
    const s = ejerciciosHoriz(sinHacer())[0]!.series.reduce((x, y) => dejarIntento(x, y.id, 'nulo'), sinHacer());
    expect(siguienteIntento(s)).toBe(id(s, 1, 0));
    expect(siguienteIntento(dic1())).toBeNull();
  });

  it('eliminar', () => {
    expect(ejerciciosHoriz(eliminarIntento(dic1(), id(dic1(), 0, 0)))[0]!.series).toHaveLength(6);
    const s = dic1();
    expect(eliminarIntento(s, 'no-existe')).toBe(s);
  });
});

describe('objetivo y color (5.3)', () => {
  const color = (distancia_cm: number, cambio: Partial<SerieHoriz> = {}) =>
    colorDeDistancia({ id: 'x', estado: 'hecha', es_test: false, nota: null, pr: false, apoyos: 12, clavos: true, distancia_cm, ...cambio }, 645);

  it('con 6,45 m: verde si llega o se pasa, ámbar hasta 6,26 y rojo debajo', () => {
    expect([700, 652, 645, 644, 626, 625, 500].map((d) => color(d))).toEqual(['verde', 'verde', 'verde', 'ambar', 'ambar', 'rojo', 'rojo']);
  });

  it('los válidos del 1 dic con 12 apoyos: uno verde y cinco ámbar', () => {
    const e = ejerciciosHoriz(ponerObjetivoSalto(dic1(), 0, 645))[0]!;
    expect(e.series.map((s) => colorDeDistancia(s, e.objetivo_cm))).toEqual(['verde', 'ambar', null, 'ambar', 'ambar', 'ambar', 'ambar']);
  });

  it('sin objetivo, en un test o en un nulo no hay color', () => {
    expect(ejerciciosHoriz(nov24())[0]!.series.map((s) => colorDeDistancia(s, null)).filter((c) => c !== null)).toEqual([]);
    expect([color(700, { es_test: true }), color(0, { estado: 'nulo', distancia_cm: null })]).toEqual([null, null]);
  });

  it('«Último» es el de un entreno anterior, y el de hoy no lo cambia', () => {
    const { sesiones } = datosDelEjemplo();
    expect(ultimoObjetivoSalto(sesiones, dic1(), 'pre:salto-longitud')).toBeNull();
    const con = sesiones.map((s) => (s.fecha === '2026-11-24' ? ponerObjetivoSalto(s, 0, 640) : s));
    expect(ultimoObjetivoSalto(con, ponerObjetivoSalto(dic1(), 0, 660), 'pre:salto-longitud')).toEqual({ objetivo_cm: 640, fecha: '2026-11-24' });
    expect(ultimoObjetivoSalto(con, dic1(), 'pre:triple-salto')).toBeNull();
  });

  it('se quita con null', () => {
    const s = ponerObjetivoSalto(ponerObjetivoSalto(dic1(), 0, 645), 0, null);
    expect(ejerciciosHoriz(s)[0]!.objetivo_cm).toBeNull();
  });
});

describe('resumen del ejercicio (8)', () => {
  const lineas = (s: Sesion) => ejerciciosHoriz(s).map((e) => resumenSaltos(e).map(({ clave: _, ...l }) => l));

  it('24 nov: mejor 6,41, media 6,30 y 3 nulos', () => {
    expect(lineas(nov24())).toEqual([[{ apoyos: 12, clavos: true, mejor_cm: 641, media_cm: 630, validos: 6, nulos: 3 }]]);
  });

  it('1 dic: 12 y 8 apoyos por separado', () => {
    expect(lineas(dic1())).toEqual([
      [{ apoyos: 12, clavos: true, mejor_cm: 652, media_cm: 638, validos: 6, nulos: 1 }],
      [{ apoyos: 8, clavos: false, mejor_cm: 618, media_cm: 606, validos: 4, nulos: 0 }],
    ]);
  });

  it('si en un mismo ejercicio se cambia de calzado, no se mezclan; todo nulos, sin media', () => {
    const s = cambiarComoSeSalta(dic1(), ejerciciosHoriz(dic1())[0]!.series[2]!.id, { clavos: false }); // el nulo
    expect(lineas(s)[0]).toEqual([
      { apoyos: 12, clavos: true, mejor_cm: 652, media_cm: 638, validos: 6, nulos: 0 },
      { apoyos: 12, clavos: false, mejor_cm: null, media_cm: null, validos: 0, nulos: 1 },
    ]);
    expect(resumenSaltos(ejerciciosHoriz(sinHacer())[0]!)).toEqual([]);
  });
});

describe('la mejor marca anterior, también para un intento por hacer', () => {
  const mejor = (d: ReturnType<typeof datosDelEjemplo>, s: Sesion, clave: string) => mejoresAnteriores(d.sesiones, d.referencias, s)({ seccion: 'horiz', clave, mejorEs: 'mayor' });

  it('la de su clave: 6,41 m el 1 dic con 12 apoyos y clavos; con 8, ninguna', () => {
    expect(mejor(datosDelEjemplo(), sinHacer(), 'pre:salto-longitud|12|1')).toBe(641);
    expect(mejor(datosDelEjemplo(), sinHacer(), 'pre:salto-longitud|8|0')).toBeNull();
    const demo = datosDeDemo();
    expect(mejor(demo, sesionDel('2026-12-09', demo), 'pre:salto-longitud|12|1')).toBe(631);
  });
});
