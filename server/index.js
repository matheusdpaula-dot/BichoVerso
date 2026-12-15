// BichoVerso server entry point: `node server/index.js` (or `npm start` inside server/).
// Env: PORT (8080), HOST (0.0.0.0), DATA_DIR (server/data), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
//      SIM_MODULE (override path of public/js/core/sim.js; for tests).
import { createApp } from './app.js';

async function main() {
  const port = Number(process.env.PORT) || 8080;
  const host = process.env.HOST || '0.0.0.0';
  const app = await createApp();
  await app.listen(port, host);
  console.log(`[bichoverso] servidor no ar em http://localhost:${port} (escutando em ${host}:${port})`);
  console.log(`[bichoverso] arquivos do app: ${app.publicDir}`);
  console.log(`[bichoverso] dados: ${app.dataDir}`);

  let closing = false;
  async function shutdown(signal) {
    if (closing) return;
    closing = true;
    console.log(`[bichoverso] ${signal} recebido, encerrando…`);
    const force = setTimeout(() => process.exit(0), 8000);
    force.unref();
    try {
      await app.close();
    } catch (err) {
      console.error('[bichoverso] erro ao encerrar:', err);
    }
    process.exit(0);
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => console.error('[bichoverso] promessa rejeitada sem tratamento:', err));
}

main().catch((err) => {
  console.error('[bichoverso] falha ao iniciar:', err);
  process.exit(1);
});
