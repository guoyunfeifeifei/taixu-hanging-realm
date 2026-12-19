import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Bilingual site: English is the default page (index.html), Chinese is zh.html.
// The production build goes to docs/ so GitHub Pages can serve it from the main branch /docs folder.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2022',
    outDir: 'docs',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2400,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        zh: resolve(process.cwd(), 'zh.html')
      }
    }
  }
});
