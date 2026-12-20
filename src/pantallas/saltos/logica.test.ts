// Los textos de Saltos horizontales con el 24 nov y el 1 dic de ejemplo_v1.json.
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { ejerciciosHoriz, resumenSaltos } from '../../dominio/horizontales';
import type { SerieHoriz } from '../../dominio/tipos';
import { textoUltimoObjetivo } from '../HojaObjetivoMarca';
import { diferenciaConObjetivo, textoAnteriorSalto, textoComo, textoIntento, textoResumenSaltos } from './logica';

// Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
const plano = (t: string | null) => t?.replace(/\s/g, ' ') ?? null;
const del = (fecha: string) => ejerciciosHoriz(datosDelEjemplo().sesiones.find((s) => s.fecha === fecha && ejerciciosHoriz(s).length > 0)!);
const [doce, ocho] = del('2026-12-01');
const primero = doce!.series[0]!; // 6,52 m con 12 apoyos y clavos
const nulo = doce!.series.find((s) => s.estado === 'nulo')!;

describe('lo que dice Saltos horizontales', () => {
  it('cómo se salta: apoyos, saltos en multisaltos y nada sin carrera', () => {
    expect(textoComo('salto_carrera', primero)).toBe('12 apoyos · clavos');
    expect(textoComo('multisaltos', { apoyos: 5, clavos: false })).toBe('5 saltos · zapatillas');
    expect(textoComo('salto_sin_carrera', { apoyos: 0, clavos: false })).toBe('zapatillas');
  });

  it('la diferencia con el objetivo, en cm', () => {
    expect([645, 652, 659, null].map((o) => plano(diferenciaConObjetivo(primero, o)))).toEqual(['+7 cm', 'en el objetivo', '-7 cm', null]);
    expect(diferenciaConObjetivo(nulo, 645)).toBeNull();
  });

  it('debajo del intento, con su comentario', () => {
    const con: SerieHoriz = { ...primero, nota: 'Buena batida' };
    expect(plano(textoIntento(con, 'salto_carrera', 645))).toBe('12 apoyos · clavos · +7 cm · Buena batida');
    expect(plano(textoIntento({ ...nulo, nota: null }, 'salto_carrera', 645))).toBe('12 apoyos · clavos');
  });

  it('la semana anterior: distancia, nulo o nada; si cambió el cómo, lo dice', () => {
    const antes = del('2026-11-24')[0]!.series;
    expect(antes.slice(0, 3).map((s) => textoAnteriorSalto(s, primero))).toEqual([
      { valor: '6,41', nota: null },
      { valor: '6,28', nota: null },
      { valor: 'nulo', nota: null },
    ]);
    expect(textoAnteriorSalto(antes[0], { apoyos: 8, clavos: false })).toEqual({ valor: '6,41', nota: '12 ap. · clavos' });
    expect(textoAnteriorSalto(undefined, primero)).toEqual({ valor: '–', nota: null });
  });

  it('el resumen por apoyos y calzado', () => {
    const lineas = [doce!, ocho!].flatMap((e) => resumenSaltos(e).map((r) => textoResumenSaltos(r, 'salto_carrera')));
    expect(lineas.map((l) => [l.como, plano(l.detalle)])).toEqual([
      ['12 apoyos · clavos', 'mejor 6,52 m · media 6,38 m · 1 nulo'],
      ['8 apoyos · zapatillas', 'mejor 6,18 m · media 6,06 m'],
    ]);
  });

  it('el último objetivo', () => {
    expect(plano(textoUltimoObjetivo({ objetivo_cm: 640, fecha: '2026-12-02' }, '2026-12-13'))).toBe('Último: 6,40 m · 2 dic');
  });
});
