import { datosDelEjemplo } from './ayuda-pruebas';
import { mejorTiempoDistancia, progresoObjetivo } from './objetivo';

describe('objetivo del Inicio', () => {
  it('el objetivo del ejemplo (100 m) aún no tiene marca: progreso 0', () => {
    const d = datosDelEjemplo();
    expect(progresoObjetivo(d.ajustes.objetivo!, d)).toEqual({ ahora_cs: null, fraccion: 0, falta_cs: null });
  });

  it('«Ahora» es la mejor marca de la distancia: en 60 m, el 7,42 del 30-nov', () => {
    const d = datosDelEjemplo();
    // El 7,48 de la referencia de competición no la mejora.
    expect(mejorTiempoDistancia(d, 60)).toBe(742);
    const objetivo = { ...d.ajustes.objetivo!, prueba: '60 m', distancia_m: 60, inicio_cs: 780, meta_cs: 720 };
    const p = progresoObjetivo(objetivo, d);
    expect(p.ahora_cs).toBe(742);
    expect(p.fraccion).toBeCloseTo(38 / 60);
    expect(p.falta_cs).toBe(22);
  });

  it('cuenta con y sin clavos, pero no las series con vallas', () => {
    const d = datosDelEjemplo();
    const sesion = d.sesiones.find((s) => s.fecha === '2026-11-30')!;
    const sec = sesion.secciones.find((s) => s.tipo === 'carrera')!;
    if (sec.tipo !== 'carrera') throw new Error('se esperaba carrera');
    const serie = sec.ejercicios[0]!.bloques[0]!.series.find((s) => s.tiempo_cs === 742)!;
    serie.clavos = false;
    expect(mejorTiempoDistancia(d, 60)).toBe(742);
    serie.vallas = { n: 5, altura_mm: 1067, separacion_cm: 914 };
    expect(mejorTiempoDistancia(d, 60)).toBe(748);
  });

  it('una marca mejor que la meta llena la barra y no falta nada', () => {
    const d = datosDelEjemplo();
    const objetivo = { ...d.ajustes.objetivo!, distancia_m: 60, inicio_cs: 780, meta_cs: 745 };
    expect(progresoObjetivo(objetivo, d)).toEqual({ ahora_cs: 742, fraccion: 1, falta_cs: 0 });
  });
});
