// Comprueba el .xlsx de verdad: se genera con ejemplo_v1.json, se abre (es un
// zip de archivos XML) y se mira que cumple las reglas de 11.3.
import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { hojasExcel } from '../dominio/excel';
import { abrirAlmacenDePrueba } from './ayuda-pruebas';
import { escribirXlsx, exportarExcel, TIPO_XLSX } from './exportarExcel';
import { leerZip } from './leer-zip';

let archivos: Record<string, string>;
beforeAll(async () => {
  archivos = await leerZip(await escribirXlsx(hojasExcel(datosDelEjemplo())));
});

const hoja = (n: 1 | 2 | 3) => archivos[`xl/worksheets/sheet${n}.xml`]!;

/** Formatos que Excel trae de serie: no se escriben en styles.xml, solo su número. */
const FORMATOS_INTEGRADOS: Record<string, string> = { '1': '0', '2': '0.00', '3': '#,##0', '4': '#,##0.00', '9': '0%', '10': '0.00%' };

/** El formato de celda (código de Excel) de una celda, siguiendo su estilo en styles.xml. */
function formatoDe(xml: string, ref: string): string | null {
  const c = new RegExp(`<c r="${ref}"([^>]*)>`).exec(xml);
  if (!c) throw new Error(`No hay celda ${ref}`);
  const s = /\bs="(\d+)"/.exec(c[1]!)?.[1];
  if (s === undefined) return null;
  const estilos = archivos['xl/styles.xml']!;
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(estilos)![1]!.match(/<xf\b[^>]*>/g)!;
  const id = /numFmtId="(\d+)"/.exec(xfs[Number(s)]!)?.[1];
  if (id === undefined || id === '0') return null;
  return new RegExp(`<numFmt numFmtId="${id}" formatCode="([^"]+)"`).exec(estilos)?.[1] ?? FORMATOS_INTEGRADOS[id] ?? `integrado ${id}`;
}

/** Atributos y valor de la celda cuyo valor es `valor`. */
function celdaConValor(xml: string, valor: string): { ref: string; atributos: string } {
  const m = new RegExp(`<c r="([A-Z]+\\d+)"([^>]*)><v>${valor.replace('.', '\\.')}</v></c>`).exec(xml);
  if (!m) throw new Error(`No hay celda con valor ${valor}`);
  return { ref: m[1]!, atributos: m[2]! };
}

describe('el archivo .xlsx', () => {
  it('tiene las tres hojas con su nombre', () => {
    const nombres = [...archivos['xl/workbook.xml']!.matchAll(/<sheet\b[^>]*\bname="([^"]+)"/g)].map((m) => m[1]);
    expect(nombres).toEqual(['Series', 'Sesiones', 'Referencias']);
  });

  it('primera fila fija y filtros activados en las tres hojas', () => {
    // Series: 35 columnas (A…AI) y 107 series + cabecera; Sesiones: 9 × 6; Referencias: 18 × 3.
    const rangos = { 1: 'A1:AI108', 2: 'A1:I7', 3: 'A1:R4' } as const;
    for (const n of [1, 2, 3] as const) {
      const panel = /<pane\b[^>]*>/.exec(hoja(n))?.[0] ?? '';
      expect(panel, `hoja ${n}`).toMatch(/ySplit="1"/);
      expect(panel, `hoja ${n}`).toMatch(/state="frozen"/);
      expect(hoja(n)).toContain(`<autoFilter ref="${rangos[n]}"/>`);
    }
  });

  it('los números son números con su formato de celda, no texto', () => {
    const tiempo = celdaConValor(hoja(1), '7.42');
    expect(tiempo.atributos).not.toMatch(/\bt="(s|str|inlineStr)"/);
    expect(formatoDe(hoja(1), tiempo.ref)).toBe('0.00');
    expect(formatoDe(hoja(1), celdaConValor(hoja(1), '92.5').ref)).toBe('0.0#');
  });

  it('las fechas son fechas: número de serie con formato dd/mm/yyyy', () => {
    const fecha = celdaConValor(hoja(2), '46349'); // 23-11-2026, primera sesión
    expect(fecha.ref).toBe('A2');
    expect(formatoDe(hoja(2), 'A2')).toBe('dd/mm/yyyy');
  });

  it('la cabecera va en negrita y los booleanos son «Sí» / «No»', () => {
    expect(archivos['xl/styles.xml']).toMatch(/<b\/>/);
    const textos = Object.values(archivos).join('');
    expect(textos).toContain('>Sí<');
    expect(textos).toContain('>No<');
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
