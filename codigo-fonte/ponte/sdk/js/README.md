# @ergon/bridge

The Ergon Bridge SDK for JavaScript. One file, no dependencies; Node 20+, Deno or Bun.

A bridge is your program (a game mod, robot firmware, a car app, an automation) that talks to one person's Ergon, with
that person's permissions. Guide: [BRIDGES.md](https://github.com/MagnoQuerino/ergon-community/blob/main/docs/BRIDGES.md).

```bash
npm install @ergon/bridge
```

```js
import { Bridge } from '@ergon/bridge';

const { bridge, token } = await Bridge.pair('http://127.0.0.1:8788', 'ABCD-2345', { name: 'My village', type: 'game' });
const r = await bridge.say('Who is working right now?', { wait: true });
console.log(r.reply);
for await (const e of bridge.events()) console.log(e.type, e.data);
```

Keep the token out of your code and out of any chat: it acts as the person who paired the bridge.

- Through the Ergon World relay, `Bridge.pairSealed(address, code, …)` encrypts end to end; the World cannot read it.
- Give the agent a body: `declareTools`, `embody`, `serveBody`.
- Payment, password and delete forever ask for the PIN, typed on a screen of your bridge, never in a chat:
  `decide(id, 'approve', { pin })`.
- Portuguese works too: `Ponte`, `parear`, `falar`, `eventos`…

Try it without Ergon: `node codigo-fonte/ponte/falso/ergon-falso.mjs` in the repository (code `TEST-2345`, PIN `4826`).

MIT. The license does not grant the "Ergon" name or logo.
