// Lo que Saltos verticales hace con el entreno (5.4, 6 y 8), con ejemplo_v1.json:
// salto de altura con 9 apoyos y clavos. 24 nov: de 1,60 a 1,80 (salvado), 11
// intentos. 1 dic: de 1,55 a 1,85 (salvado) y tres fallos en 1,90. No trae
// objetivos, tests ni pértiga: lo que falta se cambia en la propia prueba.
import { datosDeDemo, datosDelEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import { mejoresAnteriores } from './pr';
import { anadirEjercicios, crearBorrador, terminarSesion } from './sesion';
import type { SerieVert, Sesion } from './tipos';
import { validarDatos } from './validacion';
import {
  aciertosPorAltura,
  alternarTestVert,
  anadirIntentoVert,
  anadirPertiga,
  aplicarADetrasVert,
  buscarIntentoVert,
  cambiarAltura,
  cambiarComoSeSaltaVert,
  cambiarDescansoVert,
  comentarIntentoVert,
  conPropuesto,
  dejarIntentoVert,
  ejerciciosVert,
  eliminarIntentoVert,
  empezarVertical,
  finDeAlturas,
  guardarPropuesto,
  insertarDebajo,
  marcarResultado,
  mejorPorPertiga,
  moverAgarre,
  moverAltura,
  moverApoyosVert,
  notacion,
  objetivoCumplido,
  partidaVert,
  ponerObjetivoVert,
  ponerPaso,
  puedeSerTestVert,
  quitarVertical,
  resumenAnteriorVert,
  resumenVert,
  siguienteIntentoVert,
  siguienteSinEmpezar,
  ultimoObjetivoVert,
  type PartidaVert,
  type Resultado,
} from './verticales';

const catalogo = completarPredefinidos([], 0);
const de = (id: string) => catalogo.find((e) => e.id === id)!;
const sesionDel = (fecha: string, d = datosDelEjemplo()): Sesion => d.sesiones.find((s) => s.fecha === fecha && ejerciciosVert(s).length > 0)!;
const nov24 = () => sesionDel('2026-11-24');
const dic1 = () => sesionDel('2026-12-01');
const series = (s: Sesion, ejercicio = 0) => ejerciciosVert(s)[ejercicio]!.series;
const serie = (s: Sesion, serieId: string) => buscarIntentoVert(s, serieId)!.serie;
/** Como entreno en curso: uno guardado no puede tener pendientes (6). */
const valida = (s: Sesion) =>
  expect(validarDatos({ ...datosDelEjemplo(), sesiones: [{ ...s, estado: 'borrador', fin_ms: null, duracion_s: null }], referencias: [] })).toEqual([]);

const PARTIDA: PartidaVert = { altura_cm: 160, paso_cm: 5, apoyos: 9, clavos: true, pertiga: null, agarre: null };
const nueva = (ids = ['pre:salto-altura']) => anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-08'), ids.map(de), catalogo);
const idTras = (id: string) => `${id}+`;

const LETRAS: Record<string, Resultado> = { O: 'salvado', X: 'fallo', '-': 'pasado' };

/** Salta un ejercicio empezado en 1,60 siguiendo siempre lo que propone la app: «OXO-». */
function saltar(resultados: string, s = empezarVertical(nueva(), 0, PARTIDA, 'a')): Sesion {
  return [...resultados].reduce((x, letra) => {
    const toca = siguienteIntentoVert(conPropuesto(x, idTras))!;
    return marcarResultado(guardarPropuesto(x, toca, idTras), toca, LETRAS[letra]!);
  }, s);
}
const alturas = (s: Sesion, i = 0) => series(s, i).map((x) => x.altura_cm);

describe('empezar', () => {
  it('el ejercicio entra vacío, con el paso del catálogo', () => {
    expect(ejerciciosVert(nueva(['pre:salto-altura', 'pre:pertiga']))).toEqual([
      { ejercicio_id: 'pre:salto-altura', nombre: 'Salto de altura', descanso_s: 180, objetivo_cm: null, paso_cm: 5, series: [] },
      { ejercicio_id: 'pre:pertiga', nombre: 'Pértiga', descanso_s: 240, objetivo_cm: null, paso_cm: 10, series: [] },
    ]);
    expect(siguienteSinEmpezar(nueva(['pre:salto-altura', 'pre:pertiga']), 1)).toBe(1);
    valida(nueva());
  });

  it('«Empezar» pone el primer intento y el paso', () => {
    const s = empezarVertical(nueva(), 0, { ...PARTIDA, altura_cm: 150, paso_cm: 3 }, 'a');
    expect(ejerciciosVert(s)[0]).toMatchObject({ paso_cm: 3, series: [{ id: 'a', estado: 'pendiente', altura_cm: 150, apoyos: 9, clavos: true, pertiga: null, agarre: null, pr: false, es_test: false }] });
    valida(s);
  });

  it('propone la altura de la última vez con los mismos apoyos', () => {
    const { sesiones } = datosDelEjemplo();
    const altura = de('pre:salto-altura');
    expect(partidaVert(sesiones, nueva(), altura.id, altura)).toEqual({ ...PARTIDA, altura_cm: 155, fecha: '2026-12-01' });
    expect(partidaVert(sesiones.filter((s) => s.fecha < '2026-12-01'), nueva(), altura.id, altura).altura_cm).toBe(160); // el 24 nov
    // Con otros apoyos es otro salto: lo del catálogo. El calzado sí es el de la última vez.
    expect(partidaVert(sesiones, nueva(), altura.id, altura, 5)).toEqual({ ...PARTIDA, altura_cm: 170, apoyos: 5, fecha: null });
  });

  it('los apoyos salen de la última vez, no del catálogo', () => {
    const { sesiones } = datosDelEjemplo();
    const altura = de('pre:salto-altura');
    const con7 = sesiones.map((s) => (s.fecha === '2026-12-01' ? cambiarComoSeSaltaVert(s, series(s)[0]!.id, { apoyos: 7 }) : s));
    expect(partidaVert(con7, nueva(), altura.id, altura)).toMatchObject({ apoyos: 7, altura_cm: 155, fecha: '2026-12-01' });
    expect(partidaVert(con7, nueva(), altura.id, altura, 9)).toMatchObject({ apoyos: 9, altura_cm: 160 }); // la primera que saltó ese día con 9
  });

  it('otro ejercicio tampoco cuenta, y nunca hecho sale con clavos', () => {
    const { sesiones } = datosDelEjemplo();
    const corta = de('pre:altura-carrera-corta');
    expect(partidaVert(sesiones, nueva(), corta.id, corta)).toEqual({ ...PARTIDA, altura_cm: 160, apoyos: 5, fecha: null });
  });

  it('cuenta la altura en la que se empezó, no la mejor, y con su pértiga y su agarre', () => {
    const hoy = { altura_cm: 360, paso_cm: 10, apoyos: 14, clavos: true, pertiga: '4,40 m · 140 lb', agarre: 14.5 };
    const antes = { ...saltar('OO', empezarVertical(nueva(['pre:pertiga']), 0, hoy, 'a')), id: 'ses_antes', estado: 'guardada' as const, fecha: '2026-12-07' };
    expect(alturas(antes)).toEqual([360, 370]);
    const pertiga = de('pre:pertiga');
    expect(partidaVert([antes], nueva(['pre:pertiga']), pertiga.id, pertiga)).toEqual({ ...hoy, fecha: '2026-12-07' });
    expect(partidaVert([antes], nueva(['pre:pertiga']), pertiga.id, pertiga, 8)).toEqual({ ...hoy, altura_cm: 340, apoyos: 8, pertiga: null, agarre: null, fecha: null });
  });

  it('un primer intento sin hacer no cuenta como última vez', () => {
    const d = datosDelEjemplo();
    const altura = de('pre:salto-altura');
    const sesiones = d.sesiones.map((s) => (s.fecha === '2026-12-01' ? dejarIntentoVert(s, series(s)[0]!.id, 'no_realizada') : s));
    expect(partidaVert(sesiones, nueva(), altura.id, altura).altura_cm).toBe(160);
  });

  it('límites de la altura, los apoyos y el agarre', () => {
    expect([moverAltura(30, -5), moverAltura(170, 1), moverAltura(999, 5)]).toEqual([30, 171, 999]);
    expect([moverApoyosVert(1, -1), moverApoyosVert(60, 1)]).toEqual([1, 60]);
    expect([moverAgarre(null, 1), moverAgarre(14, 1), moverAgarre(14.5, -1), moverAgarre(0.5, -1)]).toEqual([14, 14.5, 14, 0.5]);
  });
});

describe('qué altura toca (5.4)', () => {
  it('tras salvar o pasar sube el paso; tras un fallo se repite', () => {
    expect(alturas(conPropuesto(saltar('OXO-'), idTras))).toEqual([160, 165, 165, 170, 175]);
  });

  it('es igual que el 1 de diciembre de ejemplo_v1.json, intento a intento', () => {
    const hecho = series(dic1());
    const letras = hecho.map((x) => (x.estado === 'salvado' ? 'O' : 'X')).join('');
    expect(alturas(saltar(letras, empezarVertical(nueva(), 0, { ...PARTIDA, altura_cm: 155 }, 'a')))).toEqual(hecho.map((x) => x.altura_cm));
  });

  it('tras 3 fallos seguidos en la misma altura se acaba', () => {
    const s = saltar('OXX');
    expect(finDeAlturas(ejerciciosVert(s)[0]!)).toBeNull();
    const fin = saltar('OXXX');
    expect(finDeAlturas(ejerciciosVert(fin)[0]!)).toBe(165);
    expect(conPropuesto(fin, idTras)).toBe(fin);
    expect([finDeAlturas(ejerciciosVert(dic1())[0]!), finDeAlturas(ejerciciosVert(nov24())[0]!)]).toEqual([190, null]);
  });

  it('los fallos de otra altura no suman', () => {
    const s = saltar('XX');
    const bajado = cambiarAltura(guardarPropuesto(s, 'a++', idTras), 'a++', 155);
    expect(finDeAlturas(ejerciciosVert(marcarResultado(bajado, 'a++', 'fallo'))[0]!)).toBeNull();
  });

  it('después del final se puede seguir: «+ Intento» repite la altura y, al salvarla, vuelve a proponer', () => {
    let s = anadirIntentoVert(saltar('OXXX'), 0, 'b');
    expect(alturas(s).at(-1)).toBe(165);
    s = marcarResultado(cambiarAltura(s, 'b', 160), 'b', 'salvado');
    expect(finDeAlturas(ejerciciosVert(s)[0]!)).toBeNull();
    expect(alturas(conPropuesto(s, idTras)).at(-1)).toBe(165);
  });

  it('al corregir O por X, el propuesto vuelve a la misma altura', () => {
    const s = saltar('OO');
    expect(alturas(conPropuesto(s, idTras)).at(-1)).toBe(170);
    const corregido = marcarResultado(s, series(s)[1]!.id, 'fallo');
    expect(alturas(conPropuesto(corregido, idTras)).at(-1)).toBe(165);
    expect(series(corregido)).toHaveLength(2);
  });

  it('el propuesto copia la carrera, el calzado, la pértiga y el agarre del último, no su comentario', () => {
    const s = comentarIntentoVert(cambiarComoSeSaltaVert(saltar('O'), 'a', { apoyos: 7, clavos: false, pertiga: '4,40 m · 140 lb', agarre: 14.5 }), 'a', 'Rocé');
    expect(series(conPropuesto(s, idTras)).at(-1)).toEqual({
      id: 'a+', estado: 'pendiente', es_test: false, nota: null, pr: false, altura_cm: 165, apoyos: 7, clavos: false, pertiga: '4,40 m · 140 lb', agarre: 14.5,
    });
  });

  it('no propone nada sin empezar, con alguno por hacer o si el último no se realizó', () => {
    for (const s of [nueva(), empezarVertical(nueva(), 0, PARTIDA, 'a'), insertarDebajo(saltar('O'), 'a', 'b'), dejarIntentoVert(saltar('OO'), 'a+', 'no_realizada')]) {
      expect(conPropuesto(s, idTras)).toBe(s);
    }
  });

  it('solo propone en el último ejercicio en el que se ha saltado', () => {
    let s = empezarVertical(nueva(['pre:salto-altura', 'pre:altura-carrera-corta']), 0, PARTIDA, 'a');
    s = empezarVertical(s, 1, { ...PARTIDA, altura_cm: 150, apoyos: 5 }, 'z');
    s = marcarResultado(s, 'a', 'salvado');
    expect([alturas(conPropuesto(s, idTras)), alturas(conPropuesto(s, idTras), 1)]).toEqual([[160, 165], [150]]);
    s = marcarResultado(s, 'z', 'fallo');
    expect([alturas(conPropuesto(s, idTras)), alturas(conPropuesto(s, idTras), 1)]).toEqual([[160], [150, 150]]);
  });

  it('guardar el propuesto lo convierte en uno más; con otro `id` no cambia nada', () => {
    const s = saltar('O');
    expect(series(guardarPropuesto(s, 'a+', idTras)).map((x) => x.id)).toEqual(['a', 'a+']);
    expect(guardarPropuesto(s, 'a', idTras)).toBe(s);
    expect(guardarPropuesto(s, 'no-existe', idTras)).toBe(s);
  });

  it('al terminar, el propuesto no existe: ni pendiente ni «no realizado»', () => {
    const r = terminarSesion({ ...saltar('OO'), titulo: 'Altura' }, 1000);
    expect(r.ok && series(r.sesion).map((x) => x.estado)).toEqual(['salvado', 'salvado']);
  });
});

describe('los intentos', () => {
  it('el mismo resultado otra vez lo deja pendiente, y la altura se queda', () => {
    const s = saltar('X');
    expect(serie(marcarResultado(s, 'a', 'salvado'), 'a')).toMatchObject({ estado: 'salvado', altura_cm: 160 });
    expect(serie(marcarResultado(s, 'a', 'fallo'), 'a')).toMatchObject({ estado: 'pendiente', altura_cm: 160 });
  });

  it('test: solo una altura salvada, y deja de serlo si se corrige', () => {
    const s = alternarTestVert(saltar('OX'), 'a');
    expect(serie(s, 'a').es_test).toBe(true);
    expect(puedeSerTestVert(serie(s, 'a+'))).toBe(false);
    expect(serie(alternarTestVert(s, 'a+'), 'a+').es_test).toBe(false);
    expect(serie(marcarResultado(s, 'a', 'fallo'), 'a').es_test).toBe(false);
    expect(serie(dejarIntentoVert(s, 'a', 'no_realizada'), 'a')).toMatchObject({ estado: 'no_realizada', es_test: false, altura_cm: 160 });
    valida(s);
  });

  it('«También en los de detrás» solo cambia los pendientes', () => {
    let s = insertarDebajo(insertarDebajo(saltar('OO'), 'a+', 'c'), 'a+', 'b');
    s = aplicarADetrasVert(cambiarComoSeSaltaVert(s, 'a', { pertiga: '4,40 m · 140 lb' }), 'a', 'pertiga');
    expect(series(s).map((x) => x.pertiga)).toEqual(['4,40 m · 140 lb', null, '4,40 m · 140 lb', '4,40 m · 140 lb']);
  });

  it('insertar, eliminar, quitar el ejercicio y cambiar el descanso', () => {
    const s = insertarDebajo(saltar('OO'), 'a', 'b');
    expect(series(s).map((x) => [x.id, x.altura_cm, x.estado])).toEqual([['a', 160, 'salvado'], ['b', 160, 'pendiente'], ['a+', 165, 'salvado']]);
    expect(series(eliminarIntentoVert(s, 'b')).map((x) => x.id)).toEqual(['a', 'a+']);
    expect(quitarVertical(s, 0).secciones).toEqual([]);
    expect(ejerciciosVert(cambiarDescansoVert(s, 0))[0]!.descanso_s).toBe(240);
  });

  it('una altura fuera de los límites no hace nada', () => {
    const s = saltar('O');
    for (const cm of [0, 18, 1000]) expect(cambiarAltura(s, 'a', cm)).toBe(s);
    expect(serie(cambiarAltura(s, 'a', 185), 'a').altura_cm).toBe(185);
  });

  it('una pértiga nueva entra en la lista y queda elegida; casi igual que otra, es esa', () => {
    const lista = ['4,40 m · 140 lb'];
    expect(anadirPertiga(lista, '  4,60 m · 150 lb ')).toEqual({ pertigas: ['4,40 m · 140 lb', '4,60 m · 150 lb'], pertiga: '4,60 m · 150 lb' });
    expect(anadirPertiga(lista, '4,40 M 140 LB')).toEqual({ pertigas: lista, pertiga: '4,40 m · 140 lb' });
    expect(anadirPertiga(lista, ' · ')).toBeNull();
  });

  it('cambiar el paso vale desde el siguiente', () => {
    const s = ponerPaso(saltar('OO'), 0, 2);
    expect(alturas(conPropuesto(s, idTras))).toEqual([160, 165, 167]);
  });
});

describe('cálculos (8)', () => {
  it('la notación de una competición', () => {
    const texto = (s: Sesion) => notacion(ejerciciosVert(s)[0]!).map((g) => `${g.altura_cm} ${g.resultados.map((r) => ({ salvado: 'O', fallo: 'X', pasado: '-' })[r]).join('')}`);
    expect(texto(nov24())).toEqual(['160 XO', '165 XO', '170 XO', '175 XO', '180 XXO']);
    expect(texto(dic1()).slice(-2)).toEqual(['185 XO', '190 XXX']);
    expect(texto(saltar('O-X'))).toEqual(['160 O', '165 -', '170 X']);
    expect(texto(empezarVertical(nueva(), 0, PARTIDA, 'a'))).toEqual([]);
  });

  it('mejor altura, intentos y fallos; las alturas pasadas no son intentos', () => {
    expect(resumenVert(series(nov24()))).toEqual([{ apoyos: 9, clavos: true, mejor_cm: 180, salvados: 5, fallos: 6 }]);
    expect(resumenVert(series(dic1()))).toEqual([{ apoyos: 9, clavos: true, mejor_cm: 185, salvados: 7, fallos: 7 }]);
    expect(resumenVert(series(saltar('-XX')))).toEqual([{ apoyos: 9, clavos: true, mejor_cm: null, salvados: 0, fallos: 2 }]);
  });

  it('cada número de apoyos y cada calzado, por separado; la semana anterior, con los de hoy', () => {
    const con = (apoyos: number, clavos = true) => ({ apoyos, clavos });
    const s = cambiarComoSeSaltaVert(cambiarComoSeSaltaVert(saltar('OOO'), 'a', { clavos: false }), 'a+', { apoyos: 5 });
    expect(resumenVert(series(s)).map((l) => [l.apoyos, l.clavos, l.mejor_cm])).toEqual([[9, false, 160], [5, true, 165], [9, true, 170]]);
    expect([con(9), con(5), con(9, false)].map((hoy) => resumenAnteriorVert(series(s), hoy)?.mejor_cm)).toEqual([170, 165, 160]);
    // Si aquel día no se saltó así: los mismos apoyos con el otro calzado y, si no, lo primero.
    expect(resumenAnteriorVert(series(s), con(5, false))).toMatchObject({ apoyos: 5, clavos: true });
    expect(resumenAnteriorVert(series(nov24()), con(5))).toMatchObject({ apoyos: 9, mejor_cm: 180 });
    expect([resumenAnteriorVert(null, con(9)), resumenAnteriorVert([], con(9))]).toEqual([null, null]);
  });

  it('objetivo: se cumple al salvarlo, y «Último» es el del entreno anterior', () => {
    const con = (cm: number) => objetivoCumplido(ejerciciosVert(ponerObjetivoVert(dic1(), 0, cm))[0]!);
    expect([con(185), con(190), objetivoCumplido(ejerciciosVert(dic1())[0]!)]).toEqual([true, false, false]);
    const { sesiones } = datosDelEjemplo();
    const antes = sesiones.map((s) => (s.fecha === '2026-11-24' ? ponerObjetivoVert(s, 0, 185) : s));
    expect(ultimoObjetivoVert(antes, dic1(), 'pre:salto-altura')).toEqual({ objetivo_cm: 185, fecha: '2026-11-24' });
  });

  it('la mejor marca anterior es la de sus apoyos y su calzado', () => {
    const mejor = (d: ReturnType<typeof datosDelEjemplo>, fecha: string, como: string) =>
      mejoresAnteriores(d.sesiones, d.referencias, sesionDel(fecha, d))({ seccion: 'vert', clave: `pre:salto-altura|${como}`, mejorEs: 'mayor' });
    expect(['9|1', '9|0', '5|1'].map((como) => mejor(datosDelEjemplo(), '2026-12-01', como))).toEqual([180, null, null]);
    expect(mejor(datosDeDemo(), '2026-12-09', '9|1')).toBe(165);
  });

  it('por altura: salvados de cuántos intentos, de la más baja a la más alta', () => {
    const texto = (s: Sesion) => aciertosPorAltura(series(s)).map((a) => `${a.altura_cm} ${a.salvados}/${a.intentos}`);
    expect(texto(nov24())).toEqual(['160 1/2', '165 1/2', '170 1/2', '175 1/2', '180 1/3']);
    expect(texto(saltar('O-XO'))).toEqual(['160 1/1', '170 1/2']); // la de 1,65 se pasó
    // Los dos entrenos juntos: 1,80 se salvó 2 veces de 5.
    expect(aciertosPorAltura([...series(nov24()), ...series(dic1())]).find((a) => a.altura_cm === 180)).toEqual({ altura_cm: 180, salvados: 2, intentos: 5 });
  });

  it('la mejor altura con cada pértiga y el agarre de ese salto', () => {
    const base = series(nov24())[0]!;
    const salto = (altura_cm: number, pertiga: string | null, agarre: number | null, estado: SerieVert['estado'] = 'salvado'): SerieVert => ({ ...base, altura_cm, pertiga, agarre, estado });
    expect(
      mejorPorPertiga([
        salto(360, '4,30 m · 130 lb', 14),
        salto(370, '4,40 m · 140 lb', 14),
        salto(380, '4,40 m · 140 lb', 14.5),
        salto(390, '4,40 m · 140 lb', 15, 'fallo'),
        salto(350, '4,40 m · 140 lb', 15),
        salto(360, '4,30 M · 130 LB', 14.5), // la misma, escrita de otra forma: la última vez
        salto(400, null, 15),
      ]),
    ).toEqual([
      { pertiga: '4,40 m · 140 lb', altura_cm: 380, agarre: 14.5 },
      { pertiga: '4,30 M · 130 LB', altura_cm: 360, agarre: 14.5 },
    ]);
    expect(mejorPorPertiga(series(dic1()))).toEqual([]);
  });

  it('ningún cálculo cambia los datos que recibe', () => {
    const s = dic1();
    const copia: SerieVert[] = structuredClone(series(s));
    conPropuesto(s, idTras);
    resumenVert(series(s));
    aciertosPorAltura(series(s));
    mejorPorPertiga(series(s));
    notacion(ejerciciosVert(s)[0]!);
    expect(series(s)).toEqual(copia);
  });
});
