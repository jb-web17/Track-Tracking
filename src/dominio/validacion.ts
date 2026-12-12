// Validación de datos (sección 12 y enumerados de las secciones 4 a 6).
// Recibe `unknown` (lo leído de un archivo) y devuelve la lista de errores.
// Los campos desconocidos no son error: se conservan (principio 8).
import { ESTADOS_POR_SECCION, IDS_PREDEFINIDOS, normalizarNombre, PREDEFINIDOS, seccionDeTipo } from './catalogo';
import { esFechaValida, esLunes } from './fechas';
import { FORMATO_COPIA, SECCIONES, TIPOS_EJERCICIO, type SeccionId, type TipoEjercicio } from './tipos';

export interface ErrorValidacion {
  /** Dónde está el error, por ejemplo `sesiones[2].secciones[0].ejercicios[1].series[3].estado`. */
  ruta: string;
  mensaje: string;
}

type Obj = Record<string, unknown>;

const esObjeto = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const esEntero = (v: unknown): v is number => Number.isInteger(v);
const esEnteroPositivo = (v: unknown): v is number => esEntero(v) && v > 0;
const esEnteroNoNegativo = (v: unknown): v is number => esEntero(v) && v >= 0;
const esTexto = (v: unknown): v is string => typeof v === 'string';
const esTextoNoVacio = (v: unknown): v is string => esTexto(v) && v.trim() !== '';
const esBooleano = (v: unknown): v is boolean => typeof v === 'boolean';
/** Múltiplo de 0,25: en binario 0,25 es exacto, así que `v × 4` da un entero sin error. */
const esMultiplo025 = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v * 4);

const ROLES = ['principal', 'complementario', 'transicion'];
const PATRONES = ['empuje', 'traccion'];
const ZONAS = ['superior', 'inferior'];
const MODALIDADES = ['peso_libre', 'maquina', 'calistenia'];
const GESTOS = ['completo', 'parado'];
const METODOS = ['real', 'epley', 'manual'];
const ORIGENES = ['entreno', 'test', 'competicion'];

/** Recoge errores y lleva las comprobaciones de tipo más repetidas. */
class Revisor {
  errores: ErrorValidacion[] = [];

  error(ruta: string, mensaje: string) {
    this.errores.push({ ruta, mensaje });
  }

  campo(o: Obj, ruta: string, nombre: string, ok: (v: unknown) => boolean, debeSer: string): boolean {
    if (ok(o[nombre])) return true;
    const valor = o[nombre] === undefined ? 'falta' : `vale ${JSON.stringify(o[nombre])}`;
    this.error(`${ruta}.${nombre}`, `debe ser ${debeSer} (${valor})`);
    return false;
  }

  enumerado(o: Obj, ruta: string, nombre: string, valores: readonly string[]): boolean {
    return this.campo(o, ruta, nombre, (v) => valores.includes(v as string), `uno de: ${valores.join(', ')}`);
  }

  registro(o: Obj, ruta: string) {
    this.campo(o, ruta, 'id', esTextoNoVacio, 'un texto no vacío');
    this.campo(o, ruta, 'creado_en', esEnteroNoNegativo, 'un instante en milisegundos');
    this.campo(o, ruta, 'actualizado_en', esEnteroNoNegativo, 'un instante en milisegundos');
  }

  /** Comprueba que los `id` no se repiten dentro de una entidad. */
  idsUnicos(lista: unknown[], ruta: string) {
    const vistos = new Set<unknown>();
    lista.forEach((r, i) => {
      if (!esObjeto(r) || !esTextoNoVacio(r.id)) return;
      if (vistos.has(r.id)) this.error(`${ruta}[${i}].id`, `el id «${r.id}» está repetido`);
      vistos.add(r.id);
    });
  }
}

const textoONulo = (v: unknown) => v === null || esTexto(v);
const enteroPositivoONulo = (v: unknown) => v === null || esEnteroPositivo(v);
const rpeValido = (v: unknown) => v === null || (esEntero(v) && v >= 1 && v <= 10);
const recuperacionValida = (v: unknown) => esEntero(v) && v >= 0 && v <= 1200;

/** Lo que la validación necesita saber del catálogo: tipo y rol de cada ejercicio. */
interface InfoEjercicio {
  tipo: TipoEjercicio;
  rol?: string;
}

function catalogoConocido(ejercicios: unknown[]): Map<string, InfoEjercicio> {
  const mapa = new Map<string, InfoEjercicio>();
  // Los predefinidos que no vengan en el archivo se vuelven a crear (11.2, punto 5).
  for (const p of PREDEFINIDOS) mapa.set(p.id, { tipo: p.tipo, rol: p.rol });
  for (const e of ejercicios) {
    if (esObjeto(e) && esTexto(e.id) && TIPOS_EJERCICIO.includes(e.tipo as TipoEjercicio)) {
      mapa.set(e.id, { tipo: e.tipo as TipoEjercicio, rol: esTexto(e.rol) ? e.rol : undefined });
    }
  }
  return mapa;
}

// ---------------------------------------------------------------------------

/** Valida una copia de seguridad completa: cabecera (11.1) y datos. */
export function validarCopia(copia: unknown): ErrorValidacion[] {
  const r = new Revisor();
  if (!esObjeto(copia)) {
    r.error('copia', 'no es un objeto JSON');
    return r.errores;
  }
  if (copia.formato !== FORMATO_COPIA) r.error('formato', `debe ser «${FORMATO_COPIA}»`);
  r.campo(copia, 'copia', 'version_esquema', esEnteroPositivo, 'un entero positivo');
  r.campo(copia, 'copia', 'exportado_en', esEnteroNoNegativo, 'un instante en milisegundos');
  return [...r.errores, ...validarDatos(copia)];
}

/** Valida el conjunto de datos (ajustes y las seis listas de entidades). */
export function validarDatos(datos: unknown): ErrorValidacion[] {
  const r = new Revisor();
  if (!esObjeto(datos)) {
    r.error('datos', 'no es un objeto');
    return r.errores;
  }

  const listas: Record<string, unknown[]> = {};
  for (const nombre of ['ejercicios', 'ciclos', 'semanas', 'sesiones', 'referencias', 'competiciones']) {
    const v = datos[nombre];
    if (Array.isArray(v)) listas[nombre] = v;
    else {
      r.error(nombre, 'debe ser una lista');
      listas[nombre] = [];
    }
    r.idsUnicos(listas[nombre]!, nombre);
  }

  if (esObjeto(datos.ajustes)) validarAjustes(r, datos.ajustes);
  else r.error('ajustes', 'debe ser un objeto');

  const catalogo = catalogoConocido(listas.ejercicios!);
  validarEjercicios(r, listas.ejercicios!);
  validarCiclosYSemanas(r, listas.ciclos!, listas.semanas!);
  const idsSeries = validarSesiones(r, listas.sesiones!, catalogo);
  validarReferencias(r, listas.referencias!, catalogo, idsSeries);
  listas.competiciones!.forEach((c, i) => {
    if (esObjeto(c)) r.registro(c, `competiciones[${i}]`);
    else r.error(`competiciones[${i}]`, 'debe ser un objeto');
  });

  return r.errores;
}

// ---------------------------------------------------------------------------

function validarAjustes(r: Revisor, a: Obj) {
  const ruta = 'ajustes';
  r.registro(a, ruta);
  r.campo(a, ruta, 'version_esquema', esEnteroPositivo, 'un entero positivo');
  r.campo(a, ruta, 'nombre_atleta', textoONulo, 'un texto o null');
  if (a.objetivo !== null) {
    if (!esObjeto(a.objetivo)) r.error(`${ruta}.objetivo`, 'debe ser un objeto o null');
    else {
      const o = a.objetivo;
      const ro = `${ruta}.objetivo`;
      r.campo(o, ro, 'prueba', esTextoNoVacio, 'un texto no vacío');
      r.campo(o, ro, 'distancia_m', esEnteroPositivo, 'un entero positivo (metros)');
      r.campo(o, ro, 'inicio_cs', esEnteroPositivo, 'un entero positivo (centésimas)');
      r.campo(o, ro, 'meta_cs', esEnteroPositivo, 'un entero positivo (centésimas)');
      r.campo(o, ro, 'fecha_limite', esFechaValida, 'una fecha AAAA-MM-DD');
    }
  }
  if (!esObjeto(a.objetivos_distancia_cs)) r.error(`${ruta}.objetivos_distancia_cs`, 'debe ser un objeto');
  else {
    for (const [dist, cs] of Object.entries(a.objetivos_distancia_cs)) {
      if (!/^[1-9]\d*$/.test(dist) || !esEnteroPositivo(cs)) {
        r.error(`${ruta}.objetivos_distancia_cs.${dist}`, 'cada distancia en metros debe tener un tiempo entero positivo en centésimas');
      }
    }
  }
  r.campo(a, ruta, 'tipos_semana', (v) => Array.isArray(v) && v.length > 0 && v.every(esTextoNoVacio), 'una lista de textos no vacía');
  r.campo(a, ruta, 'pertigas', (v) => Array.isArray(v) && v.every(esTextoNoVacio), 'una lista de textos');
  r.enumerado(a, ruta, 'unidad_agarre', ['puños', 'cm']);
  r.campo(a, ruta, 'temporada_mes_inicio', (v) => esEntero(v) && v >= 1 && v <= 12, 'un mes del 1 al 12');
}

function validarEjercicios(r: Revisor, ejercicios: unknown[]) {
  const ids = new Set(ejercicios.filter(esObjeto).map((e) => e.id));
  const nombres = new Map<string, number>();

  ejercicios.forEach((e, i) => {
    const ruta = `ejercicios[${i}]`;
    if (!esObjeto(e)) return r.error(ruta, 'debe ser un objeto');
    r.registro(e, ruta);
    if (r.campo(e, ruta, 'nombre', esTextoNoVacio, 'un texto no vacío')) {
      const n = normalizarNombre(e.nombre as string);
      const previo = nombres.get(n);
      if (previo !== undefined) r.error(`${ruta}.nombre`, `«${e.nombre}» se confunde con el ejercicio ${previo} (mismo nombre sin mayúsculas, acentos ni signos)`);
      else nombres.set(n, i);
    }
    r.campo(e, ruta, 'descanso_s', esEnteroNoNegativo, 'un entero ≥ 0 (segundos)');
    r.campo(e, ruta, 'predefinido', esBooleano, 'verdadero o falso');
    r.campo(e, ruta, 'archivado', esBooleano, 'verdadero o falso');
    r.campo(e, ruta, 'base_id', (v) => v === null || (esTexto(v) && ids.has(v) && v !== e.id), 'null o el id de otro ejercicio del catálogo');
    if (e.predefinido === true && !IDS_PREDEFINIDOS.has(e.id as string)) r.error(`${ruta}.id`, `«${e.id}» no es un predefinido del anexo A`);
    if (IDS_PREDEFINIDOS.has(e.id as string) && e.predefinido !== true) r.error(`${ruta}.predefinido`, `«${e.id}» es un id del anexo A: debe ser predefinido`);

    if (!r.enumerado(e, ruta, 'tipo', TIPOS_EJERCICIO)) return;
    const tipo = e.tipo as TipoEjercicio;
    const seccion = seccionDeTipo(tipo);
    if (tipo === 'gym') {
      r.enumerado(e, ruta, 'rol', ROLES);
      r.enumerado(e, ruta, 'patron', PATRONES);
      r.enumerado(e, ruta, 'zona', ZONAS);
      r.enumerado(e, ruta, 'modalidad', MODALIDADES);
    }
    if (seccion === 'horiz' || seccion === 'vert') r.campo(e, ruta, 'apoyos_defecto', esEnteroNoNegativo, 'un entero ≥ 0');
    if (seccion === 'vert') {
      r.campo(e, ruta, 'altura_inicial_cm', esEnteroPositivo, 'un entero positivo (cm)');
      r.campo(e, ruta, 'paso_cm', esEnteroPositivo, 'un entero positivo (cm)');
    }
    if (seccion === 'lanz') {
      r.campo(e, ruta, 'pesos_g', (v) => Array.isArray(v) && v.length > 0 && v.every(esEnteroPositivo), 'una lista de pesos en gramos (enteros positivos)');
      r.campo(e, ruta, 'peso_defecto_g', esEnteroPositivo, 'un entero positivo (gramos)');
      r.enumerado(e, ruta, 'gesto_defecto', GESTOS);
      r.campo(e, ruta, 'paso_g', esEnteroPositivo, 'un entero positivo (gramos)');
    }
  });
}

function validarCiclosYSemanas(r: Revisor, ciclos: unknown[], semanas: unknown[]) {
  ciclos.forEach((c, i) => {
    const ruta = `ciclos[${i}]`;
    if (!esObjeto(c)) return r.error(ruta, 'debe ser un objeto');
    r.registro(c, ruta);
    r.campo(c, ruta, 'nombre', esTextoNoVacio, 'un texto no vacío');
    r.campo(c, ruta, 'fecha_inicio', esFechaValida, 'una fecha AAAA-MM-DD');
    r.campo(c, ruta, 'fecha_fin', (v) => v === null || esFechaValida(v), 'una fecha AAAA-MM-DD o null');
  });

  const idsCiclos = new Set(ciclos.filter(esObjeto).map((c) => c.id));
  const lunes = new Map<string, number>();
  semanas.forEach((s, i) => {
    const ruta = `semanas[${i}]`;
    if (!esObjeto(s)) return r.error(ruta, 'debe ser un objeto');
    r.registro(s, ruta);
    r.campo(s, ruta, 'ciclo_id', (v) => v === null || idsCiclos.has(v), 'null o el id de un ciclo que existe');
    if (r.campo(s, ruta, 'fecha_inicio', esFechaValida, 'una fecha AAAA-MM-DD')) {
      const f = s.fecha_inicio as string;
      if (!esLunes(f)) r.error(`${ruta}.fecha_inicio`, `${f} no es lunes`);
      const previa = lunes.get(f);
      if (previa !== undefined) r.error(`${ruta}.fecha_inicio`, `la semana del ${f} ya existe (semanas[${previa}])`);
      else lunes.set(f, i);
    }
    r.campo(s, ruta, 'tipo', esTextoNoVacio, 'un texto no vacío');
    r.campo(s, ruta, 'nota', textoONulo, 'un texto o null');
  });
}

/** Valida las sesiones y devuelve los `id` de todas sus series (para las referencias). */
function validarSesiones(r: Revisor, sesiones: unknown[], catalogo: Map<string, InfoEjercicio>): Set<string> {
  const idsSeries = new Set<string>();
  const idsBloques = new Set<string>();
  let borradores = 0;

  const serieUnica = (s: Obj, ruta: string) => {
    if (!esTextoNoVacio(s.id)) return;
    if (idsSeries.has(s.id)) r.error(`${ruta}.id`, `el id de serie «${s.id}» está repetido`);
    idsSeries.add(s.id);
  };

  sesiones.forEach((ses, i) => {
    const ruta = `sesiones[${i}]`;
    if (!esObjeto(ses)) return r.error(ruta, 'debe ser un objeto');
    r.registro(ses, ruta);
    r.campo(ses, ruta, 'fecha', esFechaValida, 'una fecha AAAA-MM-DD');
    r.campo(ses, ruta, 'titulo', esTexto, 'un texto');
    r.enumerado(ses, ruta, 'estado', ['borrador', 'guardada']);
    r.campo(ses, ruta, 'inicio_ms', esEnteroNoNegativo, 'un instante en milisegundos');
    r.campo(ses, ruta, 'fin_ms', (v) => v === null || esEnteroNoNegativo(v), 'un instante en milisegundos o null');
    r.campo(ses, ruta, 'duracion_s', (v) => v === null || esEnteroNoNegativo(v), 'un entero ≥ 0 (segundos) o null');
    r.campo(ses, ruta, 'es_dia_test', esBooleano, 'verdadero o falso');
    r.campo(ses, ruta, 'comentario', esTexto, 'un texto');
    r.campo(ses, ruta, 'rpe', rpeValido, 'un entero del 1 al 10 o null');

    const guardada = ses.estado === 'guardada';
    if (ses.estado === 'borrador') borradores++;
    if (guardada) {
      if (!esTextoNoVacio(ses.titulo)) r.error(`${ruta}.titulo`, 'una sesión guardada necesita título');
      if (ses.fin_ms === null) r.error(`${ruta}.fin_ms`, 'una sesión guardada necesita hora de fin');
    }

    if (!Array.isArray(ses.secciones)) return r.error(`${ruta}.secciones`, 'debe ser una lista');
    const tiposVistos = new Set<string>();
    ses.secciones.forEach((sec, j) => {
      const rs = `${ruta}.secciones[${j}]`;
      if (!esObjeto(sec)) return r.error(rs, 'debe ser un objeto');
      if (!r.enumerado(sec, rs, 'tipo', SECCIONES)) return;
      const tipo = sec.tipo as SeccionId;
      if (tiposVistos.has(tipo)) r.error(`${rs}.tipo`, `la sección «${tipo}» está repetida en la sesión`);
      tiposVistos.add(tipo);
      if (!Array.isArray(sec.ejercicios) || sec.ejercicios.length === 0) {
        return r.error(`${rs}.ejercicios`, 'debe ser una lista con algún ejercicio');
      }
      sec.ejercicios.forEach((ej, k) => {
        const re = `${rs}.ejercicios[${k}]`;
        if (!esObjeto(ej)) return r.error(re, 'debe ser un objeto');
        r.campo(ej, re, 'ejercicio_id', esTextoNoVacio, 'un texto no vacío');
        r.campo(ej, re, 'nombre', esTexto, 'un texto');
        r.campo(ej, re, 'descanso_s', esEnteroNoNegativo, 'un entero ≥ 0 (segundos)');
        const info = catalogo.get(ej.ejercicio_id as string);
        if (info && seccionDeTipo(info.tipo) !== tipo) {
          r.error(`${re}.ejercicio_id`, `«${ej.ejercicio_id}» es de la sección ${seccionDeTipo(info.tipo)}, no de ${tipo}`);
        }

        const validarSeriesDe = (lista: unknown, rl: string, validar: (s: Obj, rs2: string) => void) => {
          if (!Array.isArray(lista)) return r.error(rl, 'debe ser una lista');
          lista.forEach((s, m) => {
            const rserie = `${rl}[${m}]`;
            if (!esObjeto(s)) return r.error(rserie, 'debe ser un objeto');
            serieUnica(s, rserie);
            validarComunSerie(r, s, rserie, tipo, guardada);
            validar(s, rserie);
          });
        };

        switch (tipo) {
          case 'gym':
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieGym(r, s, rs2, info?.rol === 'transicion'));
            break;
          case 'carrera': {
            r.enumerado(ej, re, 'superficie', ['pista', 'calle']);
            if (!Array.isArray(ej.bloques)) {
              r.error(`${re}.bloques`, 'debe ser una lista');
              break;
            }
            ej.bloques.forEach((b, n) => {
              const rb = `${re}.bloques[${n}]`;
              if (!esObjeto(b)) return r.error(rb, 'debe ser un objeto');
              if (r.campo(b, rb, 'id', esTextoNoVacio, 'un texto no vacío')) {
                if (idsBloques.has(b.id as string)) r.error(`${rb}.id`, `el id de bloque «${b.id}» está repetido`);
                idsBloques.add(b.id as string);
              }
              r.campo(b, rb, 'intensidad_pct', (v) => esEntero(v) && v >= 1 && v <= 150, 'un entero del 1 al 150');
              r.campo(b, rb, 'recuperacion_bloque_s', recuperacionValida, 'un entero de 0 a 1200 (segundos)');
              validarSeriesDe(b.series, `${rb}.series`, (s, rs2) => validarSerieCarrera(r, s, rs2));
            });
            break;
          }
          case 'horiz':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieHoriz(r, s, rs2));
            break;
          case 'vert':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
            r.campo(ej, re, 'paso_cm', esEnteroPositivo, 'un entero positivo (cm)');
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieVert(r, s, rs2));
            break;
          case 'lanz':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
            r.campo(ej, re, 'objetivo_peso_g', enteroPositivoONulo, 'un entero positivo (gramos) o null');
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieLanz(r, s, rs2));
            break;
        }
      });
    });
  });

  if (borradores > 1) r.error('sesiones', `solo puede haber un borrador y hay ${borradores}`);
  return idsSeries;
}

function validarComunSerie(r: Revisor, s: Obj, ruta: string, seccion: SeccionId, sesionGuardada: boolean) {
  r.campo(s, ruta, 'id', esTextoNoVacio, 'un texto no vacío');
  r.enumerado(s, ruta, 'estado', ESTADOS_POR_SECCION[seccion]);
  r.campo(s, ruta, 'es_test', esBooleano, 'verdadero o falso');
  r.campo(s, ruta, 'nota', textoONulo, 'un texto o null');
  r.campo(s, ruta, 'pr', esBooleano, 'verdadero o falso');
  if (sesionGuardada && s.estado === 'pendiente') r.error(`${ruta}.estado`, 'una sesión guardada no puede tener series pendientes');
}

function validarSerieGym(r: Revisor, s: Obj, ruta: string, esTransicion: boolean) {
  r.campo(s, ruta, 'reps_plan', esEnteroNoNegativo, 'un entero ≥ 0');
  r.enumerado(s, ruta, 'modo_plan', ['pct', 'kg']);
  r.campo(s, ruta, 'valor_plan', (v) => esMultiplo025(v) && v >= 0, 'un número ≥ 0 y múltiplo de 0,25');
  r.campo(s, ruta, 'reps', (v) => v === null || esEnteroNoNegativo(v), 'un entero ≥ 0 o null');
  r.campo(s, ruta, 'kg', (v) => v === null || (esMultiplo025(v) && v >= 0), 'un número ≥ 0 y múltiplo de 0,25, o null');
  r.campo(s, ruta, 'rpe', rpeValido, 'un entero del 1 al 10 o null');
  if (esTransicion && s.kg !== null && s.kg !== undefined) r.error(`${ruta}.kg`, 'un ejercicio de transición no lleva peso (debe ser null)');
  if (s.estado === 'hecha') {
    if (!(esEntero(s.reps) && s.reps >= 1)) r.error(`${ruta}.reps`, 'una serie hecha necesita al menos 1 repetición');
    if (!esTransicion && s.kg === null) r.error(`${ruta}.kg`, 'una serie hecha necesita los kg (0 = peso corporal)');
  }
  if (s.pr === true && s.es_test !== true) r.error(`${ruta}.pr`, 'en gimnasio solo puede ser PR una serie de test');
}

function validarSerieCarrera(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'distancia_m', enteroPositivoONulo, 'un entero positivo (metros) o null');
  r.campo(s, ruta, 'tiempo_cs', enteroPositivoONulo, 'un entero positivo (centésimas) o null');
  r.campo(s, ruta, 'objetivo_cs', enteroPositivoONulo, 'un entero positivo (centésimas) o null');
  r.campo(s, ruta, 'recuperacion_s', recuperacionValida, 'un entero de 0 a 1200 (segundos)');
  r.campo(s, ruta, 'rpe', rpeValido, 'un entero del 1 al 10 o null');
  r.campo(s, ruta, 'clavos', esBooleano, 'verdadero o falso');
  if (s.vallas !== null) {
    if (!esObjeto(s.vallas)) r.error(`${ruta}.vallas`, 'debe ser null o { n, altura_mm, separacion_cm }');
    else {
      r.campo(s.vallas, `${ruta}.vallas`, 'n', esEnteroPositivo, 'un entero positivo');
      r.campo(s.vallas, `${ruta}.vallas`, 'altura_mm', esEnteroPositivo, 'un entero positivo (mm)');
      r.campo(s.vallas, `${ruta}.vallas`, 'separacion_cm', esEnteroPositivo, 'un entero positivo (cm)');
    }
  }
  if (s.estado === 'hecha' && !esEnteroPositivo(s.tiempo_cs)) r.error(`${ruta}.tiempo_cs`, 'una serie hecha necesita su tiempo');
}

function validarSerieHoriz(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'apoyos', esEnteroNoNegativo, 'un entero ≥ 0');
  r.campo(s, ruta, 'distancia_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
  r.campo(s, ruta, 'clavos', esBooleano, 'verdadero o falso');
  validarMarcaSegunEstado(r, s, ruta);
}

function validarSerieVert(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'altura_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
  r.campo(s, ruta, 'apoyos', esEnteroNoNegativo, 'un entero ≥ 0');
  r.campo(s, ruta, 'clavos', esBooleano, 'verdadero o falso');
  r.campo(s, ruta, 'pertiga', textoONulo, 'un texto o null');
  r.campo(s, ruta, 'agarre', (v) => v === null || (typeof v === 'number' && Number.isFinite(v)), 'un número o null');
  if (s.estado === 'salvado' && !esEnteroPositivo(s.altura_cm)) r.error(`${ruta}.altura_cm`, 'una altura salvada necesita su altura');
}

function validarSerieLanz(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'peso_g', enteroPositivoONulo, 'un entero positivo (gramos) o null');
  r.enumerado(s, ruta, 'gesto', GESTOS);
  r.campo(s, ruta, 'distancia_cm', enteroPositivoONulo, 'un entero positivo (cm) o null');
  validarMarcaSegunEstado(r, s, ruta);
}

/** Saltos horizontales y lanzamientos: `hecha` exige marca y `nulo` exige `distancia_cm: null`. */
function validarMarcaSegunEstado(r: Revisor, s: Obj, ruta: string) {
  if (s.estado === 'hecha' && !esEnteroPositivo(s.distancia_cm)) r.error(`${ruta}.distancia_cm`, 'un intento válido necesita su marca');
  if (s.estado === 'nulo' && s.distancia_cm !== null) r.error(`${ruta}.distancia_cm`, 'un nulo no tiene marca (debe ser null)');
}

function validarReferencias(r: Revisor, referencias: unknown[], catalogo: Map<string, InfoEjercicio>, idsSeries: Set<string>) {
  referencias.forEach((ref, i) => {
    const ruta = `referencias[${i}]`;
    if (!esObjeto(ref)) return r.error(ruta, 'debe ser un objeto');
    r.registro(ref, ruta);
    r.enumerado(ref, ruta, 'metodo', METODOS);
    r.enumerado(ref, ruta, 'origen', ORIGENES);
    r.campo(ref, ruta, 'reps_test', (v) => v === null || esEnteroPositivo(v), 'un entero positivo o null');
    r.campo(ref, ruta, 'serie_id', (v) => v === null || (esTexto(v) && idsSeries.has(v)), 'null o el id de una serie que existe');
    r.campo(ref, ruta, 'fecha', (v) => v === null || esFechaValida(v), 'una fecha AAAA-MM-DD o null');
    r.campo(ref, ruta, 'nota', textoONulo, 'un texto o null');
    if (!r.enumerado(ref, ruta, 'seccion', SECCIONES)) return;
    const seccion = ref.seccion as SeccionId;

    if (seccion === 'gym') r.campo(ref, ruta, 'valor', (v) => esMultiplo025(v) && v > 0, 'un número de kg positivo y múltiplo de 0,25');
    else r.campo(ref, ruta, 'valor', esEnteroPositivo, seccion === 'carrera' ? 'un entero positivo (centésimas)' : 'un entero positivo (cm)');

    if (!r.campo(ref, ruta, 'clave', esTextoNoVacio, 'un texto no vacío')) return;
    const problema = problemaDeClave(seccion, ref.clave as string, catalogo);
    if (problema) r.error(`${ruta}.clave`, problema);
  });
}

/** Comprueba la forma de una clave (sección 7) y que su ejercicio exista. Devuelve el problema o `null`. */
function problemaDeClave(seccion: SeccionId, clave: string, catalogo: Map<string, InfoEjercicio>): string | null {
  const partes = clave.split('|');
  const entero = (t: string | undefined, min: number) => t !== undefined && /^\d+$/.test(t) && Number(t) >= min;
  const ejercicioDe = (id: string | undefined): string | null => {
    const info = id === undefined ? undefined : catalogo.get(id);
    if (!info) return `el ejercicio «${id}» no existe en el catálogo`;
    if (seccionDeTipo(info.tipo) !== seccion) return `el ejercicio «${id}» no es de la sección ${seccion}`;
    return null;
  };

  switch (seccion) {
    case 'gym':
      return partes.length === 1 ? ejercicioDe(clave) : `«${clave}» no tiene la forma ejercicio_id`;
    case 'carrera': {
      const ok =
        (partes.length === 2 || partes.length === 5) &&
        entero(partes[0], 1) &&
        (partes[1] === '0' || partes[1] === '1') &&
        partes.slice(2).every((p) => entero(p, 1));
      return ok ? null : `«${clave}» no tiene la forma distancia_m|clavos (o, con vallas, distancia_m|clavos|n|altura_mm|separacion_cm)`;
    }
    case 'horiz':
      if (partes.length !== 3 || !entero(partes[1], 0) || !['0', '1'].includes(partes[2] ?? '')) return `«${clave}» no tiene la forma ejercicio_id|apoyos|clavos`;
      return ejercicioDe(partes[0]);
    case 'vert':
      if (partes.length !== 2 || !['0', '1'].includes(partes[1] ?? '')) return `«${clave}» no tiene la forma ejercicio_id|clavos`;
      return ejercicioDe(partes[0]);
    case 'lanz':
      if (partes.length !== 3 || !entero(partes[1], 1) || !['c', 'p'].includes(partes[2] ?? '')) return `«${clave}» no tiene la forma ejercicio_id|peso_g|gesto`;
      return ejercicioDe(partes[0]);
  }
}
