import { datosDeDemo, datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { completarPredefinidos } from '../../dominio/catalogo';
import { aplicarMarca } from '../../dominio/marcas';
import type { Datos, Referencia } from '../../dominio/tipos';
import { elegirEjercicio, elegirSeccion, formularioDe, loQueFalta, marcaDeClave, marcaDelFormulario, marcaVacia, moverApoyos, rmEstimado, type FormularioMarca } from './formulario';

const HOY = '2026-12-13';
const AHORA = new Date(2026, 11, 13, 21, 0).getTime();
const ejercicio = (d: Datos, id: string) => d.ejercicios.find((e) => e.id === id)!;
const crear = (f: FormularioMarca) => marcaDelFormulario(f, HOY, 'ref_nueva', AHORA);

describe('del formulario a la marca (4.6)', () => {
  const d = datosDelEjemplo();
  const con = (id: string, seccion: FormularioMarca['seccion'], cambios: Partial<FormularioMarca>) => ({ ...elegirEjercicio(marcaVacia(seccion, HOY), ejercicio(d, id)), ...cambios });
  const casos: [string, FormularioMarca, string, number][] = [
    ['gimnasio, redondeado a 0,25', con('pre:sentadilla', 'gym', { valor: '97,3' }), 'pre:sentadilla', 97.25],
    ['carrera', { ...marcaVacia('carrera', HOY), distancia: '60', valor: '748' }, '60|1', 748],
    [
      'carrera con vallas y en zapatillas',
      { ...marcaVacia('carrera', HOY), distancia: '110', clavos: false, conVallas: true, vallas_n: '10', vallas_altura: '106,7', vallas_separacion: '9,14', valor: '1450' },
      '110|0|10|1067|914',
      1450,
    ],
    ['salto, con los apoyos del ejercicio', con('pre:salto-longitud', 'horiz', { valor: '6,6' }), 'pre:salto-longitud|12|1', 660],
    ['altura, con los apoyos del ejercicio', con('pre:salto-altura', 'vert', { valor: '1,85', clavos: false }), 'pre:salto-altura|9|0', 185],
    ['altura, con otros apoyos', moverApoyos(con('pre:salto-altura', 'vert', { valor: '1,70' }), -4, 1), 'pre:salto-altura|5|1', 170],
  ];
  it.each(casos)('%s', (_nombre, f, clave, valor) => {
    const ref = crear(f)!;
    expect(ref).toMatchObject({ clave, valor, metodo: 'manual', reps_test: null, serie_id: null, origen: 'entreno', fecha: HOY, nota: null });
    expect(aplicarMarca(d, { guardar: ref }, AHORA).ok).toBe(true);
  });

  it('desde un detalle, con lo que distingue a esa marca ya puesto', () => {
    expect(crear({ ...marcaDeClave('carrera', '110|0|10|1067|914', HOY), valor: '1450' })).toMatchObject({ clave: '110|0|10|1067|914', valor: 1450, fecha: HOY });
    expect(crear({ ...marcaDeClave('lanz', 'pre:lanz-peso|6000|p', HOY), valor: '13,4' })).toMatchObject({ clave: 'pre:lanz-peso|6000|p', valor: 1340 });
    expect(marcaDeClave('gym', 'pre:sentadilla', HOY)).toEqual({ ...marcaVacia('gym', HOY), ejercicio_id: 'pre:sentadilla' });
  });

  it('lanzamiento, con el peso y el gesto del ejercicio', () => {
    const lanz = datosDelEjemplo().ejercicios.find((e) => e.tipo === 'lanzamiento')!;
    const ref = crear({ ...elegirEjercicio(marcaVacia('lanz', HOY), lanz), valor: '13,4' })!;
    expect(ref).toMatchObject({ clave: `${lanz.id}|${lanz.peso_defecto_g}|${lanz.gesto_defecto === 'completo' ? 'c' : 'p'}`, valor: 1340 });
  });

  it('pértiga: salen los apoyos del ejercicio y se cambian', () => {
    const pertiga = completarPredefinidos([], 0).find((e) => e.id === 'pre:pertiga')!;
    const f = { ...elegirEjercicio(marcaVacia('vert', HOY), pertiga), valor: '4,10' };
    expect([crear(f)!.clave, crear(moverApoyos(f, -6, 1))!.clave]).toEqual(['pre:pertiga|14|1', 'pre:pertiga|8|1']);
  });

  it('sin fecha, con origen y con nota', () => {
    const f: FormularioMarca = { ...marcaVacia('carrera', HOY), distancia: '60', valor: '740', sinFecha: true, origen: 'competicion', nota: '  Final ' };
    expect(crear(f)).toMatchObject({ fecha: null, origen: 'competicion', nota: 'Final' });
  });

  it('lo primero que falta, y entonces no hay marca', () => {
    const gym = marcaVacia('gym', HOY);
    const carrera = marcaVacia('carrera', HOY);
    const casosFalta: [FormularioMarca, string | null][] = [
      [gym, 'ejercicio'],
      [{ ...gym, ejercicio_id: 'pre:sentadilla' }, 'valor'],
      [{ ...gym, ejercicio_id: 'pre:sentadilla', valor: '0' }, 'valor'],
      [{ ...gym, ejercicio_id: 'pre:sentadilla', valor: '0,1' }, 'valor'], // redondeado, es 0
      [{ ...gym, ejercicio_id: 'pre:sentadilla', valor: '120', fecha: '2026-12-14' }, 'fecha'],
      [{ ...gym, ejercicio_id: 'pre:sentadilla', valor: '120', fecha: '' }, 'fecha'],
      [{ ...gym, ejercicio_id: 'pre:sentadilla', valor: '120', fecha: '', sinFecha: true }, null],
      [carrera, 'distancia'],
      [{ ...carrera, distancia: '10001', valor: '742' }, 'distancia'],
      [{ ...carrera, distancia: '60', conVallas: true, vallas_n: '5', valor: '910' }, 'vallas'],
    ];
    for (const [f, falta] of casosFalta) {
      expect(loQueFalta(f, HOY)).toBe(falta);
      expect(crear(f) === null).toBe(falta !== null);
    }
  });

  it('al cambiar de sección se quedan la fecha, el origen y la nota', () => {
    const f = { ...marcaVacia('gym', '2026-12-01'), ejercicio_id: 'pre:sentadilla', valor: '120', origen: 'test' as const, nota: 'x' };
    expect(elegirSeccion(f, 'carrera')).toEqual({ ...marcaVacia('carrera', '2026-12-01'), origen: 'test', nota: 'x' });
    expect(elegirSeccion(f, 'gym')).toBe(f);
  });

  it('los apoyos no bajan del mínimo', () => {
    expect(moverApoyos({ ...marcaVacia('horiz', HOY), apoyos: 2 }, -1, 2).apoyos).toBe(2);
    expect(moverApoyos({ ...marcaVacia('horiz', HOY), apoyos: 60 }, 1, 1).apoyos).toBe(60);
  });
});

describe('corregir una marca que ya existe', () => {
  const abrir = (ref: Referencia, cambios: Partial<FormularioMarca> = {}) => marcaDelFormulario({ ...formularioDe(ref, HOY), ...cambios }, HOY, 'no se usa', AHORA, ref)!;

  it('abrirla y guardarla sin tocar nada no cambia nada', () => {
    const sueltas = [...datosDeDemo().referencias, ...datosDelEjemplo().referencias].filter((r) => r.serie_id === null);
    const vallas: Referencia = { ...sueltas[0]!, seccion: 'carrera', clave: '60|1|5|914|850', valor: 10823, fecha: null };
    for (const ref of [...sueltas, vallas]) expect(abrir(ref)).toEqual({ ...ref, actualizado_en: AHORA });
  });

  it('otra nota u otro origen no la hacen «a mano»; otro valor, otra fecha u otra clave, sí', () => {
    const rm: Referencia = { ...datosDeDemo().referencias[0]!, metodo: 'real', reps_test: 1 };
    expect(abrir(rm, { nota: 'con cinturón', origen: 'competicion' })).toMatchObject({ metodo: 'real', reps_test: 1, nota: 'con cinturón' });
    for (const cambio of [{ valor: '121' }, { fecha: '2026-11-11' }, { sinFecha: true }, { ejercicio_id: 'pre:press-banca' }]) {
      expect(abrir(rm, cambio)).toMatchObject({ id: rm.id, creado_en: rm.creado_en, metodo: 'manual', reps_test: null });
    }
  });
});

describe('«¿No sabes tu RM?»', () => {
  it('5 × 95 son 110,75 kg; con 1 repetición, los kg', () => {
    expect([rmEstimado('5', '95'), rmEstimado('1', '125'), rmEstimado('3', '97,5')]).toEqual([110.75, 125, 107.25]);
    expect([rmEstimado('', '95'), rmEstimado('0', '95'), rmEstimado('5', ''), rmEstimado('5', 'x')]).toEqual([null, null, null, null]);
  });
});
