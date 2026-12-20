// Lo que dice la pantalla de Lanzamientos, con ejemplo_v1.json (30 nov: peso con
// 6 kg y disco con 1,75 kg).
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { ejerciciosLanz, resumenLanz } from '../../dominio/lanzamientos';
import type { EjercicioLanz, SerieLanz } from '../../dominio/tipos';
import { textoAnteriorLanz, textoComoLanz, textoLanzamiento, textoObjetivoLanz, textoResumenLanz } from './logica';

const [peso, disco] = ejerciciosLanz(datosDelEjemplo().sesiones.find((s) => s.fecha === '2026-11-30')!) as [EjercicioLanz, EjercicioLanz];
const valido = (cambio: Partial<SerieLanz> = {}): SerieLanz => ({ ...peso.series[0]!, estado: 'hecha', distancia_cm: 1481, nota: null, ...cambio });

it('el peso y el gesto', () => {
  expect([textoComoLanz({ peso_g: 7260, gesto: 'parado' }), textoComoLanz({ peso_g: 800, gesto: 'completo' })]).toEqual(['7,26 kg · parado', '800 g · completo']);
});

it('el objetivo dice con qué peso', () => {
  expect(textoObjetivoLanz({ ...peso, objetivo_cm: 1500, objetivo_peso_g: 6000 })).toBe('Objetivo 15,00 m con 6 kg');
  expect(textoObjetivoLanz(peso)).toBe('+ Objetivo');
});

it('debajo del intento, la diferencia solo si el objetivo es de su peso', () => {
  const e = { ...peso, objetivo_cm: 1474, objetivo_peso_g: 6000 };
  expect(textoLanzamiento(valido(), e)).toBe('6 kg · completo · +7 cm');
  expect(textoLanzamiento(valido({ peso_g: 5000, nota: 'Solté tarde' }), e)).toBe('5 kg · completo · Solté tarde');
  expect(textoLanzamiento(valido({ estado: 'nulo', distancia_cm: null }), e)).toBe('6 kg · completo');
});

it('la semana anterior avisa si fue con otro peso o gesto', () => {
  const hoy = { peso_g: 6000, gesto: 'completo' } as const;
  expect(textoAnteriorLanz(valido(), hoy)).toEqual({ valor: '14,81', nota: null });
  expect(textoAnteriorLanz(valido({ peso_g: 5000, gesto: 'parado' }), hoy)).toEqual({ valor: '14,81', nota: '5 kg · parado' });
  expect(textoAnteriorLanz(undefined, hoy)).toEqual({ valor: '–', nota: null });
});

it('el resumen del ejercicio', () => {
  const [r] = resumenLanz(peso).map(textoResumenLanz);
  expect(r).toMatchObject({ como: '6 kg · completo' });
  expect(r!.detalle).toMatch(/^mejor 14,81 m · media 14,\d\d m · 1 nulo$/);
  expect(resumenLanz(disco).map(textoResumenLanz)[0]).toMatchObject({ como: '1,75 kg · completo' });
});
