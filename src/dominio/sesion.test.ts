import { es } from '../textos/es';
import { datosIniciales } from './ajustes';
import { cargarEjemplo } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import { aplicarPR } from './pr';
import { instanteLocal } from './fechas';
import {
  anadirEjercicios,
  cambiarDuracion,
  contarPendientes,
  crearBorrador,
  crearBorradorAPosteriori,
  errorDeMomento,
  esAPosteriori,
  horaPorDefecto,
  moverInicio,
  progresoSeccion,
  progresoSesion,
  prsProvisionales,
  terminarSesion,
  tituloDe,
  tituloParecido,
  titulosUsados,
} from './sesion';
import { seriesDeSesion } from './series';
import type { Sesion } from './tipos';
import { validarDatos } from './validacion';

/** El entreno del 1-dic devuelto a borrador, con las dos últimas series de sentadilla sin hacer. */
function borradorDel1Dic(): Sesion {
  const s = cargarEjemplo().sesiones[5]!;
  s.estado = 'borrador';
  s.fin_ms = null;
  s.duracion_s = null;
  const sec = s.secciones[0]!;
  if (sec.tipo !== 'gym') throw new Error('se esperaba gimnasio');
  for (const serie of sec.ejercicios[0]!.series.slice(3)) Object.assign(serie, { estado: 'pendiente', reps: null, kg: null });
  return s;
}

describe('añadir ejercicios del catálogo al entreno (4.4 y 4.5)', () => {
  const catalogo = completarPredefinidos(cargarEjemplo().ejercicios, 0);
  const de = (id: string) => catalogo.find((e) => e.id === id)!;

  it('crea la sección la primera vez y copia el nombre, el descanso y el rm_de_id ya resuelto', () => {
    const s = anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-19'), [de('pre:sentadilla'), de('pre:saltos-cajon')], catalogo);
    expect(s.secciones).toEqual([
      {
        tipo: 'gym',
        ejercicios: [
          { ejercicio_id: 'pre:sentadilla', nombre: 'Sentadilla a 90°', descanso_s: 180, rm_de_id: 'pre:sentadilla', es_test: false, series: [] },
          // En transición no se usa, pero tampoco es null (4.5).
          { ejercicio_id: 'pre:saltos-cajon', nombre: 'Saltos al cajón', descanso_s: 120, rm_de_id: 'pre:saltos-cajon', es_test: false, series: [] },
        ],
      },
    ]);
    expect(validarDatos({ ...datosIniciales(0), sesiones: [s] })).toEqual([]);
  });

  it('una variante guarda el RM de su base; cambiar el catálogo después no altera el entreno', () => {
    const rumano = { ...de('pre:peso-muerto-rumano') };
    const s = anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-19'), [rumano], catalogo);
    rumano.rm_propio = true;
    rumano.nombre = 'Otro nombre';
    const sec = s.secciones[0]!;
    expect(sec.ejercicios[0]).toMatchObject({ nombre: 'Peso muerto rumano', rm_de_id: 'pre:peso-muerto' });
    expect(anadirEjercicios(crearBorrador('ses_otra', 0, '2026-12-19'), [rumano], catalogo).secciones[0]!.ejercicios[0]).toMatchObject({ rm_de_id: 'pre:peso-muerto-rumano' });
  });

  it('una sección nueva va al final; si ya existe, el ejercicio va detrás de los que hay', () => {
    const velocidad = cargarEjemplo().sesiones[0]!; // solo carrera
    expect(anadirEjercicios(velocidad, [de('pre:press-banca')], catalogo).secciones.map((x) => x.tipo)).toEqual(['carrera', 'gym']);

    const pierna = borradorDel1Dic();
    const s = anadirEjercicios(pierna, [de('pre:press-banca')], catalogo);
    expect(s.secciones.map((x) => x.tipo)).toEqual(['gym', 'horiz', 'vert']);
    expect(s.secciones[0]!.ejercicios.map((e) => e.nombre)).toEqual(['Sentadilla', 'Peso muerto rumano', 'Press banca']);
    expect(pierna.secciones[0]!.ejercicios).toHaveLength(2); // el de antes no cambia
  });

  it('el mismo ejercicio puede salir dos veces', () => {
    const s = anadirEjercicios(borradorDel1Dic(), [de('pre:sentadilla')], catalogo);
    expect(s.secciones[0]!.ejercicios.map((e) => e.ejercicio_id)).toEqual(['pre:sentadilla', 'pre:peso-muerto-rumano', 'pre:sentadilla']);
  });

  it('«Series y rodajes» entra una sola vez, en pista y sin bloques', () => {
    const carrera = de('pre:series-rodajes');
    const s = anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-19'), [carrera, carrera], catalogo);
    expect(s.secciones).toEqual([
      { tipo: 'carrera', ejercicios: [{ ejercicio_id: 'pre:series-rodajes', nombre: 'Series y rodajes', descanso_s: 120, superficie: 'pista', bloques: [] }] },
    ]);
    expect(anadirEjercicios(s, [carrera], catalogo)).toBe(s);
    expect(validarDatos({ ...datosIniciales(0), sesiones: [s] })).toEqual([]);
  });

  it('los saltos y los lanzamientos entran vacíos, cada uno en su sección', () => {
    const s = anadirEjercicios(crearBorrador('ses_nueva', 0, '2026-12-20'), [de('pre:disco'), de('pre:salto-altura'), de('pre:salto-longitud')], catalogo);
    expect(s.secciones).toEqual([
      { tipo: 'lanz', ejercicios: [{ ejercicio_id: 'pre:disco', nombre: 'Disco', descanso_s: 120, objetivo_cm: null, objetivo_peso_g: null, series: [] }] },
      { tipo: 'vert', ejercicios: [{ ejercicio_id: 'pre:salto-altura', nombre: 'Salto de altura', descanso_s: 180, objetivo_cm: null, paso_cm: 5, series: [] }] },
      { tipo: 'horiz', ejercicios: [{ ejercicio_id: 'pre:salto-longitud', nombre: 'Salto de longitud', descanso_s: 180, objetivo_cm: null, series: [] }] },
    ]);
  });
});

describe('terminar un entreno', () => {
  it('cuenta las series pendientes para avisar antes de guardar', () => {
    expect(contarPendientes(borradorDel1Dic())).toBe(2);
  });

  it('lo pendiente pasa a no realizado y se guardan fin y duración', () => {
    const b = borradorDel1Dic();
    const fin = b.inicio_ms + 72 * 60000;
    const r = terminarSesion(b, fin);
    if (!r.ok) throw new Error(r.error);
    expect(r.sesion).toMatchObject({ estado: 'guardada', fin_ms: fin, duracion_s: 4320, actualizado_en: fin });
    expect(contarPendientes(r.sesion)).toBe(0);
    expect(seriesDeSesion(r.sesion).filter((c) => c.serie.estado === 'no_realizada')).toHaveLength(2);
    // El resultado cumple las reglas de una sesión guardada (sección 12).
    const datos = { ...datosIniciales(0), sesiones: [r.sesion] };
    expect(validarDatos(datos)).toEqual([]);
  });

  it('no deja guardar sin título ni guardar dos veces', () => {
    const sinTitulo = { ...borradorDel1Dic(), titulo: '   ' };
    expect(terminarSesion(sinTitulo, 0)).toEqual({ ok: false, error: es.guardar.sinTitulo });
    expect(terminarSesion(cargarEjemplo().sesiones[0]!, 0).ok).toBe(false);
  });

  it('un día de test sin título se guarda como «Test»; con el suyo, con el suyo', () => {
    const b = { ...borradorDel1Dic(), titulo: ' ' };
    const guardado = (s: Sesion) => {
      const r = terminarSesion(s, s.inicio_ms + 1000);
      return r.ok ? r.sesion.titulo : r.error;
    };
    expect(guardado({ ...b, es_dia_test: true })).toBe('Test');
    expect(guardado({ ...b, es_dia_test: true, titulo: 'Test de fuerza' })).toBe('Test de fuerza');
    // No se queda escrito: al apagar el día de test, vuelve a faltar.
    expect([tituloDe({ ...b, es_dia_test: true }), tituloDe({ ...b, es_dia_test: false })]).toEqual(['Test', '']);
  });

  it('quita las secciones que se quedaron sin ejercicios', () => {
    const b = borradorDel1Dic();
    b.secciones.push({ tipo: 'lanz', ejercicios: [] });
    const r = terminarSesion(b, b.inicio_ms + 1000);
    if (!r.ok) throw new Error(r.error);
    expect(r.sesion.secciones.map((s) => s.tipo)).toEqual(['gym', 'horiz', 'vert']);
  });
});

describe('añadir un entreno a posteriori (4.4.1)', () => {
  const HOY_21H = new Date(2026, 11, 13, 21, 0).getTime();

  it('hora por defecto: las 18:00; hoy antes de las 18:00, la hora actual redondeada al cuarto anterior', () => {
    expect(horaPorDefecto('2026-12-02', HOY_21H)).toBe(instanteLocal('2026-12-02', 18, 0));
    expect(horaPorDefecto('2026-12-13', HOY_21H)).toBe(instanteLocal('2026-12-13', 18, 0));
    expect(horaPorDefecto('2026-12-13', new Date(2026, 11, 13, 11, 52).getTime())).toBe(instanteLocal('2026-12-13', 11, 45));
    expect(horaPorDefecto('2026-12-13', new Date(2026, 11, 13, 9, 0).getTime())).toBe(instanteLocal('2026-12-13', 9, 0));
  });

  it('es un borrador con la fecha y la hora elegidas y creado ahora; uno en directo no es a posteriori', () => {
    const b = crearBorradorAPosteriori('ses_pasado', '2026-12-02', instanteLocal('2026-12-02', 10, 0), HOY_21H);
    expect(b).toMatchObject({ estado: 'borrador', fecha: '2026-12-02', inicio_ms: instanteLocal('2026-12-02', 10, 0), creado_en: HOY_21H, duracion_s: null });
    expect(esAPosteriori(b)).toBe(true);
    expect(esAPosteriori(crearBorrador('ses_directo', HOY_21H, '2026-12-13'))).toBe(false);
    expect(validarDatos({ ...datosIniciales(0), sesiones: [b] })).toEqual([]);
  });

  it('al terminarlo, la duración es la que escribió el usuario, no la de entonces a hoy', () => {
    const inicio = instanteLocal('2026-12-02', 10, 0);
    const b = { ...crearBorradorAPosteriori('ses_pasado', '2026-12-02', inicio, HOY_21H), titulo: 'Velocidad' };
    const con = terminarSesion(cambiarDuracion(b, 75 * 60), HOY_21H);
    if (!con.ok) throw new Error(con.error);
    expect(con.sesion).toMatchObject({ estado: 'guardada', duracion_s: 4500, fin_ms: inicio + 4_500_000 });
    // Sin duración: queda vacía y fin = inicio.
    const sin = terminarSesion(b, HOY_21H);
    if (!sin.ok) throw new Error(sin.error);
    expect(sin.sesion).toMatchObject({ duracion_s: null, fin_ms: inicio });
    expect(validarDatos({ ...datosIniciales(0), sesiones: [sin.sesion] })).toEqual([]);
  });

  it('nunca un día futuro ni una hora posterior a ahora', () => {
    expect(errorDeMomento('2026-12-14', instanteLocal('2026-12-14', 8, 0), HOY_21H)).toBe(es.guardar.diaFuturo);
    expect(errorDeMomento('2026-12-13', instanteLocal('2026-12-13', 21, 15), HOY_21H)).toBe(es.guardar.horaFutura);
    expect(errorDeMomento('2026-12-13', instanteLocal('2026-12-13', 20, 45), HOY_21H)).toBeNull();
    expect(errorDeMomento('2026-12-02', instanteLocal('2026-12-02', 23, 0), HOY_21H)).toBeNull();
  });
});

describe('cambiar la hora y la duración de un entreno guardado (4.4.1)', () => {
  it('mover la fecha o la hora mueve el fin lo mismo: la duración no cambia', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const nuevo = instanteLocal('2026-11-29', 9, 30);
    const m = moverInicio(s, '2026-11-29', nuevo);
    expect(m.fecha).toBe('2026-11-29');
    expect(m.inicio_ms).toBe(nuevo);
    expect(m.fin_ms! - m.inicio_ms).toBe(s.fin_ms! - s.inicio_ms);
    expect(m.duracion_s).toBe(s.duracion_s);
  });

  it('cambiar la duración mueve el fin; vacía, fin = inicio', () => {
    const s = cargarEjemplo().sesiones[5]!;
    expect(cambiarDuracion(s, 3600)).toMatchObject({ duracion_s: 3600, fin_ms: s.inicio_ms + 3_600_000 });
    expect(cambiarDuracion(s, null)).toMatchObject({ duracion_s: null, fin_ms: s.inicio_ms });
  });
});

describe('datos de una instalación nueva', () => {
  it('son válidos y traen los 121 predefinidos', () => {
    const d = datosIniciales(1800000000000);
    expect(d.ejercicios).toHaveLength(121);
    expect(validarDatos(d)).toEqual([]);
  });
});

describe('entreno en curso: lo que enseña la pantalla Sesión', () => {
  it('un entreno nuevo está vacío y es válido como borrador', () => {
    const b = crearBorrador('ses_nueva', 1796300000000, '2026-12-13');
    expect(b).toMatchObject({ estado: 'borrador', titulo: '', secciones: [], inicio_ms: 1796300000000, fin_ms: null, es_dia_test: false });
    expect(validarDatos({ ...datosIniciales(0), sesiones: [b] })).toEqual([]);
  });

  it('progreso: lo pendiente falta; lo marcado como no realizado sale de la cuenta', () => {
    const b = borradorDel1Dic();
    const gym = b.secciones[0]!;
    const antes = progresoSeccion(gym);
    expect(antes.total - antes.hechas).toBe(2); // las dos series de sentadilla sin hacer
    expect(progresoSesion(b).total - progresoSesion(b).hechas).toBe(contarPendientes(b));

    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios[0]!.series[4]!.estado = 'no_realizada';
    expect(progresoSeccion(gym)).toEqual({ hechas: antes.hechas, total: antes.total - 1 });
  });

  it('títulos ya usados: sin repetir y el más reciente primero', () => {
    const titulos = titulosUsados(cargarEjemplo().sesiones);
    expect(titulos).toEqual([
      { titulo: 'Pierna + saltos', fecha: '2026-12-01' },
      { titulo: 'Velocidad + lanzamientos', fecha: '2026-11-30' },
      { titulo: 'Tren superior', fecha: '2026-11-26' },
      { titulo: 'Velocidad', fecha: '2026-11-23' },
    ]);
    // Los borradores no cuentan.
    expect(titulosUsados([borradorDel1Dic()])).toEqual([]);
  });

  it('un título nuevo casi igual que uno usado se cambia por el usado (decisión 11)', () => {
    const titulos = titulosUsados(cargarEjemplo().sesiones);
    expect(tituloParecido(titulos, '  pierna+SALTOS ')).toBe('Pierna + saltos');
    expect(tituloParecido(titulos, 'Velocidad y vallas')).toBeNull();
    expect(tituloParecido(titulos, '   ')).toBeNull();
  });

  it('PR provisionales del entreno en curso: los mismos que salen al guardarlo', () => {
    const datos = cargarEjemplo();
    const [borrador] = aplicarPR([datos.sesiones[5]!], new Set());
    const b = { ...borrador!, estado: 'borrador' as const, fin_ms: null, duracion_s: null };
    expect(prsProvisionales(datos.sesiones, datos.referencias, b).sort()).toEqual([
      'ser_1a4f44f9-a651-1445-b9f3-635cf88c422b',
      'ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07',
    ]);
  });
});
