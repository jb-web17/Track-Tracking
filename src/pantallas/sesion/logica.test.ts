import { cargarEjemplo } from '../../dominio/ayuda-pruebas';
import { completarPredefinidos } from '../../dominio/catalogo';
import { seriesDeSesion } from '../../dominio/series';
import { anadirEjercicios, titulosUsados } from '../../dominio/sesion';
import { describirPR, escribirTitulo, estadoDeSeccion, resumenEjercicios, textoInicialTitulo, usarTitulo } from './logica';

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
    expect(estadoDeSeccion(gym)).toBe('hecha');
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios[0]!.series[4]!.estado = 'pendiente';
    expect(estadoDeSeccion(gym)).toBe('en_curso');
    for (const ej of gym.ejercicios) for (const serie of ej.series) serie.estado = 'pendiente';
    expect(estadoDeSeccion(gym)).toBe('pendiente');
    for (const ej of gym.ejercicios) ej.series = [];
    expect(estadoDeSeccion(gym)).toBe('pendiente');
  });

  it('con todo hecho y un ejercicio recién añadido, aún sin series, la sección sigue en curso', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const banca = completarPredefinidos([], 0).find((e) => e.id === 'pre:press-banca')!;
    expect(s.secciones.map(estadoDeSeccion)).toEqual(['hecha', 'hecha', 'hecha']);
    expect(anadirEjercicios(s, [banca], [banca]).secciones.map(estadoDeSeccion)).toEqual(['en_curso', 'hecha', 'hecha']);
  });
});

describe('pantalla Sesión: cómo se describe cada PR del ejemplo', () => {
  const catalogo = completarPredefinidos([], 0);
  const prs = cargarEjemplo().sesiones.flatMap((s) => seriesDeSesion(s).filter((c) => c.serie.pr));
  const descritos = prs.map((c) => {
    const d = describirPR(c, catalogo);
    expect(d.insignia).toBe('PR');
    return `${d.ejercicio}: ${plano(d.detalle)}`;
  });

  it('carrera, saltos horizontales, verticales y lanzamientos', () => {
    expect(descritos).toEqual([
      'Series y rodajes: 7,42 s · 60 m · con clavos',
      'Lanzamiento de peso: 14,81 m · 6 kg · completo',
      'Salto de longitud: 6,52 m · 12 apoyos · con clavos',
      'Salto de altura: 1,85 m · 9 apoyos · con clavos',
    ]);
  });

  it('multisaltos dice saltos, y pies juntos no dice apoyos', () => {
    const salto = prs.find((c) => c.seccion === 'horiz')!;
    const con = (ejercicio_id: string, apoyos: number) =>
      plano(describirPR({ ...salto, ejercicio: { ...salto.ejercicio, ejercicio_id }, serie: { ...salto.serie, apoyos } } as typeof salto, catalogo).detalle);
    expect([con('pre:multisaltos', 5), con('pre:pies-juntos', 0)]).toEqual(['6,52 m · 5 saltos · con clavos', '6,52 m · con clavos']);
  });

  it('gimnasio: el RM con el que es PR y cuál de los dos es', () => {
    const s = cargarEjemplo().sesiones[5]!;
    const sentadilla = seriesDeSesion(s).find((c) => c.seccion === 'gym')!;
    const con = (...gym: Parameters<typeof describirPR>[2][]) => gym.map((g) => describirPR(sentadilla, catalogo, g)).map((d) => plano(`${d.insignia} · ${d.detalle}`));
    expect(con({ tipo: 'real', valor: 125 }, { tipo: 'estimado', valor: 124.75 }, null)).toEqual(['PR real · 125 kg', 'PR estimado · 124,75 kg', 'PR · 95 kg × 5']);
  });
});

describe('hoja del título: lo escrito se queda; un título casi igual solo avisa', () => {
  // Títulos de los entrenos guardados de ejemplo_v1.json.
  const titulos = titulosUsados(cargarEjemplo().sesiones);

  it('al escribir uno casi igual a «Pierna + saltos», el título queda tal cual y solo hay aviso', () => {
    expect(titulos.map((t) => t.titulo)).toContain('Pierna + saltos');
    expect(escribirTitulo(titulos, 'pierna +  saltos ')).toEqual({ titulo: 'pierna +  saltos ', aviso: 'Pierna + saltos' });
  });

  it('solo «Usar» lo cambia por el ya usado', () => {
    expect(usarTitulo(titulos, 'pierna +  saltos ')).toBe('Pierna + saltos');
  });

  it('uno nuevo: ni aviso ni cambio, y «Usar» solo quita los espacios de los lados', () => {
    expect(escribirTitulo(titulos, ' Vallas ')).toEqual({ titulo: ' Vallas ', aviso: null });
    expect(usarTitulo(titulos, ' Vallas ')).toBe('Vallas');
  });

  it('al volver a abrir la hoja, el campo enseña lo escrito; si se eligió uno de la lista, sale vacío', () => {
    expect(textoInicialTitulo(titulos, 'pierna +  saltos ')).toBe('pierna +  saltos ');
    expect(textoInicialTitulo(titulos, 'Pierna + saltos')).toBe('');
    expect(textoInicialTitulo(titulos, '')).toBe('');
  });
});
