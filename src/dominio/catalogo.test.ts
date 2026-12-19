import contrato from '../../CONTRATO_DATOS.md?raw';
import { baseDeFamilia, completarPredefinidos, IDS_PREDEFINIDOS, normalizarNombre, PREDEFINIDOS, rmDe, seccionDeTipo } from './catalogo';
import { cargarEjemplo } from './ayuda-pruebas';

const GYM = PREDEFINIDOS.filter((p) => p.tipo === 'gym');

describe('catálogo predefinido (anexo A)', () => {
  it('en gimnasio, 49 familias: cada base y, justo detrás, sus variantes', () => {
    expect(GYM.filter((p) => p.base_id === null)).toHaveLength(49);
    let base: string | undefined;
    for (const p of GYM) {
      if (p.base_id === null) base = p.id;
      else expect(p.base_id, p.id).toBe(base);
    }
  });

  it('coincide, fila a fila y en el mismo orden, con las tablas del contrato', () => {
    const filas = [...contrato.matchAll(/^\| `(pre:[^`]+)` \| (.+?) \| (?:`(pre:[^`]+)`|—) \| (carga|transicion) \| (\w+) \| (.+?) \| (\d+) \|\r?$/gm)];
    const delContrato = filas.map(([, id, nombre, base_id, tipo_gym, modalidad, rm, descanso]) => ({
      id, nombre: nombre!.replace('↳ ', ''), base_id: base_id ?? null, tipo_gym, modalidad, descanso_s: Number(descanso),
      rm: rm === '—' ? null : rm === 'su base' ? base_id : id,
    }));
    expect(delContrato).toHaveLength(107);
    expect(GYM.map((p) => ({
      id: p.id, nombre: p.nombre, base_id: p.base_id, tipo_gym: p.tipo_gym, modalidad: p.modalidad, descanso_s: p.descanso_s,
      rm: p.tipo_gym === 'transicion' ? null : rmDe({ ...p, base_id: p.base_id ?? null }, []),
    }))).toEqual(delContrato);
  });

  it('tiene 121 ejercicios (107 de gimnasio) con id fijo y sin repetir ni el id ni el nombre', () => {
    expect(PREDEFINIDOS).toHaveLength(121);
    expect(GYM).toHaveLength(107);
    expect(IDS_PREDEFINIDOS.size).toBe(121);
    expect(new Set(PREDEFINIDOS.map((p) => normalizarNombre(p.nombre))).size).toBe(121);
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
    expect(completo).toHaveLength(121);
    expect(completo.find((e) => e.id === 'pre:sentadilla')!.archivado).toBe(true);
    const martillo = completo.find((e) => e.id === 'pre:martillo')!;
    expect(martillo).toMatchObject({ predefinido: true, archivado: false, base_id: null, creado_en: 1800000000000 });
  });
});

describe('familias y RM (4.2)', () => {
  it('el RM de un ejercicio: el de su base; el suyo si no tiene base o lleva rm_propio', () => {
    const base_id = 'pre:sentadilla';
    expect(rmDe({ id: 'usr:pausa', base_id, rm_propio: false }, [])).toBe('pre:sentadilla');
    expect(rmDe({ id: 'usr:pausa', base_id, rm_propio: true }, [])).toBe('usr:pausa');
    expect(rmDe({ id: 'pre:sentadilla', base_id: null, rm_propio: false }, [])).toBe('pre:sentadilla');
    expect(rmDe({ id: 'pre:drop-jump', base_id: 'pre:saltos-cajon' }, [])).toBe('pre:drop-jump'); // en transición no hay campo
  });

  it('si la base es de transición no tiene RM: cuenta el suyo', () => {
    expect(rmDe({ id: 'usr:cajon-lastre', base_id: 'pre:saltos-cajon', rm_propio: false }, [])).toBe('usr:cajon-lastre');
  });

  it('la base de una familia, aunque haya varios niveles; null si dan vueltas', () => {
    const bases: Record<string, string> = { b: 'a', c: 'b', x: 'y', y: 'x' };
    const baseDe = (id: string) => bases[id] ?? null;
    expect([baseDeFamilia('a', baseDe), baseDeFamilia('b', baseDe), baseDeFamilia('c', baseDe), baseDeFamilia('x', baseDe)]).toEqual(['a', 'a', 'a', null]);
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
