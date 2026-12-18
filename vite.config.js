import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/NeuralRoots_FrontEnd/',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
});
