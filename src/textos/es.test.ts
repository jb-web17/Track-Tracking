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
});
