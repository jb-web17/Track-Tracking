// Los textos de Saltos verticales con el 24 nov y el 1 dic de ejemplo_v1.json.
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import type { SerieVert } from '../../dominio/tipos';
import { ejerciciosVert, notacion, resumenVert } from '../../dominio/verticales';
import { textoAnteriorVert, textoComoVert, textoIntentoVert, textoNotacion, textoPartida, textoResumenVert } from './logica';

// Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
const plano = (t: string) => t.replace(/\s/g, ' ');
const del = (fecha: string) => ejerciciosVert(datosDelEjemplo().sesiones.find((s) => s.fecha === fecha && ejerciciosVert(s).length > 0)!)[0]!;
const antes = resumenVert(del('2026-11-24').series)[0]!;
const hoy = del('2026-12-01');
const salvado: SerieVert = { ...hoy.series.find((s) => s.altura_cm === 185 && s.estado === 'salvado')!, nota: null };

describe('lo que dice Saltos verticales', () => {
  it('cómo se salta: la pértiga y el agarre, solo si los hay', () => {
    expect(textoComoVert({ apoyos: 9, clavos: true, pertiga: null, agarre: null }, 'puños')).toBe('9 apoyos · clavos');
    expect(plano(textoComoVert({ apoyos: 14, clavos: true, pertiga: '4,40 m · 140 lb', agarre: 14.5 }, 'puños'))).toBe('14 apoyos · clavos · 4,40 m · 140 lb · 14,5 puños');
  });

  it('debajo del intento: si salva el objetivo, si no se hizo y el comentario', () => {
    const como = textoComoVert(salvado, 'puños');
    expect(textoIntentoVert(salvado, 185, 'puños')).toBe(`${como} · ✓ objetivo`);
    expect(textoIntentoVert(salvado, 190, 'puños')).toBe(como);
    expect(textoIntentoVert({ ...salvado, estado: 'fallo' }, 185, 'puños')).toBe(como);
    expect(textoIntentoVert({ ...salvado, estado: 'no_realizada', nota: 'Molestia' }, 185, 'puños')).toBe(`no realizado · ${como} · Molestia`);
  });

  it('las alturas, como en una competición', () => {
    expect(plano(textoNotacion(notacion(hoy)))).toMatch(/1,85 m [X–]*O · 1,90 m XXX$/);
    expect(plano(textoNotacion([{ altura_cm: 175, resultados: ['pasado'] }, { altura_cm: 180, resultados: ['fallo', 'salvado'] }]))).toBe('1,75 m – · 1,80 m XO');
  });

  it('la semana anterior, en una línea; los apoyos y el calzado, solo si no son los de hoy', () => {
    expect(plano(textoAnteriorVert(antes, 'Carga 1', { apoyos: 9, clavos: true }))).toBe('Carga 1: mejor 1,80 m en 11 intentos');
    for (const hoy of [{ apoyos: 5, clavos: true }, { apoyos: 9, clavos: false }]) {
      expect(plano(textoAnteriorVert(antes, 'Carga 1', hoy))).toBe('Carga 1: mejor 1,80 m en 11 intentos · 9 apoyos · clavos');
    }
    expect(textoAnteriorVert({ apoyos: 9, clavos: true, mejor_cm: null, salvados: 0, fallos: 1 }, 'Carga 1', { apoyos: 9, clavos: true })).toBe('Carga 1: ninguna altura salvada en 1 intento');
  });

  it('el resumen por apoyos y calzado', () => {
    const { como, detalle } = textoResumenVert(resumenVert(hoy.series)[0]!);
    expect([como, plano(detalle)]).toEqual(['9 apoyos · clavos', 'mejor 1,85 m en 14 intentos · 7 fallos']);
    expect(plano(textoResumenVert({ apoyos: 5, clavos: false, mejor_cm: 160, salvados: 1, fallos: 0 }).detalle)).toBe('mejor 1,60 m en 1 intento');
  });

  it('de dónde sale la altura con la que se empieza', () => {
    const partida = { altura_cm: 165, paso_cm: 5, apoyos: 9, clavos: true, pertiga: null, agarre: null };
    expect(plano(textoPartida({ ...partida, fecha: '2026-12-01' }, '2026-12-20'))).toBe('Es donde empezaste la última vez con 9 apoyos: 1,65 m, el 1 dic.');
    expect(textoPartida({ ...partida, fecha: null }, '2026-12-20')).toBe('Aún no lo has hecho con 9 apoyos: es la altura de partida de la lista.');
  });
});
