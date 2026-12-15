// BichoVerso server entry point: `node server/index.js` (or `npm start` inside server/).
// Env: PORT (8080), HOST (0.0.0.0), DATA_DIR (server/data), VAPID_SEED or VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY,
//      VAPID_SUBJECT, PUBLIC_URL (public https address; Render sets RENDER_EXTERNAL_URL itself),
//      KEEP_AWAKE (1 = ping own public URL every 10 min so free hosts don't put the server to sleep; default on
//      when RENDER_EXTERNAL_URL exists), RATE_LIMIT_PER_MIN (300), SIM_MODULE (tests).
import { createApp } from './app.js';

async function main() {
  const port = Number(process.env.PORT) || 8080;
  const host = process.env.HOST || '0.0.0.0';
  const app = await createApp();
  await app.listen(port, host);
  console.log(`[bichoverso] servidor no ar em http://localhost:${port} (escutando em ${host}:${port})`);
  console.log(`[bichoverso] arquivos do app: ${app.publicDir}`);
  console.log(`[bichoverso] dados: ${app.dataDir}`);
  console.log(`[bichoverso] chaves de notificação: ${app.vapid.source === 'seed' ? 'derivadas de VAPID_SEED' : app.vapid.source}`);
  startKeepAwake();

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

/**
 * Free plans (e.g. Render) put a web service to sleep after ~15 min without visits, which would stop the
 * notification scheduler. Pinging our own public address every 10 minutes keeps it awake.
 */
function startKeepAwake() {
  const base = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  const flag = String(process.env.KEEP_AWAKE ?? (process.env.RENDER_EXTERNAL_URL ? '1' : '0')).trim();
  if (!base || flag === '0' || flag.toLowerCase() === 'false') return;
  const url = `${base}/api/health?ping=keepawake`;
  const ping = async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 20000);
      const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'bichoverso-keepawake' } });
      clearTimeout(t);
      if (!r.ok) console.warn(`[keep-awake] ${url} respondeu ${r.status}`);
    } catch (err) {
      console.warn(`[keep-awake] falhou: ${err.message}`);
    }
  };
  setInterval(ping, 10 * 60e3).unref();
  setTimeout(ping, 60e3).unref();
  console.log(`[keep-awake] mantendo o servidor acordado: ${url} a cada 10 min`);
}

main().catch((err) => {
  console.error('[bichoverso] falha ao iniciar:', err);
  process.exit(1);
});
