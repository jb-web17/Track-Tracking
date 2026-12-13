// Textos que ve el usuario. Las pantallas los piden por nombre (`es.secciones.gym`);
// ningún texto visible se escribe dentro de un componente. Los números y las
// fechas no van aquí: se formatean con Intl en el idioma de abajo.

/** Idioma para Intl (números, fechas, unidades). */
export const IDIOMA = 'es-ES';

export const es = {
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
    hojas: { series: 'Series', sesiones: 'Sesiones', referencias: 'Referencias' },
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
