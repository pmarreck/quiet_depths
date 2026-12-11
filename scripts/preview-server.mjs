import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';

const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.jpg':'image/jpeg', '.wav':'audio/wav', '.ttf':'font/ttf', '.wasm':'application/wasm' };

export function createPreviewServer(output, mount) {
  const root = resolve(output);
  return http.createServer(async (req, res) => {
    try {
      const {pathname} = new URL(req.url, 'http://localhost');
      const path = mount && pathname.startsWith(mount)
        ? '/' + pathname.slice(mount.length)
        : pathname;
      const file = resolve(root, '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
      if (!file.startsWith(root + sep)) throw Error('Path');
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end('Not found'); }
  });
}
