#!/usr/bin/env node
// Serves _site/ at http://localhost:8000/<repo-name>/ — the same sub-path GitHub Pages uses,
// so relative links are tested the way they will run in production.
//
//   npm run serve            (PORT=9000 npm run serve to change the port)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { ROOT, readJson } from './lib.mjs';

const SITE = join(ROOT, '_site');
const PORT = Number(process.env.PORT) || 8000;
const BASE = '/' + readJson(join(ROOT, 'site.config.json')).repository.split('/')[1] + '/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); return res.end(); }
  if (!url.pathname.startsWith(BASE)) { res.writeHead(404); return res.end('Not found'); }
  let path = normalize(join(SITE, decodeURIComponent(url.pathname.slice(BASE.length))));
  if (!path.startsWith(SITE + sep) && path !== SITE) { res.writeHead(403); return res.end(); }
  try {
    if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
}).listen(PORT, () => console.log(`Serving _site at http://localhost:${PORT}${BASE}`));
