import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@ipanstudio/remotion-engine': path.resolve(__dirname, '../../packages/remotion-engine/src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5178,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3818',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:3818',
        changeOrigin: true,
      },
    },
  },
});
