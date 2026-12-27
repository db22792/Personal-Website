import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(clientDir, '..');
const modules = path.resolve(clientDir, 'node_modules');

export default defineConfig({
  // index.html + src/ live at the project root; dependencies live in client/.
  root: projectRoot,
  // Fonts are copied verbatim to dist/assets/fonts/ so @font-face
  // url('/assets/fonts/...') never 404s after `vite build` (or on Vercel).
  publicDir: path.resolve(projectRoot, 'public'),
  resolve: {
    alias: [
      {
        find: /^three\/addons\/(.*)$/,
        replacement: path.resolve(modules, 'three/examples/jsm/$1'),
      },
      {
        find: /^three$/,
        replacement: path.resolve(modules, 'three/build/three.module.js'),
      },
      {
        find: /^fflate$/,
        replacement: path.resolve(modules, 'fflate/esm/browser.js'),
      },
    ],
  },
  build: {
    outDir: path.resolve(clientDir, 'dist'),
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Three.js vendor chunk: cached across game updates (SW + HTTP),
        // so repeat visits only re-download the small game chunk.
        manualChunks: { three: ['three'] },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
