import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { handleResponses } from './api/responses.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'GOOGLE_');
  return { plugins: [react(), { name: 'local-response-api', configureServer(server) {
    server.middlewares.use('/api/responses', (req, res) => { handleResponses(req, res, env).catch(() => { res.statusCode = 500; res.end('{"ok":false}'); }); });
  } }] };
});
