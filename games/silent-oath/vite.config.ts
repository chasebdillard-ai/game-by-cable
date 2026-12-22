import { defineConfig } from 'vite';

export default defineConfig({
  base: '/play/',
  build: {
    outDir: '../../site/play',
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
    assetsInlineLimit: 0,
  },
  server: { host: true },
});
