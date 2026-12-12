// Formatos de pantalla (sección 2). Se guarda en enteros y unidades base;
// la coma decimal solo existe aquí. Se trabaja con enteros para no arrastrar
// errores de coma flotante (7.42 * 100 = 741.9999…).

const dos = (n: number) => String(n).padStart(2, '0');

/** Número con coma decimal y como mucho `decimales`, sin ceros sobrantes: 97.5 → «97,5». */
function decimalSinCeros(n: number, decimales: number): string {
  return n
    .toFixed(decimales)
    .replace(/\.?0+$/, '')
    .replace('.', ',');
}

/** Centésimas → «7,42 s» o, desde 60 s, «1:48,23». */
export function formatearTiempo(cs: number): string {
  const signo = cs < 0 ? '−' : '';
  const v = Math.abs(cs);
  if (v < 6000) return `${signo}${Math.floor(v / 100)},${dos(v % 100)} s`;
  const min = Math.floor(v / 6000);
  const resto = v % 6000;
  return `${signo}${min}:${dos(Math.floor(resto / 100))},${dos(resto % 100)}`;
}

/** Centímetros → «6,52 m». También sirve para alturas de listón y separación de vallas. */
export function formatearMarca(cm: number): string {
  return `${Math.floor(cm / 100)},${dos(cm % 100)} m`;
}

/** Gramos → «7,26 kg», «4 kg» o, por debajo de 1 kg, «800 g». */
export function formatearPesoArtefacto(g: number): string {
  if (g < 1000) return `${g} g`;
  const kg = Math.floor(g / 1000);
  const resto = g % 1000;
  if (resto === 0) return `${kg} kg`;
  return `${kg},${String(resto).padStart(3, '0').replace(/0+$/, '')} kg`;
}

/** Kilos de gimnasio (múltiplos de 0,25) → «97,5 kg». */
export function formatearKg(kg: number): string {
  return `${decimalSinCeros(kg, 2)} kg`;
}

/** Segundos → «2:30». */
export function formatearDuracion(s: number): string {
  return `${Math.floor(s / 60)}:${dos(s % 60)}`;
}

/** Milímetros de valla → «91,4 cm», «84 cm». */
export function formatearAlturaValla(mm: number): string {
  return mm % 10 === 0 ? `${mm / 10} cm` : `${Math.floor(mm / 10)},${mm % 10} cm`;
}

/** Décimas de m/s → «+1,8 m/s», «−0,5 m/s». */
export function formatearViento(dms: number): string {
  const signo = dms > 0 ? '+' : dms < 0 ? '−' : '';
  const v = Math.abs(dms);
  return `${signo}${Math.floor(v / 10)},${v % 10} m/s`;
}

/** Número decimal con coma: 110.8333 con 1 decimal → «110,8». */
export function formatearDecimal(n: number, decimales: number): string {
  return n.toFixed(decimales).replace('.', ',');
}

// ---------- Lectura de lo que escribe el usuario ----------

/**
 * Lee un número escrito con coma o punto y como mucho `decimales` cifras decimales,
 * y lo devuelve multiplicado por 10^decimales, ya entero. «7,4» con 2 → 740.
 * Devuelve `null` si el texto no es válido.
 */
function leerEnteroEscalado(texto: string, decimales: number): number | null {
  const t = texto.trim().replace(',', '.');
  const m = /^(\d+)(?:\.(\d*))?$/.exec(t);
  if (!m) return null;
  const entero = m[1] ?? '';
  const frac = m[2] ?? '';
  if (frac.length > decimales) return null;
  return Number(entero) * 10 ** decimales + Number(frac.padEnd(decimales, '0') || '0');
}

/** «7,42» → 742 · «58» → 5800 · «1:48,23» → 10823. `null` si no es válido. */
export function leerTiempo(texto: string): number | null {
  const partes = texto.trim().split(':');
  if (partes.length > 2) return null;
  if (partes.length === 1) return leerEnteroEscalado(partes[0] ?? '', 2);
  const min = /^\d+$/.test(partes[0] ?? '') ? Number(partes[0]) : NaN;
  const seg = leerEnteroEscalado(partes[1] ?? '', 2);
  if (Number.isNaN(min) || seg === null || seg >= 6000) return null;
  return min * 6000 + seg;
}

/** «6,52» → 652 · «6,5» → 650 (en metros, con hasta 2 decimales). `null` si no es válido. */
export function leerMarca(texto: string): number | null {
  return leerEnteroEscalado(texto, 2);
}
