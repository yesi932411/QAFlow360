import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      host: true,
      port: 3000,
      strictPort: true,
      // Nombres de host extra aceptados (p. ej. "web" en la red de las pruebas E2E). Por defecto Vite
      // solo acepta localhost; nunca se usa en producción (Amplify sirve el build estático).
      ...(env.VITE_ALLOWED_HOSTS ? { allowedHosts: env.VITE_ALLOWED_HOSTS.split(',').map((h) => h.trim()) } : {}),
      // En Docker sobre Windows los eventos de archivo no cruzan el bind mount: se usa sondeo.
      watch: { usePolling: env.VITE_USE_POLLING === 'true' },
      // Entrando por http://localhost:3000, /api se reenvía a la API.
      // En Docker: http://api:8000 (alias en la red qaflow360-net). Sin Docker: http://localhost:8000.
      // Entrando por el gateway (http://localhost:8080), Nginx enruta /api y este proxy no interviene.
      proxy: { '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:8000', changeOrigin: true } },
    },
    build: { outDir: 'dist', sourcemap: false },
  };
});
