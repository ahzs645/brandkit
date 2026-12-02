import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { brandkitLibrary, manualPages } from './src/vite.js'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, isPreview }) => ({
  // Tailwind compiles only the Template Printer's own stylesheet (scoped to .template-printer);
  // brandkit's CSS has no Tailwind directives, so it passes through untouched.
  plugins: [react(), tailwindcss(), manualPages({ pack: 'bc', mount: 'manuals/bc' }), brandkitLibrary()],
  // GitHub Pages serves a project site from the repository's name; the workflow passes it so a
  // renamed repository cannot ship a build whose asset URLs all 404.
  // Packages consumed from source (vendor/door-sign, vendor/template-printer) share the app's React.
  // geo-toolkit (vendor/geo-toolkit, built by `npm run setup:geo`) draws the Maps tab's live map:
  // its documented entry points, from the submodule's own build.
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^@pgmaps\/geo-toolkit\/styles\.css$/, replacement: fileURLToPath(new URL('./vendor/geo-toolkit/dist/styles.css', import.meta.url)) },
      { find: /^@pgmaps\/geo-toolkit\/(map|workspace)$/, replacement: `${fileURLToPath(new URL('./vendor/geo-toolkit/dist/', import.meta.url))}$1/index.js` },
      // One MapLibre for the toolkit and the app (LiveMap registers its worker on it): the toolkit's own.
      { find: /^maplibre-gl$/, replacement: fileURLToPath(new URL('./vendor/geo-toolkit/node_modules/maplibre-gl/dist/maplibre-gl.mjs', import.meta.url)) },
      { find: /^maplibre-gl\/(.*)$/, replacement: `${fileURLToPath(new URL('./vendor/geo-toolkit/node_modules/maplibre-gl/', import.meta.url))}$1` }
    ]
  },
  base: process.env.BASE_PATH || (command === 'build' || isPreview ? '/brandkit/' : '/'),
  build: { outDir: 'dist', assetsDir: 'assets', chunkSizeWarningLimit: 1200 },
  // The layout worker (src/export/layout.worker.js) is an ES module, so the layout engine stays in the
  // worker's own chunks and nothing it loads is on the app's first load.
  worker: { format: 'es' }
}))
