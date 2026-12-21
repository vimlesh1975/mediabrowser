import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 27000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:27001',
        changeOrigin: true,
      },
    },
  },
});
