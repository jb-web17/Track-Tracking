import { es } from '../textos/es';
import { cargarEjemplo } from './ayuda-pruebas';
import type { Ejercicio, EjercicioGym, Referencia, SerieGym, SerieHoriz } from './tipos';
import { validarCopia, type ErrorValidacion } from './validacion';

// Todas las pruebas parten de pruebas/ejemplo_v1.json. Las de error cambian un
// solo campo del archivo y comprueban que la validación lo señala.

const rutas = (errores: ErrorValidacion[]) => errores.map((e) => e.ruta);

/** Atajos a partes concretas del archivo de ejemplo. */
function partes() {
  const copia = cargarEjemplo();
  const pierna = copia.sesiones[1]!; // 2026-11-24 «Pierna + saltos»
  const sentadilla = pierna.secciones[0]!.ejercicios[0]! as { series: SerieGym[] };
  const longitud = pierna.secciones[1]!.ejercicios[0]! as { series: SerieHoriz[] };
  return { copia, pierna, sentadilla, longitud };
}

describe('validación de la copia de referencia', () => {
  it('ejemplo_v1.json es válido', () => {
    expect(validarCopia(cargarEjemplo())).toEqual([]);
  });

  it('conserva sin error los campos desconocidos (principio 8)', () => {
    const copia = cargarEjemplo() as unknown as Record<string, unknown> & { sesiones: Record<string, unknown>[] };
    copia.sesiones[0]!.campo_de_una_version_futura = { lo_que_sea: 1 };
    expect(validarCopia(copia)).toEqual([]);
  });
});

describe('errores que la validación detecta', () => {
  it('cabecera de la copia', () => {
    const copia = cargarEjemplo() as unknown as Record<string, unknown>;
    copia.formato = 'otra-app';
    expect(rutas(validarCopia(copia))).toContain('formato');
  });

  it('estado que no pertenece a su sección', () => {
    const { copia, sentadilla } = partes();
    (sentadilla.series[0] as { estado: string }).estado = 'nulo';
    expect(rutas(validarCopia(copia))).toContain('sesiones[1].secciones[0].ejercicios[0].series[0].estado');
  });

  it('un nulo con marca y un intento válido sin marca', () => {
    const { copia, longitud } = partes();
    longitud.series[2]!.distancia_cm = 600; // la serie 2 es un nulo
    longitud.series[0]!.distancia_cm = null; // la serie 0 está hecha
    const r = rutas(validarCopia(copia));
    expect(r).toContain('sesiones[1].secciones[1].ejercicios[0].series[2].distancia_cm');
    expect(r).toContain('sesiones[1].secciones[1].ejercicios[0].series[0].distancia_cm');
  });

  it('una serie de carrera hecha puede no tener tiempo, pero un tiempo de 0 no vale', () => {
    const copia = cargarEjemplo();
    const sec = copia.sesiones[0]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('se esperaba carrera');
    sec.ejercicios[0]!.bloques[0]!.series[0]!.tiempo_cs = null;
    expect(validarCopia(copia)).toEqual([]);
    sec.ejercicios[0]!.bloques[0]!.series[0]!.tiempo_cs = 0;
    expect(rutas(validarCopia(copia))).toContain('sesiones[0].secciones[0].ejercicios[0].bloques[0].series[0].tiempo_cs');
  });

  it('kg que no son múltiplo de 0,25 y PR de gimnasio sin test', () => {
    const { copia, sentadilla } = partes();
    sentadilla.series[0]!.kg = 90.1;
    sentadilla.series[1]!.pr = true;
    const r = rutas(validarCopia(copia));
    expect(r).toContain('sesiones[1].secciones[0].ejercicios[0].series[0].kg');
    expect(r).toContain('sesiones[1].secciones[0].ejercicios[0].series[1].pr');
  });

  it('una sesión guardada con series pendientes', () => {
    const { copia, sentadilla } = partes();
    sentadilla.series[4]!.estado = 'pendiente';
    expect(rutas(validarCopia(copia))).toContain('sesiones[1].secciones[0].ejercicios[0].series[4].estado');
  });

  it('dos borradores', () => {
    const copia = cargarEjemplo();
    copia.sesiones[4]!.estado = 'borrador';
    copia.sesiones[5]!.estado = 'borrador';
    expect(rutas(validarCopia(copia))).toContain('sesiones');
  });

  it('semana que no empieza en lunes y semana repetida', () => {
    const copia = cargarEjemplo();
    copia.semanas[1]!.fecha_inicio = '2026-11-23';
    copia.semanas[0]!.fecha_inicio = '2026-11-24';
    const errores = validarCopia(copia);
    expect(errores.find((e) => e.ruta === 'semanas[0].fecha_inicio')?.mensaje).toBe(es.validacion.noEsLunes('2026-11-24'));
    copia.semanas[0]!.fecha_inicio = '2026-11-23';
    expect(validarCopia(copia).find((e) => e.ruta === 'semanas[1].fecha_inicio')?.mensaje).toBe(es.validacion.semanaRepetida('2026-11-23', 0));
  });

  it('referencia de gimnasio con un ejercicio que no existe (sección 12)', () => {
    const copia = cargarEjemplo();
    copia.referencias[0]!.clave = 'usr:no-existe';
    expect(validarCopia(copia).find((e) => e.ruta === 'referencias[0].clave')?.mensaje).toBe(es.validacion.ejercicioNoExiste('usr:no-existe'));
  });

  it('una referencia de gimnasio puede apuntar a un predefinido que no viene en el archivo', () => {
    const copia = cargarEjemplo();
    copia.referencias[0]!.clave = 'pre:peso-muerto'; // está en el anexo A, no en el archivo
    expect(validarCopia(copia)).toEqual([]);
  });

  it('referencia de carrera con clave mal formada y serie_id inexistente', () => {
    const copia = cargarEjemplo();
    copia.referencias[2]!.clave = '60|si';
    copia.referencias[2]!.serie_id = 'ser_no-existe';
    const r = rutas(validarCopia(copia));
    expect(r).toContain('referencias[2].clave');
    expect(r).toContain('referencias[2].serie_id');
  });

  it('un ejercicio en una sección que no es la suya', () => {
    const { copia, pierna } = partes();
    pierna.secciones[1]!.ejercicios[0]!.ejercicio_id = 'pre:sentadilla'; // en saltos horizontales
    expect(rutas(validarCopia(copia))).toContain('sesiones[1].secciones[1].ejercicios[0].ejercicio_id');
  });

  it('dos ejercicios con el mismo nombre normalizado', () => {
    const copia = cargarEjemplo();
    copia.ejercicios[2]!.nombre = 'SENTADILLA A 90';
    expect(rutas(validarCopia(copia))).toContain('ejercicios[2].nombre');
  });

  describe('familias y «% sobre el RM de» (4.2, esquema v2)', () => {
    /** El ejemplo con un ejercicio de gimnasio propio más, copiado de la sentadilla. */
    function con(cambios: Partial<Ejercicio>) {
      const copia = cargarEjemplo();
      copia.ejercicios.push({ ...copia.ejercicios[1]!, id: 'usr:profunda', nombre: 'Sentadilla profunda', predefinido: false, ...cambios });
      return { copia, ruta: `ejercicios[${copia.ejercicios.length - 1}]` };
    }
    const mensaje = (errores: ErrorValidacion[], ruta: string) => errores.find((e) => e.ruta === ruta)?.mensaje;

    it('una variante cuelga de una base, también si es un predefinido que no viene en el archivo', () => {
      expect(validarCopia(con({ base_id: 'pre:sentadilla' }).copia)).toEqual([]);
      expect(validarCopia(con({ base_id: 'pre:peso-muerto' }).copia)).toEqual([]);
    });

    it('una variante no cuelga de otra variante ni de sí misma', () => {
      const { copia, ruta } = con({ base_id: 'pre:sentadilla' });
      copia.ejercicios.push({ ...copia.ejercicios.at(-1)!, id: 'usr:pausa', nombre: 'Sentadilla con pausa', base_id: 'usr:profunda' });
      expect(validarCopia(copia)).toEqual([{ ruta: 'ejercicios[9].base_id', mensaje: es.validacion.baseEsVariante('usr:profunda') }]);
      copia.ejercicios[8]!.base_id = 'usr:profunda';
      expect(rutas(validarCopia(copia))).toContain(`${ruta}.base_id`);
    });

    it('con carga lleva tipo_gym y rm_propio (sí o no); en transición, rm_propio sobra', () => {
      for (const rm_propio of [true, false]) expect(validarCopia(con({ base_id: 'pre:sentadilla', rm_propio }).copia)).toEqual([]);
      const { copia, ruta } = con({});
      const e = copia.ejercicios.at(-1)!;
      delete e.rm_propio;
      expect(rutas(validarCopia(copia))).toEqual([`${ruta}.rm_propio`]);
      e.tipo_gym = 'transicion';
      expect(validarCopia(copia)).toEqual([]);
      e.rm_propio = false;
      expect(mensaje(validarCopia(copia), `${ruta}.rm_propio`)).toBe(es.validacion.transicionConRm);
      Object.assign(e, { tipo_gym: 'principal' });
      expect(rutas(validarCopia(copia))).toContain(`${ruta}.tipo_gym`);
    });

    it('en la sesión va siempre resuelto, y es de gimnasio', () => {
      const { copia, pierna } = partes();
      const ej = pierna.secciones[0]!.ejercicios[0] as EjercicioGym;
      const ruta = 'sesiones[1].secciones[0].ejercicios[0].rm_de_id';
      (ej as unknown as Record<string, unknown>).rm_de_id = null;
      expect(rutas(validarCopia(copia))).toEqual([ruta]);
      ej.rm_de_id = 'pre:salto-longitud';
      expect(rutas(validarCopia(copia))).toEqual([ruta]);
      ej.rm_de_id = 'pre:press-banca';
      expect(validarCopia(copia)).toEqual([]);
    });
  });

  it('ids repetidos', () => {
    const copia = cargarEjemplo();
    copia.sesiones[1]!.id = copia.sesiones[0]!.id;
    expect(rutas(validarCopia(copia))).toContain('sesiones[1].id');
  });
});

describe('RIR, tests por ejercicio y los tres RM (esquema v6)', () => {
  const SERIE = 'sesiones[1].secciones[0].ejercicios[0].series[0]';

  it('el RIR va de 0 a 4 o es null, y solo en una serie hecha', () => {
    for (const rir of [0, 4, null]) {
      const { copia, sentadilla } = partes();
      sentadilla.series[0]!.rir = rir;
      expect(validarCopia(copia), String(rir)).toEqual([]);
    }
    for (const rir of [5, -1, 1.5, undefined]) {
      const { copia, sentadilla } = partes();
      Object.assign(sentadilla.series[0]!, { rir });
      expect(rutas(validarCopia(copia)), String(rir)).toEqual([`${SERIE}.rir`]);
    }
    const { copia, sentadilla } = partes();
    Object.assign(sentadilla.series[0]!, { estado: 'no_realizada', reps: null, kg: null, rir: 1 });
    expect(validarCopia(copia)).toEqual([{ ruta: `${SERIE}.rir`, mensaje: es.validacion.rirSinHacer }]);
  });

  it('una serie de test necesita que su ejercicio lo sea; al revés, no', () => {
    const { copia, pierna, sentadilla } = partes();
    const ej = pierna.secciones[0]!.ejercicios[0] as EjercicioGym;
    ej.es_test = true;
    expect(validarCopia(copia)).toEqual([]);
    sentadilla.series[0]!.es_test = true;
    expect(validarCopia(copia)).toEqual([]);
    ej.es_test = false;
    expect(validarCopia(copia)).toEqual([{ ruta: `${SERIE}.es_test`, mensaje: es.validacion.testSinEjercicio }]);
  });

  describe('la marca de un test', () => {
    /** La marca de sentadilla del ejemplo como un 3 × 110 con RIR 1, estimado con RIR hasta el instante 1000 y real después. */
    function con(cambios: Partial<Referencia>) {
      const copia = cargarEjemplo();
      Object.assign(copia.referencias[0]!, {
        valor: 110,
        metodo: 'real',
        reps_test: 3,
        test_gym: { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: 1 } },
        elecciones: [{ metodo: 'epley_rir', desde_ms: null }, { metodo: 'real', desde_ms: 1000 }],
        ...cambios,
      });
      return validarCopia(copia);
    }
    const error = (campo: string, mensaje: string) => [{ ruta: `referencias[0].${campo}`, mensaje }];
    const sinRir = { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: null } };

    it('es válida con sus elecciones en orden, y el valor y el método son los de la última', () => {
      expect(con({})).toEqual([]);
      expect(con({ metodo: 'epley_rir', valor: 124.75, elecciones: [{ metodo: 'epley_rir', desde_ms: null }] })).toEqual([]);
      expect(con({ valor: 124.75 })).toEqual(error('valor', es.validacion.valorDeOtraEleccion));
      expect(con({ metodo: 'epley' })).toEqual(error('valor', es.validacion.valorDeOtraEleccion));
    });

    it('la primera elección cuenta desde el test, y las demás van en orden', () => {
      const real = (desde_ms: number | null) => ({ metodo: 'real' as const, desde_ms });
      expect(con({ elecciones: [real(1000)] })).toEqual(error('elecciones[0].desde_ms', es.validacion.primeraEleccion));
      expect(con({ elecciones: [real(null), real(2000), real(1000)] })).toEqual(error('elecciones[2].desde_ms', es.validacion.eleccionesDesordenadas));
      expect(con({ elecciones: [real(null), real(null)] }).map((e) => e.ruta)).toEqual(['referencias[0].elecciones[1].desde_ms']);
      expect(con({ elecciones: [] })).toEqual(error('elecciones', es.validacion.testSinElecciones));
    });

    it('no se puede elegir «con RIR» si no se apuntó', () => {
      expect(con({ test_gym: sinRir })).toEqual(error('elecciones[0].metodo', es.validacion.eleccionImposible));
      expect(con({ test_gym: null, elecciones: [], metodo: 'epley_rir' })).toEqual(error('test_gym', es.validacion.conRirSinTest));
    });

    it('solo en gimnasio y nunca escrita a mano; sin las series del test, sin elecciones', () => {
      expect(con({ metodo: 'manual' })).toEqual(error('test_gym', es.validacion.testGymFuera));
      expect(con({ test_gym: null })).toEqual(error('elecciones', es.validacion.eleccionesSinTest));
      expect(con({ test_gym: null, elecciones: [] })).toEqual([]);
      expect(con({ test_gym: { real: { kg: 110.1, reps: 3 }, estimado: null } }).map((e) => e.ruta)).toEqual(['referencias[0].test_gym']);
    });
  });
});
