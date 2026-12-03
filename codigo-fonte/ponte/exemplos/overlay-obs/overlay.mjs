#!/usr/bin/env node
// Exemplo: overlay para o OBS (fonte "Navegador"): a equipe trabalhando, ao vivo, para quem transmite.
// O token fica aqui, no seu computador; a página só recebe o retrato e os eventos.
//   ERGON_PONTE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node overlay.mjs   → no OBS: http://127.0.0.1:8790
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Ponte } from '../../sdk/js/ergon-ponte.mjs';

const ponte = new Ponte(process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788', process.env.ERGON_TOKEN ?? '');
const clientes = new Set();
(async () => { for await (const e of ponte.eventos()) for (const c of clientes) c.write(`data: ${JSON.stringify(e)}\n\n`); })().catch((x) => console.error(x.message));
http.createServer(async (req, res) => {
  if (req.url === '/estado') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(await ponte.estado())); }
  if (req.url === '/eventos') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); clientes.add(res); req.on('close', () => clientes.delete(res)); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(path.join(import.meta.dirname, 'overlay.html')));
}).listen(8790, '127.0.0.1', () => console.log('Overlay em http://127.0.0.1:8790'));
