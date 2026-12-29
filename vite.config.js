import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build` makes a normal multi-file site.
// `npm run build:single` packs everything into one HTML file for sharing a demo.
export default defineConfig(({ mode }) => ({
  base: mode === 'single' ? './' : '/',
  publicDir: mode === 'single' ? 'demo-public' : 'public',
  plugins: [react(), tailwindcss(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/files': 'http://127.0.0.1:8000', '/django-admin': 'http://127.0.0.1:8000', '/static': 'http://127.0.0.1:8000' } },
  define: { __SINGLE__: JSON.stringify(mode === 'single') },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500 },
}))
