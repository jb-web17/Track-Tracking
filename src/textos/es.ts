// Textos que ve el usuario. Las pantallas los piden por nombre (`es.secciones.gym`);
// ningún texto visible se escribe dentro de un componente. Los números y las
// fechas no van aquí: se formatean con Intl en el idioma de abajo.

/** Idioma para Intl (números, fechas, unidades). */
export const IDIOMA = 'es-ES';

const numero = new Intl.NumberFormat(IDIOMA);
const reglasPlural = new Intl.PluralRules(IDIOMA);
/** «1 serie», «3 series»: el número con Intl y la palabra en singular o plural. */
const cuenta = (n: number, uno: string, varios: string) => `${numero.format(n)} ${reglasPlural.select(n) === 'one' ? uno : varios}`;

export const es = {
  app: {
    nombre: 'Entreno de atletismo',
    nombreCorto: 'Entreno',
    descripcion: 'Registro de entrenamientos de atletismo: gimnasio, carrera, saltos y lanzamientos.',
    cargando: 'Abriendo tus datos…',
    errorAbrir: 'No se han podido abrir los datos de este dispositivo.',
    reintentar: 'Reintentar',
  },

  navegacion: {
    inicio: 'Inicio',
    marcas: 'Marcas',
    resumen: 'Resumen',
    cerrar: 'Cerrar',
    cancelar: 'Cancelar',
  },

  /** Pantallas que aún no están construidas (se quitan cuando llegue cada bloque). */
  provisional: {
    titulo: 'En construcción',
    texto: (pantalla: string) => `${pantalla}: esta pantalla llega en un próximo bloque.`,
    listaEjercicios: 'Añadir ejercicio',
    volver: 'Volver',
  },

  inicio: {
    // Titular neutro: cuenta los entrenos de hoy, sin el tipo de semana (una semana tiene muchos entrenos).
    titularHoy: (hechos: number, enCurso: boolean) =>
      hechos > 0 ? `Hoy: ${cuenta(hechos, 'entreno hecho', 'entrenos hechos')}` : enCurso ? 'Hoy: entreno en curso' : 'Aún no has entrenado hoy',
    semanaNueva: 'Ha empezado una semana nueva',
    sugerencia: (tipo: string) => `Sugerencia: ${tipo}. ¿La aplicas?`,
    empezarSemana: (tipo: string) => `Empezar ${tipo}`,
    elegirOtra: 'Elegir otra',
    iniciar: 'Iniciar entreno',
    iniciarSub: 'Elige con qué quieres empezar',
    continuar: 'Continuar entreno',
    continuarSub: (hora: string, titulo: string) => (titulo ? `${titulo} · empezado a las ${hora}` : `Empezado a las ${hora}`),
    sinSemana: 'Sin definir',
    cambiarSemana: (semana: string) => `Cambiar el tipo de la semana: ${semana}`,
    etiquetaSemana: (tipo: string) => `Semana · ${tipo}`,
    estaSemana: (n: number) => `Esta semana: ${cuenta(n, 'entreno', 'entrenos')}`,
    diaAria: (fecha: string, entrenos: number) => (entrenos > 0 ? `${fecha} · ${cuenta(entrenos, 'entreno', 'entrenos')}` : fecha),
    /** Detrás de los puntos de un día con más entrenos de los que caben. */
    masPuntos: '+',
    sinEntrenosDia: 'No hay entrenos este día.',
    enCurso: 'En curso',
    sinTitulo: 'Entreno sin título',
    continuarAria: (titulo: string) => `Continuar el entreno en curso: ${titulo}`,
    anadirEntreno: 'Añadir entreno',
    anadirOtro: 'Añadir otro entreno',
    anadirBloqueado: 'Termina o descarta el entreno en curso para empezar otro.',
    objetivo: 'Tu objetivo',
    objetivoPara: (fecha: string) => `para el ${fecha}`,
    marcaInicio: (t: string) => `Inicio ${t}`,
    marcaAhora: (t: string) => `Ahora ${t}`,
    marcaMeta: (t: string) => `Meta ${t}`,
    sinMarca: '—',
    progreso: (pct: string, falta: string) => `${pct} del camino · te faltan ${falta}`,
    sinMarcaAun: (prueba: string) => `Aún no hay ninguna marca de ${prueba}.`,
    cumplido: '¡Objetivo cumplido!',
    hojaInicio: {
      titulo: '¿Con qué empiezas?',
      sub: 'Podrás añadir más bloques durante el entreno',
      gym: { nombre: 'Gimnasio', sub: 'pesas y calistenia' },
      carrera: { nombre: 'Carrera', sub: 'series, rodajes, cuestas' },
      saltos: { nombre: 'Saltos', sub: 'multisaltos, técnica' },
      lanz: { nombre: 'Lanzamientos', sub: 'técnica, multilanzamientos' },
      libre: { nombre: 'Sesión libre', sub: 'elijo sobre la marcha' },
    },
    hojaSemana: {
      titulo: '¿Qué semana es?',
      sub: 'Puedes cambiarla cuando quieras desde el calendario',
      sugerida: 'sugerida',
      actual: 'actual',
    },
  },

  sesion: {
    entrenoDeHoy: 'Entreno de hoy',
    entrenoEnCurso: 'Entreno en curso',
    volverInicio: 'Volver al inicio',
    diaTest: 'Día de test',
    diaTestActivo: 'Día de test ✓',
    diaTestAria: 'Activar o desactivar día de test',
    elegirTitulo: '+ Elegir título',
    editarTitulo: (titulo: string) => `${titulo} ✎`,
    guardado: {
      guardado: 'Borrador guardado',
      guardando: 'Guardando…',
      error: 'No se pudo guardar: se reintentará',
    },
    duracion: 'Duración',
    hecho: 'Hecho',
    pr: 'PR',
    bannerTestNegrita: 'Día de test.',
    bannerTest: 'Vale para todas las secciones: en cada pantalla podrás marcar un intento como test y se guardará en Marcas.',
    vacia: 'Sesión vacía',
    vaciaSub: 'Añade tu primer ejercicio. La sección (gimnasio, carrera, saltos…) se crea sola según su tipo.',
    estadoSeccion: { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha ✓' },
    ejercicios: (n: number) => cuenta(n, 'ejercicio', 'ejercicios'),
    masEjercicios: (n: number) => `+${numero.format(n)}`,
    contador: (hechas: number, total: number, seccion: 'gym' | 'carrera' | 'horiz' | 'vert' | 'lanz') => {
      const unidades = { gym: ['serie', 'series'], carrera: ['serie', 'series'], horiz: ['intento', 'intentos'], vert: ['intento', 'intentos'], lanz: ['lanzamiento', 'lanzamientos'] } as const;
      const [uno, varios] = unidades[seccion];
      return `${numero.format(hechas)} / ${cuenta(total, uno, varios)}`;
    },
    anadirEjercicio: '+ Añadir ejercicio',
    terminar: 'Terminar entreno',
    seguirEntrenando: 'Seguir entrenando',
    quedanPendientes: (n: number) => (reglasPlural.select(n) === 'one' ? 'Queda 1 pendiente' : `Quedan ${numero.format(n)} pendientes`),
    avisoPendientes: 'Al guardar se marcarán como no realizados. No cuentan en estadísticas ni gráficos.',
    pendientesEn: (lista: string) => `En: ${lista}.`,
    pendientesDeSeccion: (seccion: string, n: number) => `${seccion} (${numero.format(n)})`,
    tituloSesion: 'Título de la sesión',
    elegirTituloCampo: 'Elegir título',
    ayudaTitulo: 'Con el mismo título la app compara esta sesión con las anteriores: «Pierna + saltos» contra «Pierna + saltos».',
    comentario: 'Comentario general',
    opcional: '(opcional)',
    comentarioEjemplo: 'Ej.: buenas sensaciones, algo de fatiga en el isquio…',
    esfuerzo: 'Esfuerzo de la sesión',
    rpeOpcional: '(RPE, opcional)',
    rpeAyuda: 'Cómo de duro fue el entreno completo, de 1 (muy suave) a 10 (máximo).',
    rpeNotas: ['Muy suave', 'Muy suave', 'Suave', 'Suave', 'Moderado', 'Moderado', 'Duro', 'Duro', 'Muy duro', 'Máximo'],
    rpeElegido: (n: number, nota: string) => `RPE ${numero.format(n)} · ${nota}`,
    descartar: 'Descartar este entreno',
    pistaTitulo: 'Elige un título para poder guardar.',
    guardar: 'Guardar entreno',
    guardandoEntreno: 'Guardando…',
    cabeceraTerminar: (partes: readonly string[]) => partes.join(' · '),
    hojaTitulo: {
      titulo: 'Título de la sesión',
      ayuda: 'Elige uno de los que ya usaste: así la app sabe que es «la misma sesión» y las compara.',
      nuevo: 'Título nuevo',
      ejemplo: 'Ej.: Velocidad + vallas',
      usar: 'Usar',
      yaExiste: (titulo: string) => `Ya existe «${titulo}»: se usará ese para no separar tus marcas.`,
    },
    hojaDescartar: {
      titulo: '¿Descartar este entreno?',
      aviso: (n: number) =>
        n === 0
          ? 'Se borra el entreno y no se puede deshacer.'
          : reglasPlural.select(n) === 'one'
            ? 'Se borra la serie hecha y no se puede deshacer.'
            : `Se borran las ${numero.format(n)} series hechas y no se puede deshacer.`,
      boton: 'Descartar entreno',
    },
    fin: {
      guardado: 'Entreno guardado',
      descartado: 'Entreno descartado',
      subGuardado: (titulo: string, duracion: string) => `${titulo} · ${duracion}. Ya cuenta en tus semanas de carga.`,
      subSinSemana: (titulo: string, duracion: string) =>
        `${titulo} · ${duracion}. Para que cuente en el Resumen, define su semana en el calendario del Inicio.`,
      subDescartado: 'No se ha guardado nada.',
      pr: '¡PR!',
      volverInicio: 'Volver al inicio',
    },
    /** Detalles de una marca, para la lista de PR: «6,52 m · 12 apoyos · con clavos». */
    detalle: {
      conClavos: 'con clavos',
      sinClavos: 'sin clavos',
      apoyos: (n: number) => cuenta(n, 'apoyo', 'apoyos'),
      kgPorReps: (kg: string, reps: number) => `${kg} × ${numero.format(reps)}`,
      partes: (partes: readonly string[]) => partes.join(' · '),
    },
  },

  si: 'Sí',
  no: 'No',

  secciones: {
    gym: 'Gimnasio',
    carrera: 'Carrera',
    horiz: 'Saltos horizontales',
    vert: 'Saltos verticales',
    lanz: 'Lanzamientos',
  },

  estados: {
    pendiente: 'Pendiente',
    hecha: 'Hecha',
    no_realizada: 'No realizada',
    nulo: 'Nulo',
    salvado: 'Salvado',
    fallo: 'Fallo',
    pasado: 'Pasado',
  },

  superficies: { pista: 'Pista', calle: 'Calle' },
  gestos: { completo: 'Completo', parado: 'Parado' },
  metodos: { real: 'Real', epley: 'Epley', manual: 'Manual' },
  origenes: { entreno: 'Entreno', test: 'Test', competicion: 'Competición' },

  /**
   * Validación de datos (contrato, sección 12). Cada mensaje acompaña a la ruta
   * del campo, por ejemplo «semanas[0].fecha_inicio: 2026-11-24 no es lunes».
   */
  validacion: {
    /** «debe ser un entero positivo (vale -3)» o, si el campo no está, «(falta)». */
    debeSer: (esperado: string, valor: unknown) =>
      `debe ser ${esperado} (${valor === undefined ? 'falta' : `vale ${JSON.stringify(valor)}`})`,
    unoDe: (valores: readonly string[]) => `uno de: ${valores.join(', ')}`,
    /** Lo que debe ser un campo, para `debeSer`. */
    esperado: {
      texto: 'un texto',
      textoNoVacio: 'un texto no vacío',
      textoONulo: 'un texto o null',
      listaTextos: 'una lista de textos',
      listaTextosNoVacia: 'una lista de textos no vacía',
      booleano: 'verdadero o falso',
      numeroONulo: 'un número o null',
      enteroPositivo: 'un entero positivo',
      enteroPositivoONulo: 'un entero positivo o null',
      enteroNoNegativo: 'un entero ≥ 0',
      enteroNoNegativoONulo: 'un entero ≥ 0 o null',
      instante: 'un instante en milisegundos',
      instanteONulo: 'un instante en milisegundos o null',
      fecha: 'una fecha AAAA-MM-DD',
      fechaONulo: 'una fecha AAAA-MM-DD o null',
      mes: 'un mes del 1 al 12',
      metros: 'un entero positivo (metros)',
      metrosONulo: 'un entero positivo (metros) o null',
      centesimas: 'un entero positivo (centésimas)',
      centesimasONulo: 'un entero positivo (centésimas) o null',
      cm: 'un entero positivo (cm)',
      cmONulo: 'un entero positivo (cm) o null',
      mm: 'un entero positivo (mm)',
      gramos: 'un entero positivo (gramos)',
      gramosONulo: 'un entero positivo (gramos) o null',
      listaGramos: 'una lista de pesos en gramos (enteros positivos)',
      segundos: 'un entero ≥ 0 (segundos)',
      segundosONulo: 'un entero ≥ 0 (segundos) o null',
      recuperacion: 'un entero de 0 a 1200 (segundos)',
      intensidad: 'un entero del 1 al 150',
      rpe: 'un entero del 1 al 10 o null',
      kgPlan: 'un número ≥ 0 y múltiplo de 0,25',
      kgONulo: 'un número ≥ 0 y múltiplo de 0,25, o null',
      kgReferencia: 'un número de kg positivo y múltiplo de 0,25',
      baseId: 'null o el id de otro ejercicio del catálogo',
      cicloId: 'null o el id de un ciclo que existe',
      serieId: 'null o el id de una serie que existe',
    },
    formatoCopia: (formato: string) => `debe ser «${formato}»`,
    noEsObjetoJson: 'no es un objeto JSON',
    noEsObjeto: 'no es un objeto',
    debeSerObjeto: 'debe ser un objeto',
    debeSerObjetoONulo: 'debe ser un objeto o null',
    debeSerLista: 'debe ser una lista',
    listaConEjercicios: 'debe ser una lista con algún ejercicio',
    formaVallas: 'debe ser null o { n, altura_mm, separacion_cm }',
    objetivoDistancia: 'cada distancia en metros debe tener un tiempo entero positivo en centésimas',
    idRepetido: (id: string) => `el id «${id}» está repetido`,
    idSerieRepetido: (id: string) => `el id de serie «${id}» está repetido`,
    idBloqueRepetido: (id: string) => `el id de bloque «${id}» está repetido`,
    nombreRepetido: (nombre: string, otro: number) =>
      `«${nombre}» se confunde con el ejercicio ${otro} (mismo nombre sin mayúsculas, acentos ni signos)`,
    noEsPredefinido: (id: string) => `«${id}» no es un predefinido del anexo A`,
    debeSerPredefinido: (id: string) => `«${id}» es un id del anexo A: debe ser predefinido`,
    noEsLunes: (fecha: string) => `${fecha} no es lunes`,
    semanaRepetida: (fecha: string, otra: number) => `la semana del ${fecha} ya existe (semanas[${otra}])`,
    guardadaSinTitulo: 'una sesión guardada necesita título',
    guardadaSinFin: 'una sesión guardada necesita hora de fin',
    guardadaConPendientes: 'una sesión guardada no puede tener series pendientes',
    variosBorradores: (n: number) => `solo puede haber un borrador y hay ${n}`,
    seccionRepetida: (seccion: string) => `la sección «${seccion}» está repetida en la sesión`,
    ejercicioDeOtraSeccion: (id: string, suya: string, esta: string) => `«${id}» es de la sección ${suya}, no de ${esta}`,
    transicionConPeso: 'un ejercicio de transición no lleva peso (debe ser null)',
    hechaSinReps: 'una serie hecha necesita al menos 1 repetición',
    hechaSinKg: 'una serie hecha necesita los kg (0 = peso corporal)',
    prGymSinTest: 'en gimnasio solo puede ser PR una serie de test',
    hechaSinTiempo: 'una serie hecha necesita su tiempo',
    salvadoSinAltura: 'una altura salvada necesita su altura',
    validoSinMarca: 'un intento válido necesita su marca',
    nuloConMarca: 'un nulo no tiene marca (debe ser null)',
    ejercicioNoExiste: (id: string | undefined) => `el ejercicio «${id}» no existe en el catálogo`,
    ejercicioNoEsDeSeccion: (id: string, seccion: string) => `el ejercicio «${id}» no es de la sección ${seccion}`,
    formaClave: (clave: string, forma: string) => `«${clave}» no tiene la forma ${forma}`,
    /** La forma de la clave de cada sección (contrato, sección 7). */
    formasClave: {
      gym: 'ejercicio_id',
      carrera: 'distancia_m|clavos (o, con vallas, distancia_m|clavos|n|altura_mm|separacion_cm)',
      horiz: 'ejercicio_id|apoyos|clavos',
      vert: 'ejercicio_id|clavos',
      lanz: 'ejercicio_id|peso_g|gesto',
    },
  },

  /** Importar una copia de seguridad y migrar datos de una versión anterior (11.2 y 13). */
  importar: {
    noEsJson: 'El archivo no es un JSON válido.',
    noEsCopia: 'Este archivo no es una copia de seguridad de la app.',
    sinVersion: 'La copia no dice de qué versión es (version_esquema).',
    versionMasNueva: (version: number, versionApp: number) =>
      `La copia es de una versión más nueva de la app (esquema ${version}; esta app usa el ${versionApp}). Actualiza la app para importarla.`,
    faltaMigracion: (desde: number) => `Falta la migración de la versión ${desde} a la ${desde + 1}.`,
    datosMasNuevos: (version: number) =>
      `Los datos de este dispositivo son de una versión más nueva de la app (esquema ${version}). Actualiza la app.`,
    migracionNoValida: (ruta: string, mensaje: string) => `La migración dejó datos no válidos: ${ruta}: ${mensaje}`,
    /** Motivo que se guarda con la copia automática previa a una migración (sección 10). */
    motivoCopiaMigracion: (desde: number, hasta: number) => `antes de migrar del esquema ${desde} al ${hasta}`,
  },

  /** Guardar el entreno, las marcas y exportar. */
  guardar: {
    sinDatos: 'No hay datos en este dispositivo.',
    yaGuardada: 'Esta sesión ya estaba guardada.',
    sinTitulo: 'Pon un título a la sesión antes de guardarla.',
    sesionNoValida: 'La sesión tiene datos no válidos.',
    marcaNoValida: 'La marca tiene datos no válidos.',
  },

  /** Exportación a Excel (contrato, 11.3): nombres de hoja y cabeceras. */
  excel: {
    // Una hoja por tema (11.3), en este orden.
    hojas: {
      sesiones: 'Sesiones',
      gym: 'Gimnasio',
      carrera: 'Carrera',
      horiz: 'Saltos horizontales',
      vert: 'Saltos verticales',
      lanz: 'Lanzamientos',
      marcas: 'Marcas',
    },
    columnas: {
      fecha: 'Fecha',
      temporada: 'Temporada',
      ciclo: 'Ciclo',
      semana: 'Semana (tipo)',
      sesion: 'Sesión (título)',
      titulo: 'Título',
      seccion: 'Sección',
      ejercicio: 'Ejercicio',
      orden: 'Orden',
      bloque: 'Bloque',
      estado: 'Estado',
      test: 'Test',
      pr: 'PR',
      origen: 'Origen',
      clavos: 'Clavos',
      superficie: 'Superficie',
      recuperacion: 'Recuperación (s)',
      distancia: 'Distancia (m)',
      tiempo: 'Tiempo (s)',
      ritmo: 'Ritmo (s/km)',
      intensidad: 'Intensidad (%)',
      vallas: 'Vallas (nº)',
      vallasAltura: 'Vallas altura (cm)',
      vallasSeparacion: 'Vallas separación (m)',
      repsPrevistas: 'Reps previstas',
      reps: 'Reps',
      peso: 'Peso (kg)',
      rpe: 'RPE',
      apoyos: 'Apoyos',
      marca: 'Marca (m)',
      altura: 'Altura (m)',
      pertiga: 'Pértiga',
      agarre: 'Agarre',
      pesoArtefacto: 'Peso artefacto (kg)',
      gesto: 'Gesto',
      nota: 'Nota',
      duracion: 'Duración (min)',
      diaTest: 'Día de test',
      comentario: 'Comentario',
      valor: 'Valor',
      unidad: 'Unidad',
      metodo: 'Método',
      repsTest: 'Reps test',
    },
  },
} as const;
