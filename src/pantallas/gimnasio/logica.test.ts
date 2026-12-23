// Los textos de Gimnasio con el «Pierna + saltos» del 1 dic de ejemplo_v1.json.
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { ejerciciosGym } from '../../dominio/gimnasio';
import type { SerieGym } from '../../dominio/tipos';
import { alConfirmar, estimadosDe, NADA_ESCRITO, textoAnadir, textoAnterior, textoHecha, textoOrigen, textoPie, textoPlan, textoRM, textoVistaPrevia, visible } from './logica';

// Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
const plano = (t: string) => t.replace(/\s/g, ' ');
const del1dic = () => datosDelEjemplo().sesiones.find((s) => s.fecha === '2026-12-01')!;
const [sentadilla, rumano] = ejerciciosGym(del1dic());
const [s1, , s3] = sentadilla!.series as [SerieGym, SerieGym, SerieGym];

describe('lo que dice cada serie', () => {
  it('pendiente: el plan', () => {
    expect(plano(textoPlan(s1, 95, false))).toBe('plan 5 × 95 kg · 80 %');
    expect(plano(textoPlan(rumano!.series[0]!, 80, false))).toBe('plan 8 × 80 kg');
    expect(plano(textoPlan(s1, null, false))).toBe('plan 5 reps · 80 % · sin RM');
    expect(plano(textoPlan(s1, null, true))).toBe('plan 5 reps');
  });

  it('hecha: la diferencia con el plan', () => {
    expect(textoHecha(s1, 95, false)).toBe('según plan');
    expect(plano(textoHecha(s3, 95, false))).toBe('-2,5 kg');
    expect(plano(textoHecha({ ...s3, reps: 4, rpe: 9 }, 95, false))).toBe('-1 rep · -2,5 kg · RPE 9');
    expect(plano(textoHecha(s1, null, false))).toBe('plan 5 reps · 80 % · sin RM');
    expect(textoHecha({ ...s1, kg: null, reps: 6 }, null, true)).toBe('+1 rep');
  });

  it('semana anterior: la serie hecha; si no hay, nada', () => {
    expect(textoAnterior(s3)).toBe('5 × 92,5');
    expect(plano(textoAnterior(s3, true))).toBe('5 × 92,5 kg');
    expect(textoAnterior({ ...s3, kg: null })).toBe('5 reps');
    expect([textoAnterior(undefined), textoAnterior({ ...s3, estado: 'no_realizada', reps: null, kg: null })]).toEqual(['–', '–']);
  });

  it('un test con RIR: sus dos RM estimados. Sin RIR, ninguno', () => {
    const de = (reps: number, kg: number, rir: number | null) => Object.values(estimadosDe({ ...s1, reps, kg, rir }) ?? {}).map(plano);
    expect(de(3, 110, 1)).toEqual(['121 kg', '124,75 kg']);
    expect(de(3, 110, 0)).toEqual(['121 kg', '121 kg']);
    expect(de(1, 100, 2)).toEqual(['100 kg', '110 kg']);
    expect([de(3, 110, null), de(5, 0, 1)]).toEqual([[], []]);
    expect(estimadosDe({ ...s1, estado: 'pendiente', reps: null, kg: null })).toBeNull();
  });
});

describe('la tarjeta y la hoja «+ Series»', () => {
  const nombre = (id: string) => datosDelEjemplo().ejercicios.find((e) => e.id === id)!.nombre;

  it('el RM: el suyo, el de otro o ninguno', () => {
    expect(plano(textoRM(sentadilla!, 120, nombre))).toBe('RM 120 kg');
    expect(plano(textoRM({ ...rumano!, rm_de_id: 'pre:sentadilla' }, 120, nombre))).toBe('RM de Sentadilla a 90° · 120 kg');
    expect(textoRM(rumano!, null, nombre)).toBe('sin RM');
    expect(textoRM({ ...rumano!, rm_de_id: 'pre:press-banca' }, null, nombre)).toBe('sin RM de Press banca');
  });

  it('el pie: volumen y % medio', () => {
    expect(plano(textoPie(sentadilla!, 120))).toBe('Vol. 2325 kg · 78 % medio del RM');
    expect(plano(textoPie(rumano!, null))).toBe('Vol. 1920 kg');
    expect(textoPie({ ...rumano!, series: [] }, null)).toBe('');
  });

  it('vista previa y botón', () => {
    const pct = { reps_plan: 5, modo_plan: 'pct', valor_plan: 80 } as const;
    const kg = { reps_plan: 8, modo_plan: 'kg', valor_plan: 20 } as const;
    expect(plano(textoVistaPrevia(3, pct, 120, 95, false))).toBe('3 × 5 reps al 80 % de 120 kg → 95 kg');
    expect(plano(textoVistaPrevia(3, kg, null, 20, false))).toBe('3 × 8 reps con 20 kg');
    expect(plano(textoVistaPrevia(3, kg, null, 0, true))).toBe('3 × 8 reps');
    expect([textoAnadir(3, pct, false), textoAnadir(1, kg, false), textoAnadir(3, pct, true)].map(plano)).toEqual(['Añadir 3 × 5 · 80 %', 'Añadir 1 × 8 · 20 kg', 'Añadir 3 × 5 reps']);
  });

  it('de dónde sale el peso', () => {
    const pct = { reps_plan: 5, modo_plan: 'pct', valor_plan: 80 } as const;
    expect(plano(textoOrigen(pct, 120, 95, null))).toBe('80 % de tu RM (120 kg) = 95 kg, redondeado a 2,5 kg.');
    expect(plano(textoOrigen(pct, 120, 95, 'Sentadilla a 90°'))).toBe('80 % del RM de Sentadilla a 90° (120 kg) = 95 kg, redondeado a 2,5 kg.');
  });
});

describe('lo que guarda ✓', () => {
  it('lo del plan si no se ha escrito nada; si no, lo escrito', () => {
    expect(alConfirmar(s1, NADA_ESCRITO, 95, false)).toEqual({ reps: 5, kg: 95 });
    expect(alConfirmar(s1, { ...NADA_ESCRITO, reps: '4', kg: '97,3' }, 95, false)).toEqual({ reps: 4, kg: 97.25 });
    expect(alConfirmar(s1, NADA_ESCRITO, null, true)).toEqual({ reps: 5, kg: null }); // transición
  });

  it('un % sin RM no confirma: faltan los kg; con 0 reps, faltan las reps', () => {
    expect(visible(s1, NADA_ESCRITO, null, 'kg')).toBeNull(); // «—»
    expect(alConfirmar(s1, NADA_ESCRITO, null, false)).toEqual({ falta: 'kg' });
    expect(alConfirmar(s1, { ...NADA_ESCRITO, kg: '80' }, null, false)).toEqual({ reps: 5, kg: 80 });
    expect(alConfirmar(s1, { ...NADA_ESCRITO, reps: '0' }, 95, false)).toEqual({ falta: 'reps' });
  });
});
