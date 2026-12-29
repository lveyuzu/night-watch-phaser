import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1600,           // Phaser alone is ~1.2 MB minified
    rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } }
  }
});
