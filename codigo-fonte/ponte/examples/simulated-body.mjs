#!/usr/bin/env node
// Example: a simulated body. A bot on a text map that follows, collects and defends — with its mind in Ergon.
// The reflex (moving on the map) lives here; the decision (what to do) belongs to the embodied agent.
//   ERGON_BRIDGE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node simulated-body.mjs [agent]
import { Bridge } from '../sdk/js/ergon-bridge.mjs';

const bridge = new Bridge(process.env.ERGON_BRIDGE ?? process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788', process.env.ERGON_TOKEN ?? '');
const world = { bot: [5, 5], player: [8, 3], wood: 0, gate: 'closed' };
const map = () => {
  const lines = [];
  for (let y = 0; y < 10; y++) {
    let l = '';
    for (let x = 0; x < 16; x++) l += world.bot[0] === x && world.bot[1] === y ? 'B' : world.player[0] === x && world.player[1] === y ? 'P' : x === 15 && y === 0 ? 'G' : '.';
    lines.push(l);
  }
  return `${lines.join('\n')}\nwood: ${world.wood} · gate: ${world.gate}`;
};
await bridge.declareTools([
  { name: 'look', description: 'what is around (the map)', class: 'read' },
  { name: 'follow', description: 'go to the player', class: 'write' },
  { name: 'collect', description: 'collect wood', parameters: { type: 'object', properties: { amount: { type: 'integer', minimum: 1, maximum: 10 } } }, class: 'write' },
  { name: 'defend', description: 'close and guard the gate (G)', class: 'write' },
]);
await bridge.embody(process.argv[2] ?? 'Hipátia');
console.log(map());
// every 20 s something happens in the world; an attack is relevant (wakes the mind)
setInterval(() => {
  world.player = [Math.floor(Math.random() * 16), Math.floor(Math.random() * 10)];
  const attack = Math.random() < 0.3;
  void bridge.bodyEvent(attack ? 'attacked' : 'player_moved', { text: attack ? 'a zombie at the north gate' : `player at ${world.player}`, relevant: attack });
}, 20_000);
await bridge.serveBody(async (tool, a) => {
  if (tool === 'look') return { map: map() };
  if (tool === 'follow') { world.bot = [...world.player]; }
  else if (tool === 'collect') { world.wood += Math.min(10, Number(a.amount ?? 1)); }
  else if (tool === 'defend') { world.bot = [15, 0]; world.gate = 'guarded'; }
  else throw new Error(`I don't know ${tool}`);
  console.log(`\n${tool}\n${map()}`);
  return { ok: true, bot: world.bot, wood: world.wood, gate: world.gate };
}, { onEvent: (e) => { if (e.type === 'agent.said') console.log(`\n${e.data.agent.name}: ${e.data.text}`); } });
