import { completarPredefinidos, IDS_PREDEFINIDOS, normalizarNombre, PREDEFINIDOS, principalDe, rmDe, seccionDeTipo } from './catalogo';
import { cargarEjemplo } from './ayuda-pruebas';

describe('catálogo predefinido (anexo A)', () => {
  it('tiene los 21 ejercicios con id fijo y sin repetir', () => {
    expect(PREDEFINIDOS).toHaveLength(21);
    expect(IDS_PREDEFINIDOS.size).toBe(21);
    expect([...IDS_PREDEFINIDOS].every((id) => id.startsWith('pre:'))).toBe(true);
  });

  it('los predefinidos de la copia de ejemplo coinciden con el anexo A', () => {
    const ejemplo = cargarEjemplo();
    for (const e of ejemplo.ejercicios) {
      const anexo = PREDEFINIDOS.find((p) => p.id === e.id);
      expect(anexo, e.id).toBeDefined();
      expect(e).toMatchObject(anexo!);
    }
  });

  it('completa los que faltan sin tocar los que ya están', () => {
    const ejemplo = cargarEjemplo();
    ejemplo.ejercicios[1]!.archivado = true; // Sentadilla archivada por el usuario
    const completo = completarPredefinidos(ejemplo.ejercicios, 1800000000000);
    expect(completo).toHaveLength(21);
    expect(completo.find((e) => e.id === 'pre:sentadilla')!.archivado).toBe(true);
    const martillo = completo.find((e) => e.id === 'pre:martillo')!;
    expect(martillo).toMatchObject({ predefinido: true, archivado: false, base_id: null, creado_en: 1800000000000 });
  });
});

describe('familias y RM (4.2)', () => {
  it('el RM de un ejercicio: el de rm_de_id o, si es null, el suyo', () => {
    expect(rmDe({ id: 'usr:profunda', rm_de_id: 'pre:sentadilla' })).toBe('pre:sentadilla');
    expect(rmDe({ id: 'pre:sentadilla', rm_de_id: null })).toBe('pre:sentadilla');
    expect(rmDe({ id: 'pre:saltos-cajon' })).toBe('pre:saltos-cajon'); // en transición no hay campo
  });

  it('el principal de una familia, aunque haya varios niveles; null si dan vueltas', () => {
    const bases: Record<string, string> = { b: 'a', c: 'b', x: 'y', y: 'x' };
    const baseDe = (id: string) => bases[id] ?? null;
    expect([principalDe('a', baseDe), principalDe('b', baseDe), principalDe('c', baseDe), principalDe('x', baseDe)]).toEqual(['a', 'a', 'a', null]);
  });
});

describe('sección derivada del tipo', () => {
  it('agrupa los tipos en sus cinco secciones', () => {
    expect(seccionDeTipo('gym')).toBe('gym');
    expect(seccionDeTipo('carrera')).toBe('carrera');
    expect(seccionDeTipo('salto_carrera')).toBe('horiz');
    expect(seccionDeTipo('salto_sin_carrera')).toBe('horiz');
    expect(seccionDeTipo('multisaltos')).toBe('horiz');
    expect(seccionDeTipo('salto_altura')).toBe('vert');
    expect(seccionDeTipo('pertiga')).toBe('vert');
    expect(seccionDeTipo('lanzamiento')).toBe('lanz');
  });
});

describe('normalización de nombres', () => {
  it('ignora mayúsculas, acentos y signos', () => {
    expect(normalizarNombre('Pértiga')).toBe('pertiga');
    expect(normalizarNombre('Balón medicinal (atrás)')).toBe('balon medicinal atras');
    expect(normalizarNombre('  Pierna + saltos ')).toBe('pierna saltos');
    expect(normalizarNombre('PIERNA+SALTOS')).toBe('pierna saltos');
  });
});
