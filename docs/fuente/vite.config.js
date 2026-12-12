import { defineConfig, loadEnv } from 'vite';

// Todo pasa por /redmine para que la clave se quede en el .env y no en el navegador.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  if (!env.REDMINE_URL || !env.REDMINE_API_KEY) {
    console.warn('\n  Falta REDMINE_URL o REDMINE_API_KEY en el archivo .env (copia .env.example).\n');
  }

  const redmine = {
    target: env.REDMINE_URL,
    changeOrigin: true,
    rewrite: (ruta) => ruta.replace(/^\/redmine/, ''),
    configure: (proxy) => {
      proxy.on('proxyReq', (peticion) => {
        peticion.setHeader('X-Redmine-API-Key', env.REDMINE_API_KEY ?? '');
      });
    },
  };

  return {
    define: { __REDMINE_URL__: JSON.stringify((env.REDMINE_URL ?? '').replace(/\/$/, '')) },
    server: { host: true, proxy: { '/redmine': redmine } },
    preview: { host: true, proxy: { '/redmine': redmine } },
  };
});
