import { cargarEjemplo } from './ayuda-pruebas';
import { formatearDecimal } from './formato';
import { resumenSemanal, semanaAnteriorConEntrenos, semanasConEntrenos, seriesDeLaSemanaAnterior, type FilaResumen, type ResumenSemanal } from './resumen';
import type { EjercicioGym, SerieGym, SerieHoriz, SerieLanz, SerieVert } from './tipos';

function fila(r: ResumenSemanal, clave: string): FilaResumen {
  const f = r.secciones.flatMap((s) => s.filas).find((x) => x.clave === clave);
  if (!f) throw new Error(`no hay fila ${clave}`);
  return f;
}

describe('Resumen: semana 2 (Carga 2) frente a semana 1 (Carga 1)', () => {
  const r = resumenSemanal(cargarEjemplo(), '2026-11-30')!;

  it('compara con la semana de carga anterior que tiene entrenos', () => {
    expect(r.semana.tipo).toBe('Carga 2');
    expect(r.anterior?.tipo).toBe('Carga 1');
  });

  // Valores de la implementación de referencia del usuario.
  it('60 m con clavos: −6 cs en la mejor serie', () => {
    const f = fila(r, '60|1');
    expect(f.estado).toBe('comparada');
    expect(f.mejor).toEqual({ valor: 742, anterior: 748, diferencia: -6, juicio: 'mejor' });
  });

  it('sentadilla: 1RM estimado de 105,0 a 110,8', () => {
    const f = fila(r, 'pre:sentadilla');
    expect(formatearDecimal(f.mejor.anterior!, 1)).toBe('105,0');
    expect(formatearDecimal(f.mejor.valor!, 1)).toBe('110,8');
    expect(f.mejor.juicio).toBe('mejor');
    expect(f.mejorSerie).toEqual({ kg: 95, reps: 5 });
    expect(f.mejorSerieAnterior).toEqual({ kg: 90, reps: 5 });
  });

  // Calculados a mano sobre ejemplo_v1.json; coinciden con las cifras del boceto del Resumen.
  it('carrera: medias, peor y nueva', () => {
    expect(fila(r, '60|1').media).toEqual({ valor: 753, anterior: 756, diferencia: -3, juicio: 'mejor' });
    expect(fila(r, '150|1').mejor).toEqual({ valor: 1800, anterior: 1790, diferencia: 10, juicio: 'peor' });
    expect(fila(r, '150|1').media).toEqual({ valor: 1835, anterior: 1822, diferencia: 13, juicio: 'peor' });
    expect(fila(r, '300|1').estado).toBe('nueva');
    expect(fila(r, '300|1').mejor.diferencia).toBeNull();
    // El 200 m solo se hizo la semana 1: no aparece.
    expect(r.secciones.flatMap((s) => s.filas).some((f) => f.clave === '200|1')).toBe(false);
  });

  it('saltos horizontales: media de válidos y nulos aparte', () => {
    const f12 = fila(r, 'pre:salto-longitud|12|1');
    expect(f12.mejor).toEqual({ valor: 652, anterior: 641, diferencia: 11, juicio: 'mejor' });
    expect(f12.media).toEqual({ valor: 638, anterior: 630, diferencia: 8, juicio: 'mejor' });
    expect([f12.n, f12.nulos]).toEqual([6, 1]);
    const f8 = fila(r, 'pre:salto-longitud|8|0');
    expect([f8.estado, f8.mejor.valor, f8.media.valor, f8.n]).toEqual(['nueva', 618, 606, 4]);
  });

  it('saltos verticales: mejor altura y % de alturas salvadas', () => {
    const f = fila(r, 'pre:salto-altura|9|1');
    expect(f.mejor).toEqual({ valor: 185, anterior: 180, diferencia: 5, juicio: 'mejor' });
    expect(f.media.valor).toBe(50);
    expect(f.media.anterior).toBeCloseTo(45.45, 2);
    expect(f.media.juicio).toBe('mejor');
    expect(f.n).toBe(14);
  });

  it('lanzamientos: cada peso y gesto por separado', () => {
    const peso = fila(r, 'pre:lanz-peso|6000|c');
    expect(peso.mejor).toEqual({ valor: 1481, anterior: 1452, diferencia: 29, juicio: 'mejor' });
    expect(peso.media).toEqual({ valor: 1467, anterior: 1430, diferencia: 37, juicio: 'mejor' });
    expect([peso.n, peso.nulos]).toEqual([6, 1]);
    expect(fila(r, 'pre:disco|1750|c').estado).toBe('nueva');
  });

  it('gimnasio: la intensidad media es contexto (sin juicio) y usa el RM vigente', () => {
    const f = fila(r, 'pre:sentadilla');
    expect(f.media.valor).toBeCloseTo(77.5, 6); // (95+95+92,5+92,5+90) / 5 / 120
    expect(f.media.anterior).toBeCloseTo(73.33, 2);
    expect(f.media.juicio).toBeNull();
    const pmr = fila(r, 'pre:peso-muerto-rumano');
    expect(pmr.mejor.juicio).toBe('igual'); // 80 × 8 las dos semanas
    expect(pmr.media.valor).toBeNull(); // sin referencia: «—»
  });

  it('gimnasio: la intensidad usa el RM que apunta cada entreno, aunque sea de otro ejercicio (rm_de_id)', () => {
    const copia = cargarEjemplo();
    const rumano = copia.sesiones[5]!.secciones[0]!.ejercicios[1] as EjercicioGym; // 1-dic, 3 × 8 × 80 kg
    rumano.rm_de_id = 'pre:sentadilla'; // RM 120 kg
    const pmr = fila(resumenSemanal(copia, '2026-11-30')!, 'pre:peso-muerto-rumano');
    expect(pmr.media.valor).toBeCloseTo(66.67, 2); // 80 / 120
    expect(pmr.media.anterior).toBeNull(); // el del 24-nov sigue con el suyo, que no tiene RM
  });

  it('volumen, distancia e intentos van como contexto, sin juicio', () => {
    const ctx = Object.fromEntries(r.secciones.map((s) => [s.seccion, s.contexto]));
    expect(ctx.gym).toEqual({ valor: 4245, anterior: 5457.5, diferencia: -1212.5, juicio: null });
    expect(ctx.carrera).toEqual({ valor: 1110, anterior: 1360, diferencia: -250, juicio: null });
    expect(ctx.horiz!.valor).toBe(11);
    expect(ctx.vert!.valor).toBe(14);
    expect(ctx.lanz!.valor).toBe(12);
  });

  it('una serie de carrera sin tiempo suma sus metros, pero no entra en la comparación', () => {
    const copia = cargarEjemplo();
    const de30nov = copia.sesiones.find((s) => s.fecha === '2026-11-30')!.secciones.find((s) => s.tipo === 'carrera')!;
    const series = de30nov.ejercicios.flatMap((e) => e.bloques.flatMap((b) => b.series)).filter((s) => s.estado === 'hecha');
    const la742 = series.find((s) => s.tiempo_cs === 742)!;
    Object.assign(la742, { tiempo_cs: null, es_test: false, pr: false });
    let nuevo = resumenSemanal(copia, '2026-11-30')!;
    const carrera = () => nuevo.secciones.find((s) => s.seccion === 'carrera')!;
    expect(carrera().contexto.valor).toBe(1110);
    expect(fila(nuevo, '60|1').n).toBe(fila(r, '60|1').n - 1);
    expect(fila(nuevo, '60|1').mejor.valor).toBeGreaterThan(742);

    for (const s of series) Object.assign(s, { tiempo_cs: null, es_test: false, pr: false });
    nuevo = resumenSemanal(copia, '2026-11-30')!;
    expect(carrera()).toEqual({ seccion: 'carrera', contexto: { valor: 1110, anterior: 1360, diferencia: -250, juicio: null }, filas: [] });
  });

  it('cabecera: entrenos, tiempo y RPE medio', () => {
    expect(r.entrenos).toEqual({ valor: 2, anterior: 4, diferencia: -2, juicio: null });
    expect(r.tiempo_s.valor).toBe(8220);
    expect(r.tiempo_s.anterior).toBe(17700);
    expect(r.rpe_medio.valor).toBe(7.5);
    expect(r.rpe_medio.anterior).toBe(6.25);
  });

  it('lista los PR de la semana', () => {
    expect(r.prs.map((p) => p.clave).sort()).toEqual(['60|1', 'pre:lanz-peso|6000|c', 'pre:salto-altura|9|1', 'pre:salto-longitud|12|1']);
  });
});

describe('Resumen: primera semana', () => {
  it('todo sale como «Mejores marcas», sin diferencias', () => {
    const r = resumenSemanal(cargarEjemplo(), '2026-11-23')!;
    expect(r.anterior).toBeNull();
    const filas = r.secciones.flatMap((s) => s.filas);
    expect(filas.length).toBeGreaterThan(0);
    expect(filas.every((f) => f.estado === 'mejores_marcas' && f.mejor.diferencia === null && f.mejor.juicio === null)).toBe(true);
  });

  it('una semana que no existe no tiene Resumen', () => {
    expect(resumenSemanal(cargarEjemplo(), '2026-12-07')).toBeNull();
  });

  it('las semanas con entrenos guardados, también las que no tienen tipo', () => {
    const copia = cargarEjemplo();
    expect(semanasConEntrenos(copia.sesiones)).toEqual(['2026-11-23', '2026-11-30']);
    const otra = { ...copia.sesiones[0]!, id: 'ses_otra', fecha: '2026-12-20' };
    expect(semanasConEntrenos([otra, ...copia.sesiones])).toEqual(['2026-11-23', '2026-11-30', '2026-12-14']);
    expect(semanasConEntrenos([{ ...otra, estado: 'borrador' }])).toEqual([]);
  });

  it('salta las semanas anteriores sin entrenos guardados', () => {
    const copia = cargarEjemplo();
    copia.semanas.push({ id: 'sem_vacia', ciclo_id: null, fecha_inicio: '2026-12-07', tipo: 'Descarga', nota: null, creado_en: 0, actualizado_en: 0 });
    expect(semanaAnteriorConEntrenos(copia, '2026-12-14')?.id).toBe('sem_2026-11-30');
  });
});

describe('columna «anterior» dentro de una sesión', () => {
  const copia = cargarEjemplo();
  const pierna1dic = copia.sesiones[5]!;
  const lanz30nov = copia.sesiones[4]!;

  it('gimnasio: la sentadilla del 1-dic se compara con la de la sesión de mismo título de la semana anterior', () => {
    const s = seriesDeLaSemanaAnterior(copia, pierna1dic, 'gym', 0) as SerieGym[];
    expect(s.map((x) => x.kg)).toEqual([90, 90, 87.5, 87.5, 85]);
  });

  it('lanzamientos y verticales', () => {
    const peso = seriesDeLaSemanaAnterior(copia, lanz30nov, 'lanz', 0) as SerieLanz[];
    expect(peso[0]!.distancia_cm).toBe(1452);
    const altura = seriesDeLaSemanaAnterior(copia, pierna1dic, 'vert', 0) as SerieVert[];
    expect(altura).toHaveLength(11);
  });

  it('la segunda aparición del mismo ejercicio se compara con la segunda (y aquí no la hubo)', () => {
    const primera = seriesDeLaSemanaAnterior(copia, pierna1dic, 'horiz', 0) as SerieHoriz[];
    expect(primera[0]!.distancia_cm).toBe(641);
    expect(seriesDeLaSemanaAnterior(copia, pierna1dic, 'horiz', 1)).toBeNull();
  });

  it('sin sesión de mismo título, usa la más reciente que tenga el ejercicio', () => {
    const otra = { ...pierna1dic, titulo: 'Fuerza' };
    expect((seriesDeLaSemanaAnterior(copia, otra, 'gym', 0) as SerieGym[])[0]!.kg).toBe(90);
  });

  it('en la primera semana no se enseña nada', () => {
    expect(seriesDeLaSemanaAnterior(copia, copia.sesiones[1]!, 'gym', 0)).toBeNull();
  });
});
