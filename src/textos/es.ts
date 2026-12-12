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
