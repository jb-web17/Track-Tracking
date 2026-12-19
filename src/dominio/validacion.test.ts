import { es } from '../textos/es';
import { cargarEjemplo } from './ayuda-pruebas';
import type { Ejercicio, EjercicioGym, SerieGym, SerieHoriz } from './tipos';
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

  it('una serie de carrera hecha sin tiempo', () => {
    const copia = cargarEjemplo();
    const sec = copia.sesiones[0]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('se esperaba carrera');
    sec.ejercicios[0]!.bloques[0]!.series[0]!.tiempo_cs = null;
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

    it('una variante cuelga de un principal, también si es un predefinido que no viene en el archivo', () => {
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

    it('el RM puede ser el suyo (null) o el de otro ejercicio de gimnasio que se mida', () => {
      expect(validarCopia(con({ rm_de_id: null }).copia)).toEqual([]);
      expect(validarCopia(con({ rm_de_id: 'pre:sentadilla' }).copia)).toEqual([]);
      for (const id of ['usr:profunda', 'pre:saltos-cajon', 'pre:salto-longitud', 'usr:no-existe']) {
        const { copia, ruta } = con({ rm_de_id: id });
        expect(mensaje(validarCopia(copia), `${ruta}.rm_de_id`), id).toBe(es.validacion.debeSer(es.validacion.esperado.rmDeId, id));
      }
    });

    it('si falta el campo, es un error; en transición, lo es que lo lleve', () => {
      const { copia, ruta } = con({});
      delete copia.ejercicios.at(-1)!.rm_de_id;
      expect(rutas(validarCopia(copia))).toEqual([`${ruta}.rm_de_id`]);
      copia.ejercicios.at(-1)!.rol = 'transicion';
      expect(validarCopia(copia)).toEqual([]);
      copia.ejercicios.at(-1)!.rm_de_id = 'pre:sentadilla';
      expect(mensaje(validarCopia(copia), `${ruta}.rm_de_id`)).toBe(es.validacion.transicionConRm);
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
