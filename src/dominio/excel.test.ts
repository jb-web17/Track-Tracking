import contrato from '../../CONTRATO_DATOS.md?raw';
import { datosDelEjemplo, ponerMetodo } from './ayuda-pruebas';
import { anchoColumna, hojasExcel, nombreArchivoExcel, sombreadoPorSesion, type Celda, type HojaExcel } from './excel';
import { serieHojaDeCalculo } from './fechas';
import { ejerciciosLanz } from './lanzamientos';
import { seriesDeSesion } from './series';
import type { Datos, SerieCarrera } from './tipos';

/** Las cabeceras que manda el contrato (11.3), leídas del propio CONTRATO_DATOS.md. */
function cabecerasDelContrato(hoja: string): string[] {
  const m = new RegExp(`\\*\\*Hoja \`${hoja}\`\\*\\*[^\\n]*\\n\\n\`([^\`]+)\``).exec(contrato);
  if (!m) throw new Error(`No encuentro la hoja ${hoja} en el contrato`);
  return m[1]!.split(' · ');
}

/** Las filas de una hoja como objetos `{ cabecera: valor }`, para leer las pruebas con nombres. */
function filas(hoja: HojaExcel): Record<string, Celda>[] {
  return hoja.filas.map((f) => Object.fromEntries(hoja.columnas.map((c, i) => [c.titulo, f[i]!])));
}

const NOMBRES = ['Sesiones', 'Gimnasio', 'Carrera', 'Saltos horizontales', 'Saltos verticales', 'Lanzamientos', 'Marcas'] as const;

function libro(datos: Datos = datosDelEjemplo()) {
  const hojas = hojasExcel(datos);
  const [sesiones, gym, carrera, horiz, vert, lanz, marcas] = hojas;
  return { hojas, sesiones: sesiones!, gym: gym!, carrera: carrera!, horiz: horiz!, vert: vert!, lanz: lanz!, marcas: marcas! };
}

const FECHA_23_NOV = 46349; // número de serie del 23-11-2026 en una hoja de cálculo
const dia = (d: number) => FECHA_23_NOV + d;

describe('Excel: estructura (11.3)', () => {
  it('siete hojas, una por tema, con las cabeceras del contrato y en su orden', () => {
    const { hojas } = libro();
    expect(hojas.map((h) => h.nombre)).toEqual([...NOMBRES]);
    for (const h of hojas) expect(h.columnas.map((c) => c.titulo), h.nombre).toEqual(cabecerasDelContrato(h.nombre));
  });

  it('temporada, ciclo y semana solo en Sesiones; Origen solo en Marcas', () => {
    for (const h of libro().hojas) {
      const titulos = h.columnas.map((c) => c.titulo);
      for (const t of ['Temporada', 'Ciclo', 'Semana (tipo)']) expect(titulos.includes(t), `${h.nombre}/${t}`).toBe(h.nombre === 'Sesiones');
      expect(titulos.includes('Origen'), h.nombre).toBe(h.nombre === 'Marcas');
    }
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
    for (const h of libro().hojas) expect(h.columnas[0], h.nombre).toMatchObject({ titulo: 'Fecha', formato: 'dd/mm/yyyy' });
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
    expect(filas(sesiones).map((f) => f.Fecha)).toEqual([0, 1, 3, 5, 7, 8].map(dia));
  });

  it('sin un ciclo guardado, el deducido, con su mes; una semana sin definir, vacío', () => {
    const d = datosDelEjemplo();
    d.ciclos = [];
    d.semanas = d.semanas.filter((s) => s.fecha_inicio === '2026-11-30').map((s) => ({ ...s, ciclo_id: null }));
    expect(filas(libro(d).sesiones).map((f) => f.Ciclo)).toEqual([null, null, null, null, 'Diciembre', 'Diciembre']);
  });

  it('sin sombreado', () => {
    expect(libro().sesiones.sombreadas.every((s) => !s)).toBe(true);
  });

  it('el entreno en curso no sale (ni en Sesiones ni en las hojas de series)', () => {
    const datos = datosDelEjemplo();
    Object.assign(datos.sesiones[5]!, { estado: 'borrador', fin_ms: null, duracion_s: null });
    const { hojas, sesiones } = libro(datos);
    expect(sesiones.filas).toHaveLength(5);
    for (const h of hojas.slice(1, 6)) expect(filas(h).some((f) => f.Fecha === dia(8)), h.nombre).toBe(false);
  });
});

describe('Excel: hojas de series', () => {
  it('una fila por serie hecha, nula, salvada o fallada, cada una en la hoja de su sección', () => {
    const { gym, carrera, horiz, vert, lanz } = libro();
    // Las 107 series del ejemplo: 75 hechas, 12 salvadas, 13 fallos, 7 nulos.
    expect([gym, carrera, horiz, vert, lanz].map((h) => h.filas.length)).toEqual([20, 22, 20, 25, 20]);
    expect(filas(vert).filter((f) => f.Estado === 'Fallo')).toHaveLength(13);

    const datos = datosDelEjemplo();
    const sec = datos.sesiones[0]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('la primera sección del ejemplo es carrera');
    Object.assign(sec.ejercicios[0]!.bloques[0]!.series[0]!, { estado: 'no_realizada', tiempo_cs: null });
    expect(libro(datos).carrera.filas).toHaveLength(21);
  });

  it('una serie de carrera hecha sin tiempo sale con el tiempo y el ritmo en blanco', () => {
    const datos = datosDelEjemplo();
    const sec = datos.sesiones[0]!.secciones[0]!;
    if (sec.tipo !== 'carrera') throw new Error('la primera sección del ejemplo es carrera');
    sec.ejercicios[0]!.bloques[0]!.series[0]!.tiempo_cs = null;
    const { carrera } = libro(datos);
    expect(carrera.filas).toHaveLength(22);
    expect(filas(carrera)[0]).toMatchObject({ 'Tiempo (s)': null, 'Ritmo (s/km)': null, 'Distancia (m)': 60 });
  });

  it('cada fila lleva la fecha y el título de su sesión', () => {
    const { hojas } = libro();
    for (const h of hojas.slice(1, 6)) {
      for (const f of filas(h)) {
        expect(f.Fecha, h.nombre).toEqual(expect.any(Number));
        expect(f['Sesión (título)'], h.nombre).toEqual(expect.any(String));
      }
    }
  });

  it('Orden cuenta dentro de la sección en esa sesión, también con un ejercicio repetido', () => {
    const { gym, horiz } = libro();
    // 24-11: 5 series de sentadilla y después el peso muerto rumano, que sigue en 6.
    expect(filas(gym).filter((f) => f.Fecha === dia(1)).map((f) => `${f.Ejercicio} ${f.Orden}`)).toEqual([
      'Sentadilla 1', 'Sentadilla 2', 'Sentadilla 3', 'Sentadilla 4', 'Sentadilla 5',
      'Peso muerto rumano 6', 'Peso muerto rumano 7', 'Peso muerto rumano 8',
    ]);
    // Los saltos de ese día empiezan en 1, aunque antes haya 8 series de gimnasio.
    expect(filas(horiz).find((f) => f.Fecha === dia(1))!.Orden).toBe(1);
    // 01-12: el salto de longitud va dos veces (7 + 4 series); el segundo sigue en 8.
    expect(filas(horiz).filter((f) => f.Fecha === dia(8)).map((f) => f.Orden)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('Orden cuenta también las series que no salen: si la tercera no se hizo, se ve 1, 2, 4', () => {
    const datos = datosDelEjemplo();
    const sec = datos.sesiones[1]!.secciones[0]!;
    if (sec.tipo !== 'gym') throw new Error('la primera sección del 24-11 es gimnasio');
    Object.assign(sec.ejercicios[0]!.series[2]!, { estado: 'no_realizada', reps: null, kg: null });
    expect(filas(libro(datos).gym).filter((f) => f.Fecha === dia(1)).map((f) => f.Orden).slice(0, 4)).toEqual([1, 2, 4, 5]);
  });

  it('sombreado alterno: las filas de una sesión comparten fondo y cambia con la siguiente', () => {
    const { gym, carrera, lanz } = libro();
    const n = (k: number, v: boolean) => Array<boolean>(k).fill(v);
    expect(gym.sombreadas).toEqual([...n(8, false), ...n(4, true), ...n(8, false)]); // 24-11, 26-11, 01-12
    expect(carrera.sombreadas).toEqual([...n(8, false), ...n(4, true), ...n(10, false)]); // 23-11, 28-11, 30-11
    expect(lanz.sombreadas).toEqual([...n(8, false), ...n(12, true)]); // 28-11, 30-11 (peso y disco)
    expect(sombreadoPorSesion(['a', 'a', 'b', 'c', 'c'])).toEqual([false, false, true, false, false]);
    expect(sombreadoPorSesion([])).toEqual([]);
  });

  it('una sección sin series da su hoja con la cabecera y sin filas', () => {
    const datos = datosDelEjemplo();
    for (const s of datos.sesiones) s.secciones = s.secciones.filter((x) => x.tipo !== 'lanz');
    const { lanz } = libro(datos);
    expect(lanz.nombre).toBe('Lanzamientos');
    expect(lanz.columnas.map((c) => c.titulo)).toEqual(cabecerasDelContrato('Lanzamientos'));
    expect(lanz.filas).toEqual([]);
    expect(lanz.sombreadas).toEqual([]);
  });

  it('carrera: el objetivo, en segundos y solo si la serie lo tiene', () => {
    const copia = datosDelEjemplo();
    const serie = copia.sesiones.flatMap((s) => seriesDeSesion(s)).find((x) => x.seccion === 'carrera')!.serie as SerieCarrera;
    serie.objetivo_cs = 755;
    const objetivos = filas(libro(copia).carrera).map((f) => f['Objetivo (s)']);
    expect(objetivos.filter((o) => o === 7.55)).toHaveLength(1);
    expect(objetivos.filter((o) => o != null && o !== '')).toHaveLength(1);
  });

  it('carrera: el 7,42 en 60 m, en segundos y con su ritmo', () => {
    const fila = filas(libro().carrera).find((f) => f['Tiempo (s)'] === 7.42)!;
    expect(fila).toMatchObject({
      Fecha: dia(7),
      'Sesión (título)': 'Velocidad + lanzamientos',
      Bloque: 1,
      Orden: 1,
      Test: 'No',
      PR: 'Sí',
      'Distancia (m)': 60,
      'Intensidad (%)': 85,
      'Recuperación (s)': 180,
      Superficie: 'Pista',
      Clavos: 'Sí',
      'Vallas (nº)': null,
    });
    expect(fila['Ritmo (s/km)']).toBeCloseTo(123.67, 2); // 7,42 s / 60 m × 1000
  });

  it('gimnasio: kilos y repeticiones', () => {
    const sentadilla = filas(libro().gym).filter((f) => f.Fecha === dia(8) && f.Ejercicio === 'Sentadilla');
    expect(sentadilla[2]).toEqual({
      Fecha: dia(8),
      'Sesión (título)': 'Pierna + saltos',
      Ejercicio: 'Sentadilla',
      Orden: 3,
      Test: 'No',
      PR: 'No',
      'Reps previstas': 5,
      Reps: 5,
      'Peso (kg)': 92.5,
      RPE: null,
      RIR: null,
      Nota: null,
    });
  });

  it('lanzamientos: el objetivo, solo en los de su peso', () => {
    const copia = datosDelEjemplo();
    const peso = ejerciciosLanz(copia.sesiones.find((s) => s.fecha === '2026-11-30')!)[0]!;
    Object.assign(peso, { objetivo_cm: 1500, objetivo_peso_g: 6000 });
    peso.series[0]!.peso_g = 5000;
    const objetivos = filas(libro(copia).lanz).map((f) => f['Objetivo (m)']);
    expect(objetivos.filter((o) => o === 15)).toHaveLength(peso.series.length - 1);
  });

  it('saltos y lanzamientos: marcas y alturas en metros, peso del artefacto en kg', () => {
    const { horiz, vert, lanz } = libro();
    expect(filas(vert).find((x) => x.Estado === 'Salvado' && x.PR === 'Sí')).toMatchObject({ 'Altura (m)': 1.85, 'Objetivo (m)': null, Apoyos: 9, Clavos: 'Sí', Pértiga: null, Agarre: null });
    expect(filas(horiz).find((x) => x.PR === 'Sí')).toMatchObject({ 'Marca (m)': 6.52, 'Objetivo (m)': null, Apoyos: 12, Clavos: 'Sí' });
    expect(filas(horiz).find((x) => x.Estado === 'Nulo')).toMatchObject({ 'Marca (m)': null });
    expect(filas(lanz).find((x) => x.PR === 'Sí')).toMatchObject({ Ejercicio: 'Lanzamiento de peso', 'Marca (m)': 14.81, 'Objetivo (m)': null, 'Peso artefacto (kg)': 6, Gesto: 'Completo' });
  });

  it('el ejercicio sale con el nombre que tenía en la sesión; en Marcas, con el actual', () => {
    const datos = datosDelEjemplo();
    datos.ejercicios.find((e) => e.id === 'pre:sentadilla')!.nombre = 'Sentadilla trasera';
    const { gym, marcas } = libro(datos);
    expect(filas(gym).some((f) => f.Ejercicio === 'Sentadilla')).toBe(true);
    expect(filas(gym).some((f) => f.Ejercicio === 'Sentadilla trasera')).toBe(false);
    expect(filas(marcas).map((f) => f.Ejercicio)).toContain('Sentadilla trasera');
  });
});

describe('Excel: hoja Marcas', () => {
  it('una fila por referencia, en orden de fecha, con el valor en su unidad legible', () => {
    const f = filas(libro().marcas);
    expect(f).toHaveLength(3);
    expect(f[0]).toEqual({
      Fecha: dia(-156), // 20-06-2026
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
      RIR: null,
      'RM real (kg)': null,
      'RM estimado sin RIR (kg)': null,
      'RM estimado con RIR (kg)': null,
      Origen: 'Competición',
      Nota: 'Mejor marca anterior a la app',
    });
    expect(f[1]).toMatchObject({ Sección: 'Gimnasio', Ejercicio: 'Sentadilla a 90°', Valor: 120, Unidad: 'kg', Método: 'Real', 'Reps test': 1, Origen: 'Test', Clavos: null, 'Distancia (m)': null });
  });

  it('un test de gimnasio lleva sus tres RM y su RIR; cuál da los % lo dice el método', () => {
    const datos = datosDelEjemplo();
    const test_gym = { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: 1 } };
    const ref = Object.assign(datos.referencias[0]!, { reps_test: 3, test_gym });
    const fila = () => filas(libro(datos).marcas)[1]!;
    const tres = { 'Reps test': 3, RIR: 1, 'RM real (kg)': 110, 'RM estimado sin RIR (kg)': 121, 'RM estimado con RIR (kg)': 124.75 };
    ponerMetodo(ref, 'epley_rir');
    expect(fila()).toMatchObject({ Valor: 124.75, Método: 'Epley con RIR', ...tres });
    ponerMetodo(ref, 'real');
    expect(fila()).toMatchObject({ Valor: 110, Método: 'Real', ...tres });
  });

  it('una marca con vallas lleva sus tres columnas, con las unidades de la hoja Carrera', () => {
    const datos = datosDelEjemplo();
    datos.referencias[2]!.clave = '60|1|5|1067|914'; // 60 m vallas: 5 vallas de 1,067 m separadas 9,14 m
    const { marcas, carrera } = libro(datos);
    expect(filas(marcas)[0]).toMatchObject({ 'Distancia (m)': 60, Clavos: 'Sí', 'Vallas (nº)': 5, 'Vallas altura (cm)': 106.7, 'Vallas separación (m)': 9.14 });
    for (const titulo of ['Vallas (nº)', 'Vallas altura (cm)', 'Vallas separación (m)']) {
      const enMarcas = marcas.columnas.find((c) => c.titulo === titulo)!;
      const enCarrera = carrera.columnas.find((c) => c.titulo === titulo)!;
      expect(enMarcas.formato).toBe(enCarrera.formato);
    }
  });

  it('una marca de altura lleva sus apoyos y su calzado', () => {
    const datos = datosDelEjemplo();
    Object.assign(datos.referencias[2]!, { seccion: 'vert', clave: 'pre:salto-altura|5|1', valor: 170 });
    expect(filas(libro(datos).marcas)[0]).toMatchObject({ Sección: 'Saltos verticales', Ejercicio: 'Salto de altura', Apoyos: 5, Clavos: 'Sí', Valor: 1.7, Unidad: 'm' });
  });

  it('una marca sin fecha va primero, con la fecha vacía', () => {
    const datos = datosDelEjemplo();
    datos.referencias[2]!.fecha = null;
    expect(filas(libro(datos).marcas)[0]).toMatchObject({ Fecha: null, Sección: 'Carrera' });
  });

  it('sin sombreado', () => {
    expect(libro().marcas.sombreadas.every((s) => !s)).toBe(true);
  });
});
