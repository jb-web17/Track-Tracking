// Genera los iconos de la app (PNG) sin dependencias: fondo verde y una pista
// de atletismo (dos calles) en blanco. Se ejecuta a mano cuando cambie el
// dibujo: `node scripts/iconos.mjs`. Los PNG se guardan en `public/`.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const VERDE = [0x16, 0x79, 0x6b];
const BLANCO = [0xff, 0xff, 0xff];

/** Distancia con signo a un estadio (rectángulo con extremos redondos) centrado en el origen. */
function estadio(x, y, semiRecta, radio) {
  const dx = Math.max(Math.abs(x) - semiRecta, 0);
  return Math.hypot(dx, y) - radio;
}

/**
 * Color de un punto (coordenadas de 0 a 1). `escala` encoge el dibujo para la
 * versión «maskable», cuyo contenido debe caber en el círculo central.
 */
function colorEn(x, y, { redondeo, escala }) {
  // Fuera de la esquina redondeada: transparente.
  if (redondeo > 0) {
    const cx = Math.min(Math.max(x, redondeo), 1 - redondeo);
    const cy = Math.min(Math.max(y, redondeo), 1 - redondeo);
    if (Math.hypot(x - cx, y - cy) > redondeo) return null;
  }
  const px = (x - 0.5) / escala;
  const py = (y - 0.5) / escala;
  const grosor = 0.04;
  const enCalle = (radio) => Math.abs(estadio(px, py, 0.13, radio)) <= grosor / 2;
  return enCalle(0.16) || enCalle(0.24) ? BLANCO : VERDE;
}

function png(lado, opciones) {
  const sub = 4; // submuestreo para suavizar los bordes
  const filas = [];
  for (let j = 0; j < lado; j++) {
    const fila = Buffer.alloc(1 + lado * 4); // byte de filtro 0 + RGBA
    for (let i = 0; i < lado; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sj = 0; sj < sub; sj++) {
        for (let si = 0; si < sub; si++) {
          const c = colorEn((i + (si + 0.5) / sub) / lado, (j + (sj + 0.5) / sub) / lado, opciones);
          if (!c) continue;
          r += c[0]; g += c[1]; b += c[2]; a += 1;
        }
      }
      const o = 1 + i * 4;
      if (a > 0) {
        fila[o] = Math.round(r / a);
        fila[o + 1] = Math.round(g / a);
        fila[o + 2] = Math.round(b / a);
      }
      fila[o + 3] = Math.round((a / (sub * sub)) * 255);
    }
    filas.push(fila);
  }
  const trozo = (tipo, datos) => {
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, crc]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(lado, 0);
  cabecera.writeUInt32BE(lado, 4);
  cabecera[8] = 8; // bits por canal
  cabecera[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', cabecera),
    trozo('IDAT', deflateSync(Buffer.concat(filas))),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
const normal = { redondeo: 0.22, escala: 1 };
const maskable = { redondeo: 0, escala: 0.8 };
writeFileSync('public/icono-192.png', png(192, normal));
writeFileSync('public/icono-512.png', png(512, normal));
writeFileSync('public/icono-maskable-512.png', png(512, maskable));
writeFileSync('public/apple-touch-icon.png', png(180, { redondeo: 0, escala: 1 }));
writeFileSync('public/favicon-64.png', png(64, normal));
console.log('Iconos generados en public/');
