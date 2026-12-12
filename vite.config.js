import { defineConfig } from 'vite';
import { licenseReport, productionLicenses } from './scripts/production-licenses.mjs';

export default defineConfig({
  base: './',
  plugins: [productionLicenses()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 1024,
    license: { fileName: licenseReport },
    // Keep the renderer and media libraries cacheable when a level changes.
    rolldownOptions: {
      output: {
        comments: { legal: true },
        codeSplitting: {
          groups: [
            { name: 'pixi', test: /node_modules\/(?:pixi\.js|@pixi)\// },
            { name: 'media', test: /node_modules\/(?:gsap|howler)\// },
          ],
        },
      },
    },
  },
});
