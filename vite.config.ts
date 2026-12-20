/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { es } from './src/textos/es.ts';

const COLOR_ACENTO = '#16796B';
const COLOR_FONDO = '#FAFAF8';

/** Pone en index.html el nombre de la app que está en es.ts: así ningún texto visible vive fuera de es.ts. */
function tituloDesdeTextos(): Plugin {
  return { name: 'titulo-desde-textos', transformIndexHtml: (html) => html.replace('%TITULO_APP%', es.app.nombre) };
}

export default defineConfig({
  plugins: [
    preact(),
    tituloDesdeTextos(),
    // Funciona sin conexión (sección 10): el service worker guarda todos los
    // archivos de la app, también el de la librería del Excel, que solo se
    // descarga al exportar. Con «prompt», una versión nueva espera a que el
    // usuario toque «Actualizar» en Inicio o cierre la app: nunca recarga la
    // página en mitad de un entreno. Lo registra la app (pantallas/version.ts).
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: es.app.nombre,
        short_name: es.app.nombreCorto,
        description: es.app.descripcion,
        lang: 'es',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: COLOR_FONDO,
        theme_color: COLOR_ACENTO,
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
      },
    }),
  ],
  test: {
    globals: true,
    include: ['src/**/*.test.ts'],
  },
});
