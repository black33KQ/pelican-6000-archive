// Minimal static file server for the F4 preview page (no dependencies).
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

/**
 * Serve a directory over HTTP.
 * @param {{root: string, port?: number, host?: string}} options port 0 = ephemeral
 */
export async function startServer({root, port = 0, host = '127.0.0.1'}) {
  const base = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://' + host);
      let relPath = decodeURIComponent(url.pathname);
      if (relPath.endsWith('/')) relPath += 'index.html';
      const file = path.resolve(base, '.' + relPath);
      if (!file.startsWith(base)) {
        res.writeHead(403).end('forbidden');
        return;
      }
      const stat = await fsp.stat(file).catch(() => null);
      if (!stat || !stat.isFile()) {
        res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}).end('not found: ' + relPath);
        return;
      }
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      res.writeHead(200, {
        'content-type': type,
        'cache-control': 'no-store',
        'content-length': stat.size,
      });
      fs.createReadStream(file).pipe(res);
    } catch (err) {
      res.writeHead(500, {'content-type': 'text/plain; charset=utf-8'}).end(String(err && err.message));
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  return {
    url: 'http://' + host + ':' + actualPort,
    port: actualPort,
    host,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export default startServer;
