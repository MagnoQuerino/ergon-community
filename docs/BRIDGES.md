# Bridges: take the Ergon team somewhere else

A bridge is your own program (a game mod, robot firmware, a car app, an automation) that talks to one person's Ergon.
Through a bridge, everything the app allows is allowed, as if it were that person. Security management is only done in
the app.

English is the default. Portuguese works too: every route also answers under `/ponte/v1` with Portuguese field names
(see [PONTES.md](PONTES.md)).

- Contract: [`codigo-fonte/ponte/openapi.yaml`](../codigo-fonte/ponte/openapi.yaml) (routes) and
  [`asyncapi.yaml`](../codigo-fonte/ponte/asyncapi.yaml) (events).
- Single-file SDKs (MIT): [JavaScript](../codigo-fonte/ponte/sdk/js/ergon-bridge.mjs) (Node 20+) and
  [Python](../codigo-fonte/ponte/sdk/python/ergon_bridge.py) (standard library; `cryptography` only for the sealed channel).
- Examples: [terminal chat](../codigo-fonte/ponte/examples/terminal-chat.mjs),
  [simulated body](../codigo-fonte/ponte/examples/simulated-body.mjs), [OBS overlay](../codigo-fonte/ponte/examples/obs-overlay).

## Start without installing Ergon

```bash
node codigo-fonte/ponte/falso/ergon-falso.mjs
```

The fake Ergon imitates `/bridge/v1` at `http://127.0.0.1:8788`: code `TEST-2345`, PIN `4826`. It answers "Recebi: …"
and lets you simulate a call to the body with `POST /fake/call`.

## Pair with a real Ergon

1. In Ergon: Connections › Bridges › Pair bridge. An 8-character code appears (valid for 5 minutes).
2. The bridge trades the code for a token (`POST /bridge/v1/pair`). Keep the token out of your code and out of any chat.
3. From then on: `Authorization: Bearer ergp_…`.

```js
import { Bridge } from './ergon-bridge.mjs';
const { bridge, token } = await Bridge.pair('http://127.0.0.1:8788', 'ABCD-2345', { name: 'My village', type: 'game' });
console.log((await bridge.say('Who is working right now?', { wait: true })).reply);
```

```python
from ergon_bridge import Bridge
bridge, token = Bridge.pair("http://127.0.0.1:8788", "ABCD-2345", name="My robot", type="robot")
print(bridge.say("Who is working right now?", wait=True)["reply"])
```

The bridge port (8788) only listens on `127.0.0.1`. To reach it from outside:

- **Ergon World relay** (paid plans): turn it on in Connections › Bridges; the address is
  `https://bridge.ergonworld.com/bridge/rel_…`. With the SDK, use `Bridge.pairSealed(address, code, …)` (Python:
  `Bridge.pair_sealed`, needs `cryptography`): everything is end-to-end encrypted and the World cannot read it, not even
  the pairing. MCP and OpenAI through the relay go in the clear (the World sees them). No continuous stream through the
  relay: events with `?since=`.
- **Your own tunnel** (Tailscale, Cloudflare Tunnel): put its host name in `ERGON_PONTE_HOSTS`.

## Ways to connect

Turned on per bridge, in the app:

| Face | For | Where |
| --- | --- | --- |
| REST | everything | `/bridge/v1/*` |
| Events | replies, cards, approvals | `GET /bridge/v1/events` (list or SSE, with `since`) |
| WebSocket | the same events in real time | `ws://127.0.0.1:8788/bridge/v1/ws` |
| MCP | Claude, ChatGPT, Cursor | `POST /bridge/v1/mcp` (token or OAuth) |
| OpenAI | Home Assistant, Open WebUI | `/bridge/v1/openai/chat/completions`, model `ergon/team` |
| Webhooks | n8n, Node-RED, Zapier, Make | Ergon sends each event signed (`Ergon-Signature`) |

claude.ai or ChatGPT connector: turn the bridge on in Connections › Bridges and give the MCP address. OAuth does the rest
(the person authorizes with their user name and password; it becomes a bridge in the app).

## Body

The agent can take your bridge's body. The mind stays in Ergon; the reflexes stay in the bridge.

1. Declare the tools: `PUT /bridge/v1/body/tools` (`name`, `description`, `parameters` as JSON Schema,
   `class`: read, write or send; `physical: true` if it moves the real world).
2. `POST /bridge/v1/body/embody` with the agent.
3. Handle `body.call` and answer at `POST /bridge/v1/body/calls/{id}` (within 30 s). The SDK does this with
   `serveBody` / `serve_body`.
4. Tell what happens with `POST /bridge/v1/body/events`. Only `relevant: true` wakes the agent, within the bridge's
   budget (per hour and per day), so a game does not burn the AI bill.

Ergon does not hand over a tool that drives a vehicle or touches brakes and engine.

## Rules a bridge does not change

- Payment, password and delete forever: the PIN typed on a screen of the bridge (never the chat), proven by challenge; or
  a "No PIN" bridge, which the person confirms in the app.
- Other people's text (the game chat): send it with `origin: "third_party"`. It becomes data, never an order.
- "Ergon, lock system" locks Ergon for the person, from any bridge. They unlock it in the app, with the password.
- Security management (password, PIN, freedoms, bridges, connections) does not exist on the Bridge.

## Licenses

The SDKs and examples are MIT: your bridge can use any license. Ergon itself, the fake Ergon and the contract are under
Ergon's license (PolyForm Noncommercial). MIT does not grant the "Ergon" name or logo.

## Publish to the catalog

A file `codigo-fonte/server/catalogo/pontes/<id>.json` in the format of
[`catalogo-esquema.json`](../codigo-fonte/ponte/catalogo-esquema.json), by pull request. Check it first:

```bash
node codigo-fonte/ponte/conferir-catalogo.mjs
```

Catalog bridges show up in the Store as "unverified". Bridge support is community-run (Discussions).
