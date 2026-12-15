// Static file serving for public/ (no framework).
// - correct MIME types, ETag/304, optional gzip for text assets
// - path-traversal safe (decoded path must stay inside the root, no dot-segments / dotfiles)
// - SPA fallback to index.html for unknown extension-less GETs
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
};

const COMPRESSIBLE = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.svg', '.txt', '.xml']);
// Files the browser must always revalidate (app shell / SW update checks).
const NO_CACHE_NAMES = new Set(['sw.js', 'index.html', 'manifest.webmanifest']);
const LONG_CACHE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.woff', '.woff2', '.ttf', '.otf']);

function cacheControlFor(filePath) {
  const base = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (NO_CACHE_NAMES.has(base) || ext === '.html' || ext === '.webmanifest') return 'no-cache';
  if (LONG_CACHE_EXT.has(ext)) return 'public, max-age=86400';
  // JS/CSS/JSON change while the game is developed: cheap revalidation via ETag.
  return 'no-cache';
}

/**
 * Resolve a URL pathname to an absolute file path inside root, or null when unsafe.
 * Rejects: undecodable input, NUL bytes, backslashes, '..' segments, dotfiles (except .well-known).
 */
export function safeResolve(root, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const segments = decoded.split('/');
  for (const seg of segments) {
    if (seg === '..' || seg === '.') return null;
    if (seg.startsWith('.') && seg !== '.well-known') return null;
  }
  const rootAbs = path.resolve(root);
  const full = path.resolve(rootAbs, '.' + path.posix.normalize('/' + decoded));
  if (full !== rootAbs && !full.startsWith(rootAbs + path.sep)) return null;
  return full;
}

async function statFile(p) {
  try {
    const st = await fsp.stat(p);
    return st;
  } catch {
    return null;
  }
}

export function createStaticHandler({ root, logger = console, htmlTransform = null } = {}) {
  const rootAbs = path.resolve(root);
  const gzCache = new Map(); // key: path|mtime|size -> Buffer
  const GZ_CACHE_MAX = 200;

  async function getGzip(filePath, st) {
    const key = `${filePath}|${st.mtimeMs}|${st.size}`;
    const hit = gzCache.get(key);
    if (hit) return hit;
    const raw = await fsp.readFile(filePath);
    const gz = await new Promise((resolve, reject) =>
      zlib.gzip(raw, { level: 6 }, (err, out) => (err ? reject(err) : resolve(out))),
    );
    if (gzCache.size >= GZ_CACHE_MAX) gzCache.delete(gzCache.keys().next().value);
    gzCache.set(key, gz);
    return gz;
  }

  async function sendFile(req, res, filePath, st) {
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': type,
      'Cache-Control': cacheControlFor(filePath),
      ETag: etag,
      'Last-Modified': st.mtime.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    };
    const compressible = COMPRESSIBLE.has(ext) && st.size > 1024;
    if (compressible) headers.Vary = 'Accept-Encoding';

    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').map((s) => s.trim()).includes(etag)) {
      res.writeHead(304, headers);
      res.end();
      return;
    }

    const wantsGzip = compressible && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
    if (htmlTransform && ext === '.html') {
      let body;
      try {
        body = Buffer.from(htmlTransform(await fsp.readFile(filePath, 'utf8'), filePath), 'utf8');
      } catch (err) {
        logger.warn?.('[static] html transform failed, sending raw:', err.message);
      }
      if (body) {
        if (wantsGzip) {
          body = zlib.gzipSync(body, { level: 6 });
          headers['Content-Encoding'] = 'gzip';
        }
        if (!compressible && body.length > 1024) headers.Vary = 'Accept-Encoding';
        headers['Content-Length'] = body.length;
        res.writeHead(200, headers);
        res.end(req.method === 'HEAD' ? undefined : body);
        return;
      }
    }
    if (wantsGzip) {
      try {
        const gz = await getGzip(filePath, st);
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = gz.length;
        res.writeHead(200, headers);
        res.end(req.method === 'HEAD' ? undefined : gz);
        return;
      } catch (err) {
        logger.warn?.('[static] gzip failed, sending raw:', err.message);
        delete headers['Content-Encoding'];
      }
    }
    headers['Content-Length'] = st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  }

  function sendText(res, status, text) {
    res.writeHead(status, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(text);
  }

  /** Returns true when handled. */
  return async function handleStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Método não permitido');
      return true;
    }
    const filePath = safeResolve(rootAbs, pathname);
    if (!filePath) {
      sendText(res, 400, 'Caminho inválido');
      return true;
    }
    let st = await statFile(filePath);
    let target = filePath;
    if (st && st.isDirectory()) {
      target = path.join(filePath, 'index.html');
      st = await statFile(target);
    }
    if (st && st.isFile()) {
      await sendFile(req, res, target, st);
      return true;
    }
    // SPA fallback: unknown path without a file extension -> index.html
    const ext = path.extname(pathname);
    if (!ext) {
      const indexPath = path.join(rootAbs, 'index.html');
      const ist = await statFile(indexPath);
      if (ist && ist.isFile()) {
        await sendFile(req, res, indexPath, ist);
        return true;
      }
    }
    sendText(res, 404, 'Arquivo não encontrado');
    return true;
  };
}
