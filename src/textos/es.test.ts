// Los mensajes con parámetros: que cada dato llegue a su sitio.
import { es } from './es';

describe('mensajes con parámetros', () => {
  it('validación: qué debía ser el campo y qué valía', () => {
    expect(es.validacion.debeSer(es.validacion.esperado.enteroPositivo, -3)).toBe('debe ser un entero positivo (vale -3)');
    expect(es.validacion.debeSer(es.validacion.esperado.textoNoVacio, undefined)).toBe('debe ser un texto no vacío (falta)');
    expect(es.validacion.debeSer(es.validacion.unoDe(['pista', 'calle']), 'tierra')).toBe('debe ser uno de: pista, calle (vale "tierra")');
    expect(es.validacion.noEsLunes('2026-11-24')).toBe('2026-11-24 no es lunes');
    expect(es.validacion.formaClave('60 metros', es.validacion.formasClave.vert)).toBe('«60 metros» no tiene la forma ejercicio_id|clavos');
  });

  it('importar: versiones de la copia y de la app', () => {
    expect(es.importar.versionMasNueva(2, 1)).toBe(
      'La copia es de una versión más nueva de la app (esquema 2; esta app usa el 1). Actualiza la app para importarla.',
    );
    expect(es.importar.faltaMigracion(2)).toBe('Falta la migración de la versión 2 a la 3.');
    expect(es.importar.motivoCopiaMigracion(1, 2)).toBe('antes de migrar del esquema 1 al 2');
  });

  it('sesión: plurales y contadores', () => {
    expect(es.sesion.ejercicios(1)).toBe('1 ejercicio');
    expect(es.sesion.ejercicios(3)).toBe('3 ejercicios');
    expect(es.sesion.contador(5, 11, 'horiz')).toBe('5 / 11 intentos');
    expect(es.sesion.contador(1, 1, 'gym')).toBe('1 / 1 serie');
    expect(es.sesion.contador(0, 4, 'lanz')).toBe('0 / 4 lanzamientos');
    expect(es.sesion.quedanPendientes(1)).toBe('Queda 1 pendiente');
    expect(es.sesion.quedanPendientes(3)).toBe('Quedan 3 pendientes');
    expect(es.sesion.hojaDescartar.aviso(0)).toBe('Se borra el entreno y no se puede deshacer.');
    expect(es.sesion.hojaDescartar.aviso(1)).toBe('Se borra la serie hecha y no se puede deshacer.');
    expect(es.sesion.hojaDescartar.aviso(20)).toBe('Se borran las 20 series hechas y no se puede deshacer.');
    expect(es.sesion.detalle.apoyos(12)).toBe('12 apoyos');
  });

  it('inicio: progreso del objetivo y día elegido', () => {
    expect(es.inicio.progreso('63 %', '0,22 s')).toBe('63 % del camino · te faltan 0,22 s');
    expect(es.inicio.continuarSub('18:05', '')).toBe('Empezado a las 18:05');
    expect(es.inicio.continuarSub('18:05', 'Velocidad')).toBe('Velocidad · empezado a las 18:05');
  });

  it('inicio: titular neutro, contador de la semana y días con varios entrenos', () => {
    expect(es.inicio.titularHoy(0, false)).toBe('Aún no has entrenado hoy');
    expect(es.inicio.titularHoy(0, true)).toBe('Hoy: entreno en curso');
    expect(es.inicio.titularHoy(1, true)).toBe('Hoy: 1 entreno hecho');
    expect(es.inicio.titularHoy(2, false)).toBe('Hoy: 2 entrenos hechos');
    expect(es.inicio.estaSemana(0)).toBe('Esta semana: 0 entrenos');
    expect(es.inicio.estaSemana(1)).toBe('Esta semana: 1 entreno');
    expect(es.inicio.estaSemana(7)).toBe('Esta semana: 7 entrenos');
    expect(es.inicio.etiquetaSemana('Carga 1')).toBe('Semana · Carga 1');
    expect(es.inicio.diaAria('lunes, 30 de noviembre', 0)).toBe('lunes, 30 de noviembre');
    expect(es.inicio.diaAria('lunes, 30 de noviembre', 2)).toBe('lunes, 30 de noviembre · 2 entrenos');
  });
});
