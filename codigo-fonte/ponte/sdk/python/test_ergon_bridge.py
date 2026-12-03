"""The Python SDK against the fake Ergon (needs node 24 on the PATH).

  python3 -I ponte/sdk/python/test_ergon_bridge.py
"""
import os
import subprocess
import sys
import threading
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ergon_bridge import Bridge, BridgeError, Ponte  # noqa: E402

PORT = 28788
fake = subprocess.Popen(["node", os.path.join(HERE, "..", "..", "falso", "ergon-falso.mjs"), str(PORT)], stdout=subprocess.PIPE, text=True)
fake.stdout.readline()
base = f"http://127.0.0.1:{PORT}"
ok = True


def check(name, cond):
    global ok
    print(("ok   " if cond else "FAIL ") + name)
    ok = ok and bool(cond)


try:
    check("compat in English", Bridge.compat(base)["api"] == "bridge")
    bridge, token = Bridge.pair(base, "TEST-2345", name="Raspberry", type="robot")
    check("paired", token.startswith("ergp_"))
    check("me", bridge.me()["bridge"]["type"] == "robot")
    check("state", len(bridge.state()["agents"]) == 3)
    check("say and wait", bridge.say("hi", wait=True)["reply"] == "Recebi: hi")
    check("Portuguese still works (names and options)", Ponte is Bridge and bridge.falar("oi", esperar=True)["reply"] == "Recebi: oi")
    bridge.declare_tools([{"name": "light_on", "description": "turns the LED on"}])
    bridge.embody("Hipátia")
    stop = threading.Event()
    t = threading.Thread(target=lambda: bridge.serve_body(lambda tool, args: {"led": "on"}, stop=stop.is_set), daemon=True)
    t.start()
    time.sleep(0.5)
    urllib.request.urlopen(urllib.request.Request(f"{base}/fake/call", data=b'{"tool":"light_on"}', method="POST"))
    answered = False
    for _ in range(40):
        time.sleep(0.1)
        answered = b'"on"' in urllib.request.urlopen(f"{base}/fake/answers").read()
        if answered:
            break
    check("served the body call", answered)
    stop.set()
    try:
        bridge.decide("prp_falso_pagamento", "approve")
        check("critical action asks for the PIN", False)
    except BridgeError as e:
        check("critical action asks for the PIN", e.code == "pin_required" and e.codigo == "pin_required")
    check("decide with the PIN (scrypt + HMAC)", bridge.decide("prp_falso_pagamento", "approve", pin="4826")["status"] == "applied")
finally:
    fake.kill()

print("ALL OK" if ok else "THERE ARE FAILURES")
sys.exit(0 if ok else 1)
