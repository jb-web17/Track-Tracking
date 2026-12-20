// Lo que Lanzamientos hace con el entreno (4.2, 5.5, 6 y 8), con ejemplo_v1.json:
// 28 nov, 8 de peso con 6 kg; 30 nov, 7 de peso con 6 kg y 5 de disco con
// 1,75 kg. Todos con gesto completo, sin objetivos ni tests: lo que falta se
// cambia en la propia prueba. Apuntar, nulos y tests ya se prueban en
// horizontales.test.ts: son las mismas funciones.
import { datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import { colorDeDistancia } from './distancias';
import {
  alternarTestLanz,
  aplicarADetrasLanz,
  apuntarLanzamiento,
  buscarLanzamiento,
  cambiarComoSeLanza,
  dejarDeOfrecerPeso,
  dejarLanzamiento,
  ejerciciosLanz,
  insertarLanzamientos,
  objetivoDeLanz,
  ofrecerPeso,
  partidaDeLanzamientos,
  pendientesDetrasDeLanz,
  ponerObjetivoLanz,
  quitarEjercicioLanz,
  resumenLanz,
  siguienteLanzamiento,
  ultimoObjetivoLanz,
} from './lanzamientos';
import { anadirEjercicios, crearBorrador } from './sesion';
import type { Sesion } from './tipos';
import { validarDatos } from './validacion';

const catalogo = completarPredefinidos([], 0);
const de = (id: string) => catalogo.find((e) => e.id === id)!;
const sesionDel = (fecha: string): Sesion => datosDelEjemplo().sesiones.find((s) => s.fecha === fecha && ejerciciosLanz(s).length > 0)!;
const nov28 = () => sesionDel('2026-11-28');
const nov30 = () => sesionDel('2026-11-30');
const id = (s: Sesion, ejercicio: number, intento: number) => ejerciciosLanz(s)[ejercicio]!.series[intento]!.id;
const serie = (s: Sesion, serieId: string) => buscarLanzamiento(s, serieId)!.serie;
const nueva = () => anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-08'), [de('pre:lanz-peso'), de('pre:jabalina')], catalogo);
/** Como entreno en curso: uno guardado no puede tener pendientes (6). */
const valida = (s: Sesion) =>
  expect(validarDatos({ ...datosDelEjemplo(), sesiones: [{ ...s, estado: 'borrador', fin_ms: null, duracion_s: null }], referencias: [] })).toEqual([]);

describe('añadir', () => {
  it('un ejercicio vacío: 3, con el peso y el gesto con los que se empezó la última vez', () => {
    const { sesiones } = datosDelEjemplo();
    const nov30con5 = sesiones.map((s) => (s.fecha === '2026-11-30' ? cambiarComoSeLanza(s, id(s, 0, 0), { peso_g: 5000, gesto: 'parado' }) : s));
    expect(partidaDeLanzamientos(sesiones, nueva(), 0, de('pre:lanz-peso'))).toEqual({ intentos: 3, peso_g: 6000, gesto: 'completo' });
    expect(partidaDeLanzamientos(nov30con5, nueva(), 0, de('pre:lanz-peso'))).toEqual({ intentos: 3, peso_g: 5000, gesto: 'parado' });
  });

  it('si nunca se ha hecho, los del catálogo', () => {
    expect(partidaDeLanzamientos(datosDelEjemplo().sesiones, nueva(), 1, de('pre:jabalina'))).toEqual({ intentos: 3, peso_g: 700, gesto: 'completo' });
  });

  it('con lanzamientos, uno más como el último: así se hace una pirámide de pesos', () => {
    let s = insertarLanzamientos(nueva(), 0, 0, { peso_g: 7260, gesto: 'completo' }, ['a', 'b']);
    s = insertarLanzamientos(s, 0, 2, { peso_g: 6000, gesto: 'parado' }, ['c']);
    expect(ejerciciosLanz(s)[0]!.series.map((x) => [x.id, x.estado, x.peso_g, x.gesto, x.distancia_cm])).toEqual([
      ['a', 'pendiente', 7260, 'completo', null],
      ['b', 'pendiente', 7260, 'completo', null],
      ['c', 'pendiente', 6000, 'parado', null],
    ]);
    expect(partidaDeLanzamientos([], s, 0, de('pre:lanz-peso'))).toEqual({ intentos: 1, peso_g: 6000, gesto: 'parado' });
    valida(s);
  });

  it('quitar los ejercicios; sin ninguno desaparece la sección', () => {
    const uno = quitarEjercicioLanz(nueva(), 0);
    expect(ejerciciosLanz(uno).map((e) => e.ejercicio_id)).toEqual(['pre:jabalina']);
    expect(quitarEjercicioLanz(uno, 0).secciones).toEqual([]);
  });
});

describe('los lanzamientos', () => {
  const tres = () => insertarLanzamientos(nueva(), 0, 0, { peso_g: 6000, gesto: 'completo' }, ['a', 'b', 'c']);

  it('apuntar, nulo y test', () => {
    let s = alternarTestLanz(apuntarLanzamiento(tres(), 'a', 1481), 'a');
    s = dejarLanzamiento(s, 'b', 'nulo');
    expect(serie(s, 'a')).toMatchObject({ estado: 'hecha', distancia_cm: 1481, es_test: true });
    expect(serie(alternarTestLanz(s, 'b'), 'b')).toMatchObject({ estado: 'nulo', distancia_cm: null, es_test: false });
    expect(siguienteLanzamiento(s)).toBe('c');
    valida(s);
  });

  it('el peso y el gesto se aplican a los pendientes de detrás, no a los hechos', () => {
    let s = apuntarLanzamiento(tres(), 'c', 1400);
    s = cambiarComoSeLanza(s, 'a', { peso_g: 7260, gesto: 'parado' });
    expect(pendientesDetrasDeLanz(s, 'a').map((x) => x.id)).toEqual(['b']);
    s = aplicarADetrasLanz(aplicarADetrasLanz(s, 'a', 'peso_g'), 'a', 'gesto');
    expect(serie(s, 'b')).toMatchObject({ peso_g: 7260, gesto: 'parado' });
    expect(serie(s, 'c')).toMatchObject({ peso_g: 6000, gesto: 'completo' });
  });
});

describe('el objetivo es de un peso (5.5)', () => {
  it('con otro peso no se compara; con el suyo, los colores de los saltos', () => {
    const s = ponerObjetivoLanz(cambiarComoSeLanza(nov30(), id(nov30(), 0, 1), { peso_g: 5000 }), 0, 1480, 6000);
    const e = ejerciciosLanz(s)[0]!;
    expect([e.series[0]!, e.series[1]!].map((x) => objetivoDeLanz(e, x))).toEqual([1480, null]);
    const colores = (['1481', '1436', '1435'] as const).map((cm) => colorDeDistancia({ ...e.series[0]!, estado: 'hecha', distancia_cm: Number(cm) }, objetivoDeLanz(e, e.series[0]!)));
    expect(colores).toEqual(['verde', 'ambar', 'rojo']);
    valida(s);
  });

  it('al quitarlo, se va también su peso', () => {
    const s = ponerObjetivoLanz(ponerObjetivoLanz(nov30(), 0, 1500, 6000), 0, null, 6000);
    expect(ejerciciosLanz(s)[0]).toMatchObject({ objetivo_cm: null, objetivo_peso_g: null });
  });

  it('«Último» es el de ese mismo peso', () => {
    const sesiones = [ponerObjetivoLanz(nov28(), 0, 1450, 6000), ponerObjetivoLanz(nov30(), 0, 1600, 5000)];
    const ultimo = (g: number) => ultimoObjetivoLanz(sesiones, nueva(), 'pre:lanz-peso', g);
    expect([ultimo(6000), ultimo(5000), ultimo(7260)]).toEqual([{ objetivo_cm: 1450, fecha: '2026-11-28' }, { objetivo_cm: 1600, fecha: '2026-11-30' }, null]);
  });
});

describe('los pesos que ofrece un ejercicio (4.2)', () => {
  const peso = de('pre:lanz-peso');

  it('uno nuevo entra en orden y sin cambiar el de partida; uno repetido no cambia nada', () => {
    expect(ofrecerPeso(peso, 6250)).toMatchObject({ pesos_g: [2000, 3000, 4000, 5000, 6000, 6250, 7260], peso_defecto_g: 6000 });
    expect(ofrecerPeso(peso, 5000)).toBe(peso);
  });

  it('al quitar el de partida, pasa a serlo el más cercano; el último no se puede quitar', () => {
    expect(dejarDeOfrecerPeso(peso, 6000)).toMatchObject({ pesos_g: [2000, 3000, 4000, 5000, 7260], peso_defecto_g: 5000 });
    expect(dejarDeOfrecerPeso(peso, 4000)).toMatchObject({ pesos_g: [2000, 3000, 5000, 6000, 7260], peso_defecto_g: 6000 });
    const solo = { ...peso, pesos_g: [4000], peso_defecto_g: 4000 };
    expect([dejarDeOfrecerPeso(solo, 4000), dejarDeOfrecerPeso(solo, 9999)]).toEqual([solo, solo]);
  });

  it('el catálogo de la app no cambia', () => {
    ofrecerPeso(peso, 8000);
    expect(completarPredefinidos([], 0).find((e) => e.id === 'pre:lanz-peso')!.pesos_g).toEqual([2000, 3000, 4000, 5000, 6000, 7260]);
  });
});

describe('resumen del ejercicio (8)', () => {
  const lineas = (s: Sesion, i: number) => resumenLanz(ejerciciosLanz(s)[i]!).map(({ clave: _, media_cm: __, ...l }) => l);

  it('28 y 30 nov: mejor y nulos de cada ejercicio', () => {
    expect(lineas(nov28(), 0)).toEqual([{ peso_g: 6000, gesto: 'completo', mejor_cm: 1452, validos: 6, nulos: 2 }]);
    expect(lineas(nov30(), 0)).toEqual([{ peso_g: 6000, gesto: 'completo', mejor_cm: 1481, validos: 6, nulos: 1 }]);
    expect(lineas(nov30(), 1)[0]).toMatchObject({ peso_g: 1750, mejor_cm: 3820 });
  });

  it('cada peso y cada gesto, por separado', () => {
    const s = nov30();
    const otra = cambiarComoSeLanza(cambiarComoSeLanza(s, id(s, 0, 0), { peso_g: 5000 }), id(s, 0, 1), { gesto: 'parado' });
    expect(resumenLanz(ejerciciosLanz(otra)[0]!).map((r) => r.clave)).toEqual(['pre:lanz-peso|5000|c', 'pre:lanz-peso|6000|p', 'pre:lanz-peso|6000|c']);
  });
});
