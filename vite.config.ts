import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
  base: './', // Use relative paths for GitHub Pages deployment
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});

