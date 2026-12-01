import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        privacy: './privacy/index.html',
        notFound: './404.html',
      },
    },
  },
});
