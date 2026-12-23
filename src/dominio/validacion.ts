// Validación de datos (sección 12 y enumerados de las secciones 4 a 6).
// Recibe `unknown` (lo leído de un archivo) y devuelve la lista de errores.
// Los campos desconocidos no son error: se conservan (principio 8).
// Los mensajes están en textos/es.ts (es.validacion).
import { es } from '../textos/es';
import { ESTADOS_POR_SECCION, IDS_PREDEFINIDOS, normalizarNombre, PREDEFINIDOS, seccionDeTipo } from './catalogo';
import { esFechaValida, esLunes } from './fechas';
import { valorDeTest } from './referencias';
import { FORMATO_COPIA, GESTOS, MODALIDADES, ORIGENES, TIPOS_GYM, SECCIONES, TIPOS_EJERCICIO, type MetodoRM, type SeccionId, type SeriesDeTest, type TipoEjercicio } from './tipos';

const msj = es.validacion;
const esp = msj.esperado;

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

const METODOS_RM = ['real', 'epley', 'epley_rir'];
const METODOS = [...METODOS_RM, 'manual'];

/** Recoge errores y lleva las comprobaciones de tipo más repetidas. */
class Revisor {
  errores: ErrorValidacion[] = [];

  error(ruta: string, mensaje: string) {
    this.errores.push({ ruta, mensaje });
  }

  campo(o: Obj, ruta: string, nombre: string, ok: (v: unknown) => boolean, debeSer: string): boolean {
    if (ok(o[nombre])) return true;
    this.error(`${ruta}.${nombre}`, msj.debeSer(debeSer, o[nombre]));
    return false;
  }

  enumerado(o: Obj, ruta: string, nombre: string, valores: readonly string[]): boolean {
    return this.campo(o, ruta, nombre, (v) => valores.includes(v as string), msj.unoDe(valores));
  }

  registro(o: Obj, ruta: string) {
    this.campo(o, ruta, 'id', esTextoNoVacio, esp.textoNoVacio);
    this.campo(o, ruta, 'creado_en', esEnteroNoNegativo, esp.instante);
    this.campo(o, ruta, 'actualizado_en', esEnteroNoNegativo, esp.instante);
  }

  /** Comprueba que los `id` no se repiten dentro de una entidad. */
  idsUnicos(lista: unknown[], ruta: string) {
    const vistos = new Set<unknown>();
    lista.forEach((r, i) => {
      if (!esObjeto(r) || !esTextoNoVacio(r.id)) return;
      if (vistos.has(r.id)) this.error(`${ruta}[${i}].id`, msj.idRepetido(r.id));
      vistos.add(r.id);
    });
  }
}

const textoONulo = (v: unknown) => v === null || esTexto(v);
const enteroPositivoONulo = (v: unknown) => v === null || esEnteroPositivo(v);
const rpeValido = (v: unknown) => v === null || (esEntero(v) && v >= 1 && v <= 10);
const rirValido = (v: unknown) => v === null || (esEntero(v) && v >= 0 && v <= 4);
const recuperacionValida = (v: unknown) => esEntero(v) && v >= 0 && v <= 1200;

/** Lo que la validación necesita saber del catálogo: tipo y familia de cada ejercicio. */
interface InfoEjercicio {
  tipo: TipoEjercicio;
  esTransicion: boolean;
  /** Cuelga de una base (`base_id` no nulo). */
  esVariante: boolean;
}

function catalogoConocido(ejercicios: unknown[]): Map<string, InfoEjercicio> {
  const mapa = new Map<string, InfoEjercicio>();
  // Los predefinidos que no vengan en el archivo se vuelven a crear (11.2, punto 5).
  for (const p of PREDEFINIDOS) mapa.set(p.id, { tipo: p.tipo, esTransicion: p.tipo_gym === 'transicion', esVariante: typeof p.base_id === 'string' });
  for (const e of ejercicios) {
    if (esObjeto(e) && esTexto(e.id) && TIPOS_EJERCICIO.includes(e.tipo as TipoEjercicio)) {
      mapa.set(e.id, { tipo: e.tipo as TipoEjercicio, esTransicion: e.tipo_gym === 'transicion', esVariante: esTexto(e.base_id) });
    }
  }
  return mapa;
}

// ---------------------------------------------------------------------------

/** Valida una copia de seguridad completa: cabecera (11.1) y datos. */
export function validarCopia(copia: unknown): ErrorValidacion[] {
  const r = new Revisor();
  if (!esObjeto(copia)) {
    r.error('copia', msj.noEsObjetoJson);
    return r.errores;
  }
  if (copia.formato !== FORMATO_COPIA) r.error('formato', msj.formatoCopia(FORMATO_COPIA));
  r.campo(copia, 'copia', 'version_esquema', esEnteroPositivo, esp.enteroPositivo);
  r.campo(copia, 'copia', 'exportado_en', esEnteroNoNegativo, esp.instante);
  return [...r.errores, ...validarDatos(copia)];
}

/** Valida el conjunto de datos (ajustes y las seis listas de entidades). */
export function validarDatos(datos: unknown): ErrorValidacion[] {
  const r = new Revisor();
  if (!esObjeto(datos)) {
    r.error('datos', msj.noEsObjeto);
    return r.errores;
  }

  const listas: Record<string, unknown[]> = {};
  for (const nombre of ['ejercicios', 'ciclos', 'semanas', 'sesiones', 'referencias', 'competiciones']) {
    const v = datos[nombre];
    if (Array.isArray(v)) listas[nombre] = v;
    else {
      r.error(nombre, msj.debeSerLista);
      listas[nombre] = [];
    }
    r.idsUnicos(listas[nombre]!, nombre);
  }

  if (esObjeto(datos.ajustes)) validarAjustes(r, datos.ajustes);
  else r.error('ajustes', msj.debeSerObjeto);

  const catalogo = catalogoConocido(listas.ejercicios!);
  validarEjercicios(r, listas.ejercicios!, catalogo);
  validarCiclosYSemanas(r, listas.ciclos!, listas.semanas!);
  const idsSeries = validarSesiones(r, listas.sesiones!, catalogo);
  validarReferencias(r, listas.referencias!, catalogo, idsSeries);
  listas.competiciones!.forEach((c, i) => {
    if (esObjeto(c)) r.registro(c, `competiciones[${i}]`);
    else r.error(`competiciones[${i}]`, msj.debeSerObjeto);
  });

  return r.errores;
}

// ---------------------------------------------------------------------------

function validarAjustes(r: Revisor, a: Obj) {
  const ruta = 'ajustes';
  r.registro(a, ruta);
  r.campo(a, ruta, 'version_esquema', esEnteroPositivo, esp.enteroPositivo);
  r.campo(a, ruta, 'nombre_atleta', textoONulo, esp.textoONulo);
  if (a.objetivo !== null) {
    if (!esObjeto(a.objetivo)) r.error(`${ruta}.objetivo`, msj.debeSerObjetoONulo);
    else {
      const o = a.objetivo;
      const ro = `${ruta}.objetivo`;
      r.campo(o, ro, 'prueba', esTextoNoVacio, esp.textoNoVacio);
      r.campo(o, ro, 'distancia_m', esEnteroPositivo, esp.metros);
      r.campo(o, ro, 'inicio_cs', esEnteroPositivo, esp.centesimas);
      r.campo(o, ro, 'meta_cs', esEnteroPositivo, esp.centesimas);
      r.campo(o, ro, 'fecha_limite', esFechaValida, esp.fecha);
    }
  }
  r.campo(a, ruta, 'tipos_semana', (v) => Array.isArray(v) && v.length > 0 && v.every(esTextoNoVacio), esp.listaTextosNoVacia);
  r.campo(a, ruta, 'pertigas', (v) => Array.isArray(v) && v.every(esTextoNoVacio), esp.listaTextos);
  r.enumerado(a, ruta, 'unidad_agarre', ['puños', 'cm']);
  r.campo(a, ruta, 'temporada_mes_inicio', (v) => esEntero(v) && v >= 1 && v <= 12, esp.mes);
}

function validarEjercicios(r: Revisor, ejercicios: unknown[], catalogo: ReadonlyMap<string, InfoEjercicio>) {
  const nombres = new Map<string, number>();

  ejercicios.forEach((e, i) => {
    const ruta = `ejercicios[${i}]`;
    if (!esObjeto(e)) return r.error(ruta, msj.debeSerObjeto);
    r.registro(e, ruta);
    if (r.campo(e, ruta, 'nombre', esTextoNoVacio, esp.textoNoVacio)) {
      const n = normalizarNombre(e.nombre as string);
      const previo = nombres.get(n);
      if (previo !== undefined) r.error(`${ruta}.nombre`, msj.nombreRepetido(e.nombre as string, previo));
      else nombres.set(n, i);
    }
    r.campo(e, ruta, 'descanso_s', esEnteroNoNegativo, esp.segundos);
    r.campo(e, ruta, 'predefinido', esBooleano, esp.booleano);
    r.campo(e, ruta, 'archivado', esBooleano, esp.booleano);
    // Familias de un solo nivel (4.2): una variante cuelga de una base, nunca de otra variante.
    if (r.campo(e, ruta, 'base_id', (v) => v === null || (esTexto(v) && v !== e.id && catalogo.has(v)), esp.baseId)) {
      if (esTexto(e.base_id) && catalogo.get(e.base_id)!.esVariante) r.error(`${ruta}.base_id`, msj.baseEsVariante(e.base_id));
    }
    if (e.predefinido === true && !IDS_PREDEFINIDOS.has(e.id as string)) r.error(`${ruta}.id`, msj.noEsPredefinido(e.id as string));
    if (IDS_PREDEFINIDOS.has(e.id as string) && e.predefinido !== true) r.error(`${ruta}.predefinido`, msj.debeSerPredefinido(e.id as string));

    if (!r.enumerado(e, ruta, 'tipo', TIPOS_EJERCICIO)) return;
    const tipo = e.tipo as TipoEjercicio;
    const seccion = seccionDeTipo(tipo);
    if (tipo === 'gym') {
      r.enumerado(e, ruta, 'tipo_gym', TIPOS_GYM);
      r.enumerado(e, ruta, 'modalidad', MODALIDADES);
      if (e.tipo_gym !== 'transicion') r.campo(e, ruta, 'rm_propio', esBooleano, esp.booleano);
      else if (e.rm_propio !== undefined) r.error(`${ruta}.rm_propio`, msj.transicionConRm);
    }
    if (seccion === 'horiz' || seccion === 'vert') r.campo(e, ruta, 'apoyos_defecto', esEnteroNoNegativo, esp.enteroNoNegativo);
    if (seccion === 'vert') {
      r.campo(e, ruta, 'altura_inicial_cm', esEnteroPositivo, esp.cm);
      r.campo(e, ruta, 'paso_cm', esEnteroPositivo, esp.cm);
    }
    if (seccion === 'lanz') {
      r.campo(e, ruta, 'pesos_g', (v) => Array.isArray(v) && v.length > 0 && v.every(esEnteroPositivo), esp.listaGramos);
      r.campo(e, ruta, 'peso_defecto_g', esEnteroPositivo, esp.gramos);
      r.enumerado(e, ruta, 'gesto_defecto', GESTOS);
      r.campo(e, ruta, 'paso_g', esEnteroPositivo, esp.gramos);
    }
  });
}

function validarCiclosYSemanas(r: Revisor, ciclos: unknown[], semanas: unknown[]) {
  ciclos.forEach((c, i) => {
    const ruta = `ciclos[${i}]`;
    if (!esObjeto(c)) return r.error(ruta, msj.debeSerObjeto);
    r.registro(c, ruta);
    r.campo(c, ruta, 'nombre', esTextoNoVacio, esp.textoNoVacio);
    r.campo(c, ruta, 'fecha_inicio', esFechaValida, esp.fecha);
    r.campo(c, ruta, 'fecha_fin', (v) => v === null || esFechaValida(v), esp.fechaONulo);
  });

  const idsCiclos = new Set(ciclos.filter(esObjeto).map((c) => c.id));
  const lunes = new Map<string, number>();
  semanas.forEach((s, i) => {
    const ruta = `semanas[${i}]`;
    if (!esObjeto(s)) return r.error(ruta, msj.debeSerObjeto);
    r.registro(s, ruta);
    r.campo(s, ruta, 'ciclo_id', (v) => v === null || idsCiclos.has(v), esp.cicloId);
    if (r.campo(s, ruta, 'fecha_inicio', esFechaValida, esp.fecha)) {
      const f = s.fecha_inicio as string;
      if (!esLunes(f)) r.error(`${ruta}.fecha_inicio`, msj.noEsLunes(f));
      const previa = lunes.get(f);
      if (previa !== undefined) r.error(`${ruta}.fecha_inicio`, msj.semanaRepetida(f, previa));
      else lunes.set(f, i);
    }
    r.campo(s, ruta, 'tipo', esTextoNoVacio, esp.textoNoVacio);
    r.campo(s, ruta, 'nota', textoONulo, esp.textoONulo);
  });
}

/** Valida las sesiones y devuelve los `id` de todas sus series (para las referencias). */
function validarSesiones(r: Revisor, sesiones: unknown[], catalogo: Map<string, InfoEjercicio>): Set<string> {
  const idsSeries = new Set<string>();
  const idsBloques = new Set<string>();
  let borradores = 0;

  const serieUnica = (s: Obj, ruta: string) => {
    if (!esTextoNoVacio(s.id)) return;
    if (idsSeries.has(s.id)) r.error(`${ruta}.id`, msj.idSerieRepetido(s.id));
    idsSeries.add(s.id);
  };

  sesiones.forEach((ses, i) => {
    const ruta = `sesiones[${i}]`;
    if (!esObjeto(ses)) return r.error(ruta, msj.debeSerObjeto);
    r.registro(ses, ruta);
    r.campo(ses, ruta, 'fecha', esFechaValida, esp.fecha);
    r.campo(ses, ruta, 'titulo', esTexto, esp.texto);
    r.enumerado(ses, ruta, 'estado', ['borrador', 'guardada']);
    r.campo(ses, ruta, 'inicio_ms', esEnteroNoNegativo, esp.instante);
    r.campo(ses, ruta, 'fin_ms', (v) => v === null || esEnteroNoNegativo(v), esp.instanteONulo);
    r.campo(ses, ruta, 'duracion_s', (v) => v === null || esEnteroNoNegativo(v), esp.segundosONulo);
    r.campo(ses, ruta, 'es_dia_test', esBooleano, esp.booleano);
    r.campo(ses, ruta, 'comentario', esTexto, esp.texto);
    r.campo(ses, ruta, 'rpe', rpeValido, esp.rpe);

    const guardada = ses.estado === 'guardada';
    if (ses.estado === 'borrador') borradores++;
    if (guardada) {
      if (!esTextoNoVacio(ses.titulo)) r.error(`${ruta}.titulo`, msj.guardadaSinTitulo);
      if (ses.fin_ms === null) r.error(`${ruta}.fin_ms`, msj.guardadaSinFin);
    }

    if (!Array.isArray(ses.secciones)) return r.error(`${ruta}.secciones`, msj.debeSerLista);
    const tiposVistos = new Set<string>();
    ses.secciones.forEach((sec, j) => {
      const rs = `${ruta}.secciones[${j}]`;
      if (!esObjeto(sec)) return r.error(rs, msj.debeSerObjeto);
      if (!r.enumerado(sec, rs, 'tipo', SECCIONES)) return;
      const tipo = sec.tipo as SeccionId;
      if (tiposVistos.has(tipo)) r.error(`${rs}.tipo`, msj.seccionRepetida(tipo));
      tiposVistos.add(tipo);
      if (!Array.isArray(sec.ejercicios) || sec.ejercicios.length === 0) {
        return r.error(`${rs}.ejercicios`, msj.listaConEjercicios);
      }
      sec.ejercicios.forEach((ej, k) => {
        const re = `${rs}.ejercicios[${k}]`;
        if (!esObjeto(ej)) return r.error(re, msj.debeSerObjeto);
        r.campo(ej, re, 'ejercicio_id', esTextoNoVacio, esp.textoNoVacio);
        r.campo(ej, re, 'nombre', esTexto, esp.texto);
        r.campo(ej, re, 'descanso_s', esEnteroNoNegativo, esp.segundos);
        const info = catalogo.get(ej.ejercicio_id as string);
        if (info && seccionDeTipo(info.tipo) !== tipo) {
          r.error(`${re}.ejercicio_id`, msj.ejercicioDeOtraSeccion(ej.ejercicio_id as string, seccionDeTipo(info.tipo), tipo));
        }

        const validarSeriesDe = (lista: unknown, rl: string, validar: (s: Obj, rs2: string) => void) => {
          if (!Array.isArray(lista)) return r.error(rl, msj.debeSerLista);
          lista.forEach((s, m) => {
            const rserie = `${rl}[${m}]`;
            if (!esObjeto(s)) return r.error(rserie, msj.debeSerObjeto);
            serieUnica(s, rserie);
            validarComunSerie(r, s, rserie, tipo, guardada);
            validar(s, rserie);
          });
        };

        switch (tipo) {
          case 'gym': {
            // Aquí va ya resuelto: nunca `null` (4.5).
            if (r.campo(ej, re, 'rm_de_id', esTextoNoVacio, esp.textoNoVacio)) {
              const suyo = catalogo.get(ej.rm_de_id as string);
              if (suyo && suyo.tipo !== 'gym') {
                r.error(`${re}.rm_de_id`, msj.ejercicioDeOtraSeccion(ej.rm_de_id as string, seccionDeTipo(suyo.tipo), tipo));
              }
            }
            r.campo(ej, re, 'es_test', esBooleano, esp.booleano);
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => {
              validarSerieGym(r, s, rs2, info?.esTransicion === true);
              if (s.es_test === true && ej.es_test === false) r.error(`${rs2}.es_test`, msj.testSinEjercicio);
            });
            break;
          }
          case 'carrera': {
            r.enumerado(ej, re, 'superficie', ['pista', 'calle']);
            if (!Array.isArray(ej.bloques)) {
              r.error(`${re}.bloques`, msj.debeSerLista);
              break;
            }
            ej.bloques.forEach((b, n) => {
              const rb = `${re}.bloques[${n}]`;
              if (!esObjeto(b)) return r.error(rb, msj.debeSerObjeto);
              if (r.campo(b, rb, 'id', esTextoNoVacio, esp.textoNoVacio)) {
                if (idsBloques.has(b.id as string)) r.error(`${rb}.id`, msj.idBloqueRepetido(b.id as string));
                idsBloques.add(b.id as string);
              }
              r.campo(b, rb, 'intensidad_pct', (v) => esEntero(v) && v >= 1 && v <= 150, esp.intensidad);
              r.campo(b, rb, 'recuperacion_bloque_s', recuperacionValida, esp.recuperacion);
              validarSeriesDe(b.series, `${rb}.series`, (s, rs2) => validarSerieCarrera(r, s, rs2));
            });
            break;
          }
          case 'horiz':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, esp.cmONulo);
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieHoriz(r, s, rs2));
            break;
          case 'vert':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, esp.cmONulo);
            r.campo(ej, re, 'paso_cm', esEnteroPositivo, esp.cm);
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieVert(r, s, rs2));
            break;
          case 'lanz':
            r.campo(ej, re, 'objetivo_cm', enteroPositivoONulo, esp.cmONulo);
            r.campo(ej, re, 'objetivo_peso_g', enteroPositivoONulo, esp.gramosONulo);
            validarSeriesDe(ej.series, `${re}.series`, (s, rs2) => validarSerieLanz(r, s, rs2));
            break;
        }
      });
    });
  });

  if (borradores > 1) r.error('sesiones', msj.variosBorradores(borradores));
  return idsSeries;
}

function validarComunSerie(r: Revisor, s: Obj, ruta: string, seccion: SeccionId, sesionGuardada: boolean) {
  r.campo(s, ruta, 'id', esTextoNoVacio, esp.textoNoVacio);
  r.enumerado(s, ruta, 'estado', ESTADOS_POR_SECCION[seccion]);
  r.campo(s, ruta, 'es_test', esBooleano, esp.booleano);
  r.campo(s, ruta, 'nota', textoONulo, esp.textoONulo);
  r.campo(s, ruta, 'pr', esBooleano, esp.booleano);
  if (sesionGuardada && s.estado === 'pendiente') r.error(`${ruta}.estado`, msj.guardadaConPendientes);
}

function validarSerieGym(r: Revisor, s: Obj, ruta: string, esTransicion: boolean) {
  r.campo(s, ruta, 'reps_plan', esEnteroNoNegativo, esp.enteroNoNegativo);
  r.enumerado(s, ruta, 'modo_plan', ['pct', 'kg']);
  r.campo(s, ruta, 'valor_plan', (v) => esMultiplo025(v) && v >= 0, esp.kgPlan);
  r.campo(s, ruta, 'reps', (v) => v === null || esEnteroNoNegativo(v), esp.enteroNoNegativoONulo);
  r.campo(s, ruta, 'kg', (v) => v === null || (esMultiplo025(v) && v >= 0), esp.kgONulo);
  r.campo(s, ruta, 'rpe', rpeValido, esp.rpe);
  if (r.campo(s, ruta, 'rir', rirValido, esp.rir) && s.rir !== null && s.estado !== 'hecha') r.error(`${ruta}.rir`, msj.rirSinHacer);
  if (esTransicion && s.kg !== null && s.kg !== undefined) r.error(`${ruta}.kg`, msj.transicionConPeso);
  if (s.estado === 'hecha') {
    if (!(esEntero(s.reps) && s.reps >= 1)) r.error(`${ruta}.reps`, msj.hechaSinReps);
    if (!esTransicion && s.kg === null) r.error(`${ruta}.kg`, msj.hechaSinKg);
  }
  if (s.pr === true && s.es_test !== true) r.error(`${ruta}.pr`, msj.prGymSinTest);
}

function validarSerieCarrera(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'distancia_m', enteroPositivoONulo, esp.metrosONulo);
  r.campo(s, ruta, 'tiempo_cs', enteroPositivoONulo, esp.centesimasONulo);
  r.campo(s, ruta, 'objetivo_cs', enteroPositivoONulo, esp.centesimasONulo);
  r.campo(s, ruta, 'recuperacion_s', recuperacionValida, esp.recuperacion);
  r.campo(s, ruta, 'rpe', rpeValido, esp.rpe);
  r.campo(s, ruta, 'clavos', esBooleano, esp.booleano);
  if (s.vallas !== null) {
    if (!esObjeto(s.vallas)) r.error(`${ruta}.vallas`, msj.formaVallas);
    else {
      r.campo(s.vallas, `${ruta}.vallas`, 'n', esEnteroPositivo, esp.enteroPositivo);
      r.campo(s.vallas, `${ruta}.vallas`, 'altura_mm', esEnteroPositivo, esp.mm);
      r.campo(s.vallas, `${ruta}.vallas`, 'separacion_cm', esEnteroPositivo, esp.cm);
    }
  }
}

function validarSerieHoriz(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'apoyos', esEnteroNoNegativo, esp.enteroNoNegativo);
  r.campo(s, ruta, 'distancia_cm', enteroPositivoONulo, esp.cmONulo);
  r.campo(s, ruta, 'clavos', esBooleano, esp.booleano);
  validarMarcaSegunEstado(r, s, ruta);
}

function validarSerieVert(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'altura_cm', enteroPositivoONulo, esp.cmONulo);
  r.campo(s, ruta, 'apoyos', esEnteroNoNegativo, esp.enteroNoNegativo);
  r.campo(s, ruta, 'clavos', esBooleano, esp.booleano);
  r.campo(s, ruta, 'pertiga', textoONulo, esp.textoONulo);
  r.campo(s, ruta, 'agarre', (v) => v === null || (typeof v === 'number' && Number.isFinite(v)), esp.numeroONulo);
  if (s.estado === 'salvado' && !esEnteroPositivo(s.altura_cm)) r.error(`${ruta}.altura_cm`, msj.salvadoSinAltura);
}

function validarSerieLanz(r: Revisor, s: Obj, ruta: string) {
  r.campo(s, ruta, 'peso_g', enteroPositivoONulo, esp.gramosONulo);
  r.enumerado(s, ruta, 'gesto', GESTOS);
  r.campo(s, ruta, 'distancia_cm', enteroPositivoONulo, esp.cmONulo);
  validarMarcaSegunEstado(r, s, ruta);
}

/** Saltos horizontales y lanzamientos: `hecha` exige marca y `nulo` exige `distancia_cm: null`. */
function validarMarcaSegunEstado(r: Revisor, s: Obj, ruta: string) {
  if (s.estado === 'hecha' && !esEnteroPositivo(s.distancia_cm)) r.error(`${ruta}.distancia_cm`, msj.validoSinMarca);
  if (s.estado === 'nulo' && s.distancia_cm !== null) r.error(`${ruta}.distancia_cm`, msj.nuloConMarca);
}

function validarReferencias(r: Revisor, referencias: unknown[], catalogo: Map<string, InfoEjercicio>, idsSeries: Set<string>) {
  referencias.forEach((ref, i) => {
    const ruta = `referencias[${i}]`;
    if (!esObjeto(ref)) return r.error(ruta, msj.debeSerObjeto);
    r.registro(ref, ruta);
    r.enumerado(ref, ruta, 'metodo', METODOS);
    r.enumerado(ref, ruta, 'origen', ORIGENES);
    r.campo(ref, ruta, 'reps_test', (v) => v === null || esEnteroPositivo(v), esp.enteroPositivoONulo);
    r.campo(ref, ruta, 'serie_id', (v) => v === null || (esTexto(v) && idsSeries.has(v)), esp.serieId);
    r.campo(ref, ruta, 'fecha', (v) => v === null || esFechaValida(v), esp.fechaONulo);
    r.campo(ref, ruta, 'nota', textoONulo, esp.textoONulo);
    if (!r.enumerado(ref, ruta, 'seccion', SECCIONES)) return;
    const seccion = ref.seccion as SeccionId;
    validarTestGym(r, ref, ruta);

    if (seccion === 'gym') r.campo(ref, ruta, 'valor', (v) => esMultiplo025(v) && v > 0, esp.kgReferencia);
    else r.campo(ref, ruta, 'valor', esEnteroPositivo, seccion === 'carrera' ? esp.centesimas : esp.cm);

    if (!r.campo(ref, ruta, 'clave', esTextoNoVacio, esp.textoNoVacio)) return;
    const problema = problemaDeClave(seccion, ref.clave as string, catalogo);
    if (problema) r.error(`${ruta}.clave`, problema);
  });
}

const esSerieDeTest = (v: unknown): v is Obj => esObjeto(v) && esMultiplo025(v.kg) && v.kg > 0 && esEnteroPositivo(v.reps);
const esTestGym = (v: unknown): v is SeriesDeTest & Obj => esObjeto(v) && esSerieDeTest(v.real) && (v.estimado === null || (esSerieDeTest(v.estimado) && rirValido(v.estimado.rir)));

/**
 * Lo hecho en el test y con qué RM se calculan los % (4.6). Las dos cosas van
 * juntas: solo en gimnasio, y nunca en una marca escrita a mano. `valor` y
 * `metodo` son los de la última elección.
 */
function validarTestGym(r: Revisor, ref: Obj, ruta: string) {
  const { test_gym: test, elecciones } = ref;
  if (!r.campo(ref, ruta, 'test_gym', (v) => v === null || esTestGym(v), esp.testGym)) return;
  if (!Array.isArray(elecciones)) return r.error(`${ruta}.elecciones`, msj.debeSerLista);
  if (test === null) {
    if (elecciones.length > 0) r.error(`${ruta}.elecciones`, msj.eleccionesSinTest);
    if (ref.metodo === 'epley_rir') r.error(`${ruta}.test_gym`, msj.conRirSinTest);
    return;
  }
  if (ref.seccion !== 'gym' || ref.metodo === 'manual') return r.error(`${ruta}.test_gym`, msj.testGymFuera);
  if (elecciones.length === 0) return r.error(`${ruta}.elecciones`, msj.testSinElecciones);
  const instante = (e: Obj, i: number) => (i === 0 ? e.desde_ms === null : esEnteroNoNegativo(e.desde_ms));
  elecciones.forEach((e, i) => {
    const re = `${ruta}.elecciones[${i}]`;
    if (!esObjeto(e)) return r.error(re, msj.debeSerObjeto);
    if (r.enumerado(e, re, 'metodo', METODOS_RM) && valorDeTest(test as SeriesDeTest, e.metodo as MetodoRM) === null) r.error(`${re}.metodo`, msj.eleccionImposible);
    if (!instante(e, i)) return r.error(`${re}.desde_ms`, i === 0 ? msj.primeraEleccion : msj.debeSer(esp.instante, e.desde_ms));
    if (i > 1 && (e.desde_ms as number) <= Number(elecciones[i - 1]?.desde_ms)) r.error(`${re}.desde_ms`, msj.eleccionesDesordenadas);
  });
  const ultima: unknown = elecciones.at(-1);
  if (!esObjeto(ultima) || !METODOS_RM.includes(ultima.metodo as string)) return;
  if (ref.metodo !== ultima.metodo || ref.valor !== valorDeTest(test as SeriesDeTest, ultima.metodo as MetodoRM)) r.error(`${ruta}.valor`, msj.valorDeOtraEleccion);
}

/** Comprueba la forma de una clave (sección 7) y que su ejercicio exista. Devuelve el problema o `null`. */
function problemaDeClave(seccion: SeccionId, clave: string, catalogo: Map<string, InfoEjercicio>): string | null {
  const partes = clave.split('|');
  const entero = (t: string | undefined, min: number) => t !== undefined && /^\d+$/.test(t) && Number(t) >= min;
  const ejercicioDe = (id: string | undefined): string | null => {
    const info = id === undefined ? undefined : catalogo.get(id);
    if (!info) return msj.ejercicioNoExiste(id);
    if (seccionDeTipo(info.tipo) !== seccion) return msj.ejercicioNoEsDeSeccion(id!, seccion);
    return null;
  };

  switch (seccion) {
    case 'gym':
      return partes.length === 1 ? ejercicioDe(clave) : msj.formaClave(clave, msj.formasClave.gym);
    case 'carrera': {
      const ok =
        (partes.length === 2 || partes.length === 5) &&
        entero(partes[0], 1) &&
        (partes[1] === '0' || partes[1] === '1') &&
        partes.slice(2).every((p) => entero(p, 1));
      return ok ? null : msj.formaClave(clave, msj.formasClave.carrera);
    }
    case 'horiz':
      if (partes.length !== 3 || !entero(partes[1], 0) || !['0', '1'].includes(partes[2] ?? '')) return msj.formaClave(clave, msj.formasClave.horiz);
      return ejercicioDe(partes[0]);
    case 'vert':
      if (partes.length !== 3 || !entero(partes[1], 0) || !['0', '1'].includes(partes[2] ?? '')) return msj.formaClave(clave, msj.formasClave.vert);
      return ejercicioDe(partes[0]);
    case 'lanz':
      if (partes.length !== 3 || !entero(partes[1], 1) || !['c', 'p'].includes(partes[2] ?? '')) return msj.formaClave(clave, msj.formasClave.lanz);
      return ejercicioDe(partes[0]);
  }
}
