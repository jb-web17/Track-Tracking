import contrato from '../../CONTRATO_DATOS.md?raw';
import { datosDelEjemplo } from './ayuda-pruebas';
import { anchoColumna, hojasExcel, nombreArchivoExcel, type Celda, type HojaExcel } from './excel';
import { serieHojaDeCalculo } from './fechas';

/** Las cabeceras que manda el contrato (11.3), leídas del propio CONTRATO_DATOS.md. */
function cabecerasDelContrato(hoja: string): string[] {
  const m =new RegExp(`\\*\\*Hoja \`${hoja}\`\\*\\*[^\\n]*\\n\\n\`([^\`]+)\``).exec(contrato);
  if (!m) throw new Error(`No encuentro la hoja ${hoja} en el contrato`);
  return m[1]!.split(' · ');
}

/** Las filas de una hoja como objetos `{ cabecera: valor }`, para leer las pruebas con nombres. */
function filas(hoja: HojaExcel): Record<string, Celda>[] {
  return hoja.filas.map((f) => Object.fromEntries(hoja.columnas.map((c, i) => [c.titulo, f[i]!])));
}

function libro(datos = datosDelEjemplo()) {
  const [series, sesiones, referencias] = hojasExcel(datos);
  return { series: series!, sesiones: sesiones!, referencias: referencias! };
}

const FECHA_23_NOV = 46349; // número de serie del 23-11-2026 en una hoja de cálculo

describe('Excel: estructura (11.3)', () => {
  it('tres hojas con las cabeceras del contrato, en su orden', () => {
    const { series, sesiones, referencias } = libro();
    expect([series.nombre, sesiones.nombre, referencias.nombre]).toEqual(['Series', 'Sesiones', 'Referencias']);
    expect(series.columnas.map((c) => c.titulo)).toEqual(cabecerasDelContrato('Series'));
    expect(sesiones.columnas.map((c) => c.titulo)).toEqual(cabecerasDelContrato('Sesiones'));
    expect(referencias.columnas.map((c) => c.titulo)).toEqual(cabecerasDelContrato('Referencias'));
  });

  it('números como números, textos como textos, y vacío en vez de 0, null o «»', () => {
    for (const hoja of hojasExcel(datosDelEjemplo())) {
      hoja.columnas.forEach((col, i) => {
        for (const fila of hoja.filas) {
          const v = fila[i];
          if (v === null) continue;
          if (col.formato === null) expect(typeof v, `${hoja.nombre}/${col.titulo}`).toBe('string');
          else expect(Number.isFinite(v), `${hoja.nombre}/${col.titulo}`).toBe(true);
          expect(v).not.toBe('');
        }
      });
    }
  });

  it('las fechas son números de serie con formato de fecha', () => {
    expect(serieHojaDeCalculo('1970-01-01')).toBe(25569);
    expect(serieHojaDeCalculo('2026-11-23')).toBe(FECHA_23_NOV);
    const { sesiones } = libro();
    expect(sesiones.columnas[0]).toMatchObject({ titulo: 'Fecha', formato: 'dd/mm/yyyy' });
  });

  it('nombre del archivo', () => {
    expect(nombreArchivoExcel('2026-12-12')).toBe('entreno-2026-12-12.xlsx');
  });

  it('el ancho de columna deja leer la cabecera y no pasa de 40', () => {
    expect(anchoColumna('Peso artefacto (kg)', [6, 7.26])).toBe(21);
    expect(anchoColumna('PR', ['Sí', 'No'])).toBe(6);
    expect(anchoColumna('Nota', ['x'.repeat(100)])).toBe(40);
  });
});

describe('Excel: hoja Sesiones', () => {
  it('una fila por sesión guardada, en orden de fecha', () => {
    const { sesiones } = libro();
    expect(sesiones.filas).toHaveLength(6);
    expect(filas(sesiones)[0]).toEqual({
      Fecha: FECHA_23_NOV,
      Temporada: '2026-27',
      Ciclo: 'Mesociclo invierno',
      'Semana (tipo)': 'Carga 1',
      Título: 'Velocidad',
      'Duración (min)': 62,
      'Día de test': 'No',
      RPE: 6,
      Comentario: null,
    });
    expect(filas(sesiones).map((f) => f.Fecha)).toEqual([0, 1, 3, 5, 7, 8].map((d) => FECHA_23_NOV + d));
  });

  it('el entreno en curso no sale (ni en Sesiones ni en Series)', () => {
    const datos = datosDelEjemplo();
    Object.assign(datos.sesiones[5]!, { estado: 'borrador', fin_ms: null, duracion_s: null });
    const { series, sesiones } = libro(datos);
    expect(sesiones.filas).toHaveLength(5);
    expect(filas(series).some((f) => f.Fecha === FECHA_23_NOV + 8)).toBe(false);
  });
});

describe('Excel: hoja Series', () => {
  it('una fila por serie hecha, nula, salvada o fallada; sin las no realizadas', () => {
    const { series } = libro();
    expect(series.filas).toHaveLength(107); // las 107 series del ejemplo: 75 hechas, 12 salvadas, 13 fallos, 7 nulos
    expect(filas(series).filter((f) => f.Estado === 'Fallo')).toHaveLength(13);

    const datos = datosDelEjemplo();
    const sec = datos.sesiones[0]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('la primera sección del ejemplo es carrera');
    Object.assign(sec.ejercicios[0]!.bloques[0]!.series[0]!, { estado: 'no_realizada', tiempo_cs: null });
    expect(libro(datos).series.filas).toHaveLength(106);
  });

  it('carrera: el 7,42 en 60 m, en segundos y con su ritmo', () => {
    const fila = filas(libro().series).find((f) => f['Tiempo (s)'] === 7.42)!;
    expect(fila).toMatchObject({
      Fecha: FECHA_23_NOV + 7,
      'Semana (tipo)': 'Carga 2',
      'Sesión (título)': 'Velocidad + lanzamientos',
      Sección: 'Carrera',
      Ejercicio: 'Series y rodajes',
      Orden: 1,
      Bloque: 1,
      Estado: 'Hecha',
      Test: 'No',
      PR: 'Sí',
      Origen: 'Entreno',
      Clavos: 'Sí',
      Superficie: 'Pista',
      'Recuperación (s)': 180,
      'Distancia (m)': 60,
      'Intensidad (%)': 85,
      'Vallas (nº)': null,
      'Peso (kg)': null,
      'Marca (m)': null,
    });
    expect(fila['Ritmo (s/km)']).toBeCloseTo(123.67, 2); // 7,42 s / 60 m × 1000
  });

  it('gimnasio: kilos y repeticiones; las columnas de otras secciones, vacías', () => {
    const sentadilla = filas(libro().series).filter((f) => f.Fecha === FECHA_23_NOV + 8 && f.Ejercicio === 'Sentadilla');
    expect(sentadilla[2]).toMatchObject({ Sección: 'Gimnasio', Orden: 3, 'Reps previstas': 5, Reps: 5, 'Peso (kg)': 92.5, Clavos: null, Bloque: null, 'Tiempo (s)': null });
  });

  it('saltos y lanzamientos: marcas y alturas en metros, peso del artefacto en kg', () => {
    const f = filas(libro().series);
    expect(f.find((x) => x.Estado === 'Salvado' && x.PR === 'Sí')).toMatchObject({ Sección: 'Saltos verticales', 'Altura (m)': 1.85, Apoyos: 9, Clavos: 'Sí' });
    expect(f.find((x) => x.Sección === 'Saltos horizontales' && x.PR === 'Sí')).toMatchObject({ 'Marca (m)': 6.52, Apoyos: 12 });
    expect(f.find((x) => x.Sección === 'Saltos horizontales' && x.Estado === 'Nulo')).toMatchObject({ 'Marca (m)': null });
    expect(f.find((x) => x.Sección === 'Lanzamientos' && x.PR === 'Sí')).toMatchObject({ 'Marca (m)': 14.81, 'Peso artefacto (kg)': 6, Gesto: 'Completo', Clavos: null });
  });

  it('el ejercicio sale con el nombre que tenía en la sesión; en Referencias, con el actual', () => {
    const datos = datosDelEjemplo();
    datos.ejercicios.find((e) => e.id === 'pre:sentadilla')!.nombre = 'Sentadilla trasera';
    const { series, referencias } = libro(datos);
    expect(filas(series).some((f) => f.Ejercicio === 'Sentadilla')).toBe(true);
    expect(filas(series).some((f) => f.Ejercicio === 'Sentadilla trasera')).toBe(false);
    expect(filas(referencias).map((f) => f.Ejercicio)).toContain('Sentadilla trasera');
  });
});

describe('Excel: hoja Referencias', () => {
  it('una fila por referencia, en orden de fecha, con el valor en su unidad legible', () => {
    const f = filas(libro().referencias);
    expect(f).toHaveLength(3);
    expect(f[0]).toEqual({
      Fecha: FECHA_23_NOV - 156, // 20-06-2026
      Temporada: '2025-26',
      Sección: 'Carrera',
      Ejercicio: null,
      'Distancia (m)': 60,
      Clavos: 'Sí',
      'Vallas (nº)': null,
      'Vallas altura (cm)': null,
      'Vallas separación (m)': null,
      Apoyos: null,
      'Peso artefacto (kg)': null,
      Gesto: null,
      Valor: 7.48,
      Unidad: 's',
      Método: 'Manual',
      'Reps test': null,
      Origen: 'Competición',
      Nota: 'Mejor marca anterior a la app',
    });
    expect(f[1]).toMatchObject({ Temporada: '2026-27', Sección: 'Gimnasio', Ejercicio: 'Sentadilla', Valor: 120, Unidad: 'kg', Método: 'Real', 'Reps test': 1, Origen: 'Test', Clavos: null, 'Distancia (m)': null });
  });

  it('una marca con vallas lleva sus tres columnas, con las unidades de Series', () => {
    const datos = datosDelEjemplo();
    datos.referencias[2]!.clave = '60|1|5|1067|914'; // 60 m vallas: 5 vallas de 1,067 m separadas 9,14 m
    const vallas = filas(libro(datos).referencias)[0]!;
    expect(vallas).toMatchObject({ 'Distancia (m)': 60, Clavos: 'Sí', 'Vallas (nº)': 5, 'Vallas altura (cm)': 106.7, 'Vallas separación (m)': 9.14 });
    const { referencias } = libro(datos);
    const series = libro(datos).series;
    for (const titulo of ['Vallas (nº)', 'Vallas altura (cm)', 'Vallas separación (m)']) {
      const enReferencias = referencias.columnas.find((c) => c.titulo === titulo)!;
      const enSeries = series.columnas.find((c) => c.titulo === titulo)!;
      expect(enReferencias.formato).toBe(enSeries.formato);
    }
  });

  it('una marca sin fecha va primero, con fecha y temporada vacías', () => {
    const datos = datosDelEjemplo();
    datos.referencias[2]!.fecha = null;
    const primera = filas(libro(datos).referencias)[0]!;
    expect(primera).toMatchObject({ Fecha: null, Temporada: null, Sección: 'Carrera' });
  });
});
