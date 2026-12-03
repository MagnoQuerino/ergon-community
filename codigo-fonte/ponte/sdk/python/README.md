# ergon-bridge

The Ergon Bridge SDK for Python. One module, standard library only; `cryptography` only for the sealed channel.

A bridge is your program (a game mod, robot firmware, a car app, an automation) that talks to one person's Ergon, with
that person's permissions. Guide: [BRIDGES.md](https://github.com/MagnoQuerino/ergon-community/blob/main/docs/BRIDGES.md).

```bash
pip install ergon-bridge            # or ergon-bridge[sealed] for the Ergon World relay
```

```python
from ergon_bridge import Bridge

bridge, token = Bridge.pair("http://127.0.0.1:8788", "ABCD-2345", name="My robot", type="robot")
print(bridge.say("Who is working right now?", wait=True)["reply"])
for e in bridge.events():
    print(e["type"], e["data"])
```

Keep the token out of your code and out of any chat: it acts as the person who paired the bridge.

- Through the Ergon World relay, `Bridge.pair_sealed(address, code, …)` encrypts end to end; the World cannot read it.
- Give the agent a body: `declare_tools`, `embody`, `serve_body`.
- Payment, password and delete forever ask for the PIN, typed on a screen of your bridge, never in a chat:
  `decide(id, "approve", pin=...)`.
- Portuguese works too: `Ponte`, `parear`, `falar`, `eventos`…

MIT. The license does not grant the "Ergon" name or logo.
