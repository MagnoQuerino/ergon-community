#!/usr/bin/env node
// Example: an OBS overlay ("Browser" source): the team at work, live, for whoever is streaming.
// The token stays here, on your computer; the page only gets the snapshot and the events.
//   ERGON_BRIDGE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node overlay.mjs   → in OBS: http://127.0.0.1:8790
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Bridge } from '../../sdk/js/ergon-bridge.mjs';

const bridge = new Bridge(process.env.ERGON_BRIDGE ?? process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788', process.env.ERGON_TOKEN ?? '');
const clients = new Set();
(async () => { for await (const e of bridge.events()) for (const c of clients) c.write(`data: ${JSON.stringify(e)}\n\n`); })().catch((x) => console.error(x.message));
http.createServer(async (req, res) => {
  if (req.url === '/state') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(await bridge.state())); }
  if (req.url === '/events') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); clients.add(res); req.on('close', () => clients.delete(res)); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(path.join(import.meta.dirname, 'overlay.html')));
}).listen(8790, '127.0.0.1', () => console.log('Overlay at http://127.0.0.1:8790'));
