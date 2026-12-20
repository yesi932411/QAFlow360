import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      // En Docker sobre Windows los eventos de archivo no cruzan el bind mount: se usa sondeo.
      watch: { usePolling: env.VITE_USE_POLLING === 'true' },
      // Detrás del gateway Nginx (puerto 8080) el cliente HMR debe conectarse a ese puerto.
      hmr: env.VITE_HMR_CLIENT_PORT ? { clientPort: Number(env.VITE_HMR_CLIENT_PORT) } : undefined,
      // Sin gateway (npm run dev directo), /api se reenvía al backend.
      proxy: { '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:3000', changeOrigin: true } },
    },
    build: { outDir: 'dist', sourcemap: false },
  };
});
