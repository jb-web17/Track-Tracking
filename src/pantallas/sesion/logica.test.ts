import { cargarEjemplo } from '../../dominio/ayuda-pruebas';
import { seriesDeSesion } from '../../dominio/series';
import { progresoSeccion } from '../../dominio/sesion';
import { describirPR, estadoDeProgreso, resumenEjercicios } from './logica';

// Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
const plano = (t: string) => t.replace(/\s/g, ' ');

describe('pantalla Sesión: tarjetas de sección', () => {
  it('nombres de los ejercicios de cada sección del entreno del 1-dic', () => {
    const s = cargarEjemplo().sesiones[5]!;
    expect(s.secciones.map(resumenEjercicios)).toEqual([
      '2 ejercicios · Sentadilla · Peso muerto rumano',
      '2 ejercicios · Salto de longitud · Salto de longitud',
      '1 ejercicio · Salto de altura',
    ]);
  });

  it('desde el cuarto ejercicio se resume con «+N»', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const gym = s.secciones[0]!;
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios.push(structuredClone(gym.ejercicios[0]!), structuredClone(gym.ejercicios[1]!));
    expect(resumenEjercicios(gym)).toBe('4 ejercicios · Sentadilla · Peso muerto rumano · Sentadilla · +1');
  });

  it('estado de la tarjeta según su progreso', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const gym = s.secciones[0]!;
    expect(estadoDeProgreso(progresoSeccion(gym))).toBe('hecha');
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios[0]!.series[4]!.estado = 'pendiente';
    expect(estadoDeProgreso(progresoSeccion(gym))).toBe('en_curso');
    for (const ej of gym.ejercicios) for (const serie of ej.series) serie.estado = 'pendiente';
    expect(estadoDeProgreso(progresoSeccion(gym))).toBe('pendiente');
    expect(estadoDeProgreso({ hechas: 0, total: 0 })).toBe('pendiente');
  });
});

describe('pantalla Sesión: cómo se describe cada PR del ejemplo', () => {
  const prs = cargarEjemplo().sesiones.flatMap((s) => seriesDeSesion(s).filter((c) => c.serie.pr));
  const descritos = prs.map((c) => {
    const d = describirPR(c);
    return `${d.ejercicio}: ${plano(d.detalle)}`;
  });

  it('carrera, saltos horizontales, verticales y lanzamientos', () => {
    expect(descritos).toEqual([
      'Series y rodajes: 7,42 s · 60 m · con clavos',
      'Lanzamiento de peso: 14,81 m · 6 kg · completo',
      'Salto de longitud: 6,52 m · 12 apoyos · con clavos',
      'Salto de altura: 1,85 m · con clavos',
    ]);
  });

  it('gimnasio (serie de test): kg × repeticiones', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const sentadilla = seriesDeSesion(s).find((c) => c.seccion === 'gym')!;
    expect(plano(describirPR(sentadilla).detalle)).toMatch(/^\d+(,\d+)? kg × \d+$/);
  });
});
