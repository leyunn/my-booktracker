import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react({ include: /\.(js|jsx)$/ })],
  // Keep the REACT_APP_ prefix so existing env files and the Docker build arg still work.
  envPrefix: 'REACT_APP_',
  // The components are .js files containing JSX, a CRA convention Vite doesn't assume.
  esbuild: { loader: 'jsx', include: /src\/.*\.jsx?$/, exclude: [] },
  optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  define: { global: 'globalThis' },
  build: { outDir: 'build' },
  server: {
    port: 3000,
    proxy: { '/api': 'http://localhost:8080', '/db': 'http://localhost:8080' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    include: ['src/**/*.test.js'],
    clearMocks: true,
  },
});
