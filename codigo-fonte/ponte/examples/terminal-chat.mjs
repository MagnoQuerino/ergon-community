#!/usr/bin/env node
// Example: talk to the team from the terminal.
//   ERGON_BRIDGE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node terminal-chat.mjs
//   (no token yet: node terminal-chat.mjs pair ABCD-2345   → prints the token to keep)
import readline from 'node:readline/promises';
import { Bridge } from '../sdk/js/ergon-bridge.mjs';

const address = process.env.ERGON_BRIDGE ?? process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788';
if (process.argv[2] === 'pair') {
  const { token } = await Bridge.pair(address, process.argv[3] ?? '', { name: 'Terminal', type: 'other' });
  console.log(`Token (keep it in ERGON_TOKEN): ${token}`);
  process.exit(0);
}
const bridge = new Bridge(address, process.env.ERGON_TOKEN ?? '');
const me = await bridge.me();
console.log(`Connected as ${me.person.name}. Type and press Enter; "exit" to quit.`);
const stop = new AbortController();
(async () => {
  for await (const e of bridge.events({ signal: stop.signal })) {
    if (e.type === 'agent.said' || e.type === 'agent.initiative') console.log(`\n${e.data.agent.name}: ${e.data.text}\n> `);
    if (e.type === 'approval.requested') console.log(`\n[Waiting for you] ${e.data.title}\n> `);
  }
})().catch((x) => console.error(x.message));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
for (;;) {
  const line = (await rl.question('> ')).trim();
  if (line === 'exit') break;
  if (!line) continue;
  const r = await bridge.say(line).catch((x) => ({ error: x.message }));
  if (r.error) console.log(`Error: ${r.error}`);
  if (r.locked) { console.log(r.message); break; }
}
stop.abort(); rl.close();
