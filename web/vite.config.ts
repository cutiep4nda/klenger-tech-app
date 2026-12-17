import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mode pengembangan: Vite melayani tampilan di port 5173 dan meneruskan /api ke server Express.
// host 0.0.0.0 agar bisa dibuka dari HP di Wi-Fi yang sama.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: { '/api': `http://127.0.0.1:${process.env.PORT ?? 3000}` },
  },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
