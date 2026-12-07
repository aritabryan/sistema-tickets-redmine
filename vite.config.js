import { defineConfig, loadEnv } from 'vite';

// El navegador no habla directo con Redmine: le pide todo a /redmine y este
// proxy lo reenvía al servidor con la clave de la API. Así la clave se queda
// en el archivo .env y Redmine no tiene que permitir CORS.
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
    server: { host: true, proxy: { '/redmine': redmine } },
    preview: { host: true, proxy: { '/redmine': redmine } },
  };
});
