import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  worker: {
    format: 'es', // the engine worker is loaded with { type: 'module' }
  },
  publicDir: 'public',
  resolve: {
    extensions: ['.ts', '.js'],
  },
});
