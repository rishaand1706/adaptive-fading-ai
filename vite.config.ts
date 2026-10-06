import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// Two builds. The normal one is a standard React app (the future front end of the
// React + FastAPI study app). `--mode artifact` makes one self-contained HTML file
// for sharing, with React left out of the bundle and loaded from cdnjs instead.
export default defineConfig(({ mode }) => {
  if (mode !== 'artifact') return { plugins: [react()] };
  return {
    plugins: [react(), viteSingleFile()],
    resolve: {
      alias: {
        'react/jsx-runtime': fileURLToPath(new URL('./src/artifact/jsx-runtime.ts', import.meta.url)),
      },
    },
    build: {
      outDir: 'dist-artifact',
      rollupOptions: {
        external: ['react', 'react-dom', 'react-dom/client'],
        output: {
          format: 'iife',
          globals: { react: 'React', 'react-dom': 'ReactDOM', 'react-dom/client': 'ReactDOM' },
        },
      },
    },
  };
});
