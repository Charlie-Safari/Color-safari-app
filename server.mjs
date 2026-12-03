import http from 'node:http';
import { readFile } from 'node:fs/promises';
const root = new URL('./prototype/', import.meta.url);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!['index.html', 'app.js', 'style.css'].includes(file)) { res.writeHead(404).end(); return; }
  try { const data = await readFile(new URL(file, root)); res.writeHead(200, { 'Content-Type': types[file.slice(file.lastIndexOf('.'))], 'Cache-Control': 'no-store' }); res.end(data); }
  catch { res.writeHead(500).end('Unable to read prototype'); }
}).listen(5173, '0.0.0.0', () => console.log('Color Safari prototype: http://localhost:5173'));
