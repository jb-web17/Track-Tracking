import { es } from '../../textos/es';
import { datosDelEjemplo, textoEjemplo } from '../../dominio/ayuda-pruebas';
import { datosIniciales } from '../../dominio/ajustes';
import { importarFusionando, type InformeFusion } from '../../dominio/copia';
import { avisoReemplazar, cuandoCopiaAutomatica, erroresVisibles, estadoCopia, importarArchivo, leerArchivo, lineasInforme, mensajeCopia, resumenArchivo } from './logica';

const AHORA = 1796300000000;
const A_LAS_1930 = new Date(2026, 11, 13, 19, 30).getTime();
const EL_10_DIC = new Date(2026, 11, 10, 8, 0).getTime();

describe('pantalla «Tus datos»', () => {
  it('estado de la copia', () => {
    expect(estadoCopia({ ultima_copia_ms: null, cambios_sin_copia_desde_ms: null, aviso_copia_pospuesto_hasta_ms: null })).toEqual([
      'Aún no has guardado ninguna copia.',
    ]);
    expect(estadoCopia({ ultima_copia_ms: null, cambios_sin_copia_desde_ms: EL_10_DIC, aviso_copia_pospuesto_hasta_ms: null })).toEqual([
      'Aún no has guardado ninguna copia.',
      'Hay cambios sin copiar desde el jueves, 10 dic.',
    ]);
    expect(estadoCopia({ ultima_copia_ms: A_LAS_1930, cambios_sin_copia_desde_ms: null, aviso_copia_pospuesto_hasta_ms: null })).toEqual([
      'Última copia: domingo, 13 dic a las 19:30.',
      'Todo lo de este móvil está en esa copia.',
    ]);
  });

  it('del archivo con errores se enseñan los cinco primeros y se cuentan los demás', () => {
    const errores = Array.from({ length: 7 }, (_, i) => ({ ruta: `sesiones[${i}]`, mensaje: 'mal' }));
    const { visibles, resto } = erroresVisibles(errores);
    expect(visibles.map((e) => e.ruta)).toEqual(['sesiones[0]', 'sesiones[1]', 'sesiones[2]', 'sesiones[3]', 'sesiones[4]']);
    expect(resto).toBe(2);
    expect(es.datos.importar.masErrores(resto)).toBe('… y 2 errores más.');
    expect(erroresVisibles(errores.slice(0, 1)).resto).toBe(0);
  });

  it('resumen del archivo antes de importarlo (ejemplo_v1: 6 entrenos y 3 marcas)', () => {
    expect(resumenArchivo(datosDelEjemplo(), A_LAS_1930)).toBe('Copia del domingo, 13 dic: 6 entrenos y 3 marcas.');
  });

  it('la hoja roja dice qué se pierde, el entreno en curso y que antes se guarda una copia automática', () => {
    const ejemplo = datosDelEjemplo();
    const enCurso = { ...ejemplo.sesiones[0]!, estado: 'borrador' as const, titulo: '', inicio_ms: A_LAS_1930 };
    expect(avisoReemplazar(ejemplo, datosIniciales(AHORA), enCurso)).toEqual([
      'Se borrará todo lo de este móvil (6 entrenos) y se pondrá lo de la copia (0 entrenos).',
      'También se perderá el entreno en curso (Entreno sin título, empezado a las 19:30).',
      es.datos.importar.hoja.copiaAntes,
    ]);
    expect(avisoReemplazar(null, ejemplo, null)).toEqual([
      'Se borrará todo lo de este móvil (0 entrenos) y se pondrá lo de la copia (6 entrenos).',
      es.datos.importar.hoja.copiaAntes,
    ]);
  });

  it('informe de la fusión: el ejemplo en un móvil recién instalado', () => {
    const r = importarFusionando(datosIniciales(AHORA), datosDelEjemplo(), AHORA);
    if (!r.ok) throw new Error('la fusión debía salir bien');
    expect(lineasInforme(r.informe)).toEqual(['6 entrenos nuevos', '2 semanas nuevas', '3 marcas nuevas', '1 ciclo nuevo']);
  });

  it('informe de la fusión: actualizados, singulares y choques; y si no cambió nada', () => {
    const cero = { ejercicios: 0, ciclos: 0, semanas: 0, sesiones: 0, referencias: 0, competiciones: 0 };
    const informe: InformeFusion = {
      nuevos: { ...cero, sesiones: 1 },
      actualizados: { ...cero, sesiones: 2, semanas: 1 },
      choques: [{ entidad: 'semanas', ganador: 'sem_b', descartado: 'sem_a' }],
      renombrados: [{ id: 'usr:comba', antes: 'Comba', despues: 'Comba (2)' }],
    };
    expect(lineasInforme(informe)).toEqual([
      '1 entreno nuevo y 2 entrenos actualizados',
      '1 semana actualizada',
      '1 dato estaba repetido (mismo nombre, misma semana o dos entrenos en curso): se ha quedado el más reciente.',
      '«Comba» se llamaba igual que otro ejercicio de otro tipo: ahora se llama «Comba (2)».',
    ]);
    expect(lineasInforme({ nuevos: cero, actualizados: cero, choques: [], renombrados: [] })).toEqual(['La copia no traía nada nuevo.']);
  });

  it('qué pasó al guardar la copia: guardada, cancelada o error (también en el aviso de Inicio)', () => {
    expect(mensajeCopia('compartido')).toEqual({ texto: 'Copia guardada.', tono: 'ok' });
    expect(mensajeCopia('descargado')).toEqual({ texto: 'Copia guardada.', tono: 'ok' });
    expect(mensajeCopia('cancelado')).toEqual({ texto: es.datos.copia.cancelada, tono: 'neutro' });
    expect(mensajeCopia('error')).toEqual({ texto: es.datos.copia.error, tono: 'error' });
  });

  it('fecha de una copia automática', () => {
    expect(cuandoCopiaAutomatica(A_LAS_1930)).toBe('domingo, 13 dic, 19:30');
  });
});

describe('«Tus datos»: si leer o importar falla, se dice y no se queda esperando', () => {
  it('el archivo de ejemplo se lee y queda listo para importar', async () => {
    const r = await leerArchivo({ text: async () => textoEjemplo() });
    expect(r.fase).toBe('lista');
  });

  it('un archivo que el móvil no puede leer da un error, no «Leyendo…»', async () => {
    const r = await leerArchivo({ text: () => Promise.reject(new DOMException('No se puede leer', 'NotReadableError')) });
    expect(r).toEqual({ fase: 'fallo', texto: es.datos.importar.falloLeer });
  });

  it('un archivo que no es una copia enseña sus errores', async () => {
    const r = await leerArchivo({ text: async () => '{ esto no es JSON' });
    expect(r.fase).toBe('errores');
  });

  it('si la importación falla, se dice que los datos no han cambiado', async () => {
    const r = await importarArchivo(() => Promise.reject(new Error('QuotaExceededError')), textoEjemplo(), 'fusionar');
    expect(r).toEqual({ fase: 'fallo', texto: es.datos.importar.falloImportar });
  });

  it('si sale bien, el informe; si la copia trae errores, los errores', async () => {
    const informe = { nuevos: { ejercicios: 0, ciclos: 1, semanas: 0, sesiones: 2, referencias: 0, competiciones: 0 }, actualizados: { ejercicios: 0, ciclos: 0, semanas: 0, sesiones: 0, referencias: 0, competiciones: 0 }, choques: [], renombrados: [] } satisfies InformeFusion;
    const bien = await importarArchivo(async () => ({ ok: true, datos: datosIniciales(AHORA), informe }), '', 'fusionar');
    expect(bien).toEqual({ fase: 'hecho', lineas: [es.datos.importar.fusionado, '2 entrenos nuevos', '1 ciclo nuevo'] });
    const reemplazo = await importarArchivo(async () => ({ ok: true, datos: datosIniciales(AHORA), informe }), '', 'reemplazar');
    expect(reemplazo).toEqual({ fase: 'hecho', lineas: [es.datos.importar.reemplazado] });
    const renombrados = [{ id: 'usr:comba', antes: 'Comba', despues: 'Comba (2)' }];
    const conRenombrado = await importarArchivo(async () => ({ ok: true, datos: datosIniciales(AHORA), informe: { ...informe, renombrados } }), '', 'reemplazar');
    expect(conRenombrado).toEqual({ fase: 'hecho', lineas: [es.datos.importar.reemplazado, es.datos.informe.renombrado('Comba', 'Comba (2)')] });
    const mal = await importarArchivo(async () => ({ ok: false, errores: [{ ruta: 'x', mensaje: 'mal' }] }), '', 'fusionar');
    expect(mal).toEqual({ fase: 'errores', errores: [{ ruta: 'x', mensaje: 'mal' }] });
  });
});
