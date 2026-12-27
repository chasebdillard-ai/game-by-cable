import { defineConfig } from 'vite';

// Private owner test build (AGENTS.md): served at /test-b8l96d02mxap4vyn/ on the Game by Cable site.
// Never link this path publicly; rebuild + commit it with every checkpoint push. /play/ stays absent.
export const TEST_PATH = 'test-b8l96d02mxap4vyn';

export default defineConfig({
  base: `/${TEST_PATH}/`,
  build: {
    outDir: `../../site/${TEST_PATH}`,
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
