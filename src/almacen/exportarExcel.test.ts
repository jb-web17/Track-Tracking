// Comprueba el .xlsx de verdad: se genera con ejemplo_v1.json, se abre (es un
// zip de archivos XML) y se mira que cumple las reglas de 11.3.
import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { hojasExcel } from '../dominio/excel';
import { abrirAlmacenDePrueba } from './ayuda-pruebas';
import { escribirXlsx, exportarExcel, FONDO_SOMBREADO, TIPO_XLSX } from './exportarExcel';
import { leerZip } from './leer-zip';

let archivos: Record<string, string>;
beforeAll(async () => {
  archivos = await leerZip(await escribirXlsx(hojasExcel(datosDelEjemplo())));
});

/** Las hojas en el orden de 11.3: 1 Sesiones, 2 Gimnasio, 3 Carrera, 4 Saltos horizontales, 5 Saltos verticales, 6 Lanzamientos, 7 Marcas. */
const hoja = (n: number, en = archivos) => en[`xl/worksheets/sheet${n}.xml`]!;

/** Formatos que Excel trae de serie: no se escriben en styles.xml, solo su número. */
const FORMATOS_INTEGRADOS: Record<string, string> = { '1': '0', '2': '0.00', '3': '#,##0', '4': '#,##0.00', '9': '0%', '10': '0.00%' };

/** El estilo (`<xf>` de styles.xml) de una celda, o `null` si no lleva. */
function estiloDe(xml: string, ref: string): string | null {
  const c = new RegExp(`<c r="${ref}"([^>]*)>`).exec(xml);
  if (!c) throw new Error(`No hay celda ${ref}`);
  const s = /\bs="(\d+)"/.exec(c[1]!)?.[1];
  if (s === undefined) return null;
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(archivos['xl/styles.xml']!)![1]!.match(/<xf\b[^>]*>/g)!;
  return xfs[Number(s)]!;
}

/** El formato de celda (código de Excel) de una celda, siguiendo su estilo en styles.xml. */
function formatoDe(xml: string, ref: string): string | null {
  const id = /numFmtId="(\d+)"/.exec(estiloDe(xml, ref) ?? '')?.[1];
  if (id === undefined || id === '0') return null;
  const estilos = archivos['xl/styles.xml']!;
  return new RegExp(`<numFmt numFmtId="${id}" formatCode="([^"]+)"`).exec(estilos)?.[1] ?? FORMATOS_INTEGRADOS[id] ?? `integrado ${id}`;
}

/** El color de fondo de una celda («#F0F0EC»), o `null` si no tiene (una celda vacía sin fondo ni se escribe). */
function fondoDe(xml: string, ref: string): string | null {
  if (!xml.includes(`<c r="${ref}"`)) return null;
  const id = Number(/fillId="(\d+)"/.exec(estiloDe(xml, ref) ?? '')?.[1] ?? 0);
  if (id === 0) return null;
  const relleno = /<fills[^>]*>([\s\S]*?)<\/fills>/.exec(archivos['xl/styles.xml']!)![1]!.match(/<fill>[\s\S]*?<\/fill>/g)![id]!;
  const rgb = /<fgColor rgb="FF([0-9A-F]{6})"/.exec(relleno)?.[1];
  return rgb ? `#${rgb}` : null;
}

/** Atributos y valor de la celda cuyo valor es `valor`. */
function celdaConValor(xml: string, valor: string): { ref: string; atributos: string } {
  const m = new RegExp(`<c r="([A-Z]+\\d+)"([^>]*)><v>${valor.replace('.', '\\.')}</v></c>`).exec(xml);
  if (!m) throw new Error(`No hay celda con valor ${valor}`);
  return { ref: m[1]!, atributos: m[2]! };
}

describe('el archivo .xlsx', () => {
  it('tiene las siete hojas con su nombre, en orden', () => {
    const nombres = [...archivos['xl/workbook.xml']!.matchAll(/<sheet\b[^>]*\bname="([^"]+)"/g)].map((m) => m[1]);
    expect(nombres).toEqual(['Sesiones', 'Gimnasio', 'Carrera', 'Saltos horizontales', 'Saltos verticales', 'Lanzamientos', 'Marcas']);
  });

  it('primera fila fija y filtros activados en las siete hojas', () => {
    // Columnas × (filas + cabecera): Sesiones 9 × 6, Gimnasio 12 × 20, Carrera 18 × 22,
    // Saltos horizontales 12 × 20, Saltos verticales 14 × 25, Lanzamientos 12 × 20, Marcas 21 × 3.
    const rangos = ['A1:I7', 'A1:L21', 'A1:S23', 'A1:L21', 'A1:N26', 'A1:L21', 'A1:U4'];
    rangos.forEach((rango, i) => {
      const panel = /<pane\b[^>]*>/.exec(hoja(i + 1))?.[0] ?? '';
      expect(panel, `hoja ${i + 1}`).toMatch(/ySplit="1"/);
      expect(panel, `hoja ${i + 1}`).toMatch(/state="frozen"/);
      expect(hoja(i + 1)).toContain(`<autoFilter ref="${rango}"/>`);
    });
  });

  it('los números son números con su formato de celda, no texto', () => {
    const tiempo = celdaConValor(hoja(3), '7.42');
    expect(tiempo.atributos).not.toMatch(/\bt="(s|str|inlineStr)"/);
    expect(formatoDe(hoja(3), tiempo.ref)).toBe('0.00');
    expect(formatoDe(hoja(2), celdaConValor(hoja(2), '92.5').ref)).toBe('0.0#');
  });

  it('las fechas son fechas: número de serie con formato dd/mm/yyyy', () => {
    const fecha = celdaConValor(hoja(1), '46349'); // 23-11-2026, primera sesión
    expect(fecha.ref).toBe('A2');
    expect(formatoDe(hoja(1), 'A2')).toBe('dd/mm/yyyy');
    expect(formatoDe(hoja(3), 'A2')).toBe('dd/mm/yyyy'); // también en cada fila de series
  });

  it('la cabecera va en negrita y los booleanos son «Sí» / «No»', () => {
    expect(archivos['xl/styles.xml']).toMatch(/<b\/>/);
    const textos = Object.values(archivos).join('');
    expect(textos).toContain('>Sí<');
    expect(textos).toContain('>No<');
  });

  it('sombreado alterno por sesión en las hojas de series, también en las celdas vacías', () => {
    // Gimnasio: filas 2-9 del 24-11, 10-13 del 26-11 y 14-21 del 01-12; la K es Nota, vacía.
    expect(FONDO_SOMBREADO).toBe('#F0F0EC');
    for (const ref of ['A1', 'K1', 'A2', 'K2', 'A9', 'A14', 'K21']) expect(fondoDe(hoja(2), ref), ref).toBeNull();
    for (const ref of ['A10', 'B10', 'D10', 'I10', 'K10', 'A13', 'K13']) expect(fondoDe(hoja(2), ref), ref).toBe(FONDO_SOMBREADO);
    expect(hoja(2)).toMatch(/<c r="K10" s="\d+"\/>/); // la Nota vacía sigue vacía, pero con fondo
    // Sesiones y Marcas no se sombrean.
    for (const ref of ['A3', 'E3', 'A4']) expect(fondoDe(hoja(1), ref), ref).toBeNull();
    for (const ref of ['A3', 'B3']) expect(fondoDe(hoja(7), ref), ref).toBeNull();
  });

  it('una sección sin series sale con su cabecera y sus filtros, sin filas', async () => {
    const datos = datosDelEjemplo();
    for (const s of datos.sesiones) s.secciones = s.secciones.filter((x) => x.tipo !== 'lanz');
    const sinLanz = await leerZip(await escribirXlsx(hojasExcel(datos)));
    expect(hoja(6, sinLanz)).toContain('<autoFilter ref="A1:L1"/>');
    expect(hoja(6, sinLanz).match(/<row\b/g)).toHaveLength(1);
  });

  it('sin «null», «undefined» ni «NaN» escritos en ninguna celda', () => {
    for (const xml of Object.values(archivos)) expect(xml).not.toMatch(/>(null|undefined|NaN)</);
  });
});

describe('exportar a Excel desde el dispositivo', () => {
  it('da el archivo con su nombre y su tipo, listo para descargar', async () => {
    const almacen = await abrirAlmacenDePrueba();
    await almacen.reemplazarDatos(datosDelEjemplo(), 1796300000000);
    const { nombre, archivo } = await exportarExcel(almacen, '2026-12-12');
    expect(nombre).toBe('entreno-2026-12-12.xlsx');
    expect(archivo.type).toBe(TIPO_XLSX);
    expect(Object.keys(await leerZip(await archivo.arrayBuffer()))).toContain('xl/workbook.xml');
  });
});
