import { defineConfig } from 'vite';

export default defineConfig({
  base: '/play/',
  build: {
    outDir: '../../site/play',
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 2500,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('@dimforge/rapier3d-compat')) return 'rapier';
        },
      },
    },
  },
  server: { host: true },
});
