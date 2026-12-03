"""ergon-bridge: the Ergon Bridge SDK for Python (3.9+, one file, standard library only: runs on a Raspberry Pi).

Contract: openapi.yaml (routes) and asyncapi.yaml (events). Guide: docs/BRIDGES.md. MIT license (see LICENSE).

    from ergon_bridge import Bridge
    bridge, token = Bridge.pair("http://127.0.0.1:8788", "ABCD-2345", name="Living room robot", type="robot")
    print(bridge.say("Who is working right now?", wait=True))
    for e in bridge.events():
        print(e["type"], e["data"])

Keep the token somewhere safe (never in code or in a chat): it acts as the person who paired the bridge.

Through the Ergon World relay, `pair_sealed` seals everything end to end (the World cannot read it). It needs the
optional `cryptography` package: `pip install "ergon-bridge[sealed]"`. Without it, the relay carries the bridge in clear.

Portuguese works too: `Ponte`, `parear`, `falar`, `eventos`… are aliases of the English names.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Iterator

__all__ = ["Bridge", "BridgeError", "pin_proof", "Ponte", "ErroDaPonte", "prova_do_pin"]
__version__ = "1.0.0"


class BridgeError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code

    @property
    def codigo(self) -> str:  # o nome da primeira versão
        return self.code


def pin_proof(pin: str, challenge: dict[str, Any]) -> str:
    """Proof of the typed PIN (the PIN never goes over the network): hex(HMAC-SHA256(scrypt(pin, salt), challenge))."""
    p = challenge.get("scrypt") or {"N": 32768, "r": 8, "p": 1, "length": 32}
    length = p.get("length") or p.get("tamanho") or 32
    salt = base64.b64decode(challenge.get("salt") or challenge["sal"])
    key = hashlib.scrypt(str(pin).encode(), salt=salt, n=p["N"], r=p["r"], p=p["p"], dklen=length, maxmem=256 * p["N"] * p["r"])
    return hmac.new(key, (challenge.get("challenge") or challenge["desafio"]).encode(), hashlib.sha256).hexdigest()


def _request(address: str, token: str | None, method: str, url: str, body: Any = None, timeout: float = 120.0) -> Any:
    data = json.dumps(body).encode() if body is not None else None
    headers = {"accept": "application/json"}
    if token:
        headers["authorization"] = f"Bearer {token}"
    if data is not None:
        headers["content-type"] = "application/json"
    req = urllib.request.Request(address.rstrip("/") + url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            txt = r.read().decode()
            return json.loads(txt) if txt else None
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read().decode() or "{}")
        except ValueError:
            j = {}
        raise BridgeError(e.code, j.get("error", "error"), j.get("message", f"HTTP {e.code}")) from None


# ---------- the sealed channel (optional: needs `cryptography`). Fixed protocol identifiers (v1), the same in every language.
_SALT = b"ergon-ponte-selado-v1"


def _crypto():
    try:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    except ImportError:  # pragma: no cover - depends on the install
        raise BridgeError(0, "sealed_unavailable", 'The sealed channel needs the "cryptography" package: pip install "ergon-bridge[sealed]"') from None
    return hashes, serialization, X25519PrivateKey, AESGCM, HKDF


def _seal(key: bytes, aad: str, data: Any) -> dict[str, str]:
    AESGCM = _crypto()[3]
    n = os.urandom(12)
    c = AESGCM(key).encrypt(n, json.dumps(data).encode(), aad.encode())
    return {"n": base64.b64encode(n).decode(), "c": base64.b64encode(c).decode()}


def _unseal(key: bytes, aad: str, e: dict[str, Any]) -> Any:
    AESGCM = _crypto()[3]
    return json.loads(AESGCM(key).decrypt(base64.b64decode(e["n"]), base64.b64decode(e["c"]), aad.encode()))


def _key_from_code(code: str) -> bytes:
    clean = "".join(ch for ch in str(code).upper() if ch.isalnum())
    return hashlib.scrypt(clean.encode(), salt=_SALT, n=32768, r=8, p=1, dklen=32, maxmem=256 * 32768 * 8)


class Bridge:
    def __init__(self, address: str, token: str, sealed: dict[str, str] | None = None):
        """address: e.g. http://127.0.0.1:8788, or the relay address (https://bridge.ergonworld.com/bridge/rel_…).
        sealed: {kid, key} from pair_sealed (through the relay, the World cannot read)."""
        self.address = address.rstrip("/")
        self.token = token
        self.sealed = {"kid": sealed["kid"], "key": base64.b64decode(sealed.get("key") or sealed["chave"])} if sealed else None

    @staticmethod
    def pair(address: str, code: str, name: str, type: str = "other", keyboard: bool = True) -> tuple["Bridge", str]:  # noqa: A002
        """Trade the code shown in the app (Connections › Bridges, valid for 5 min) for a token."""
        r = _request(address, None, "POST", "/bridge/v1/pair", {"code": code, "name": name, "type": type, "keyboard": keyboard})
        return Bridge(address, r["token"]), r["token"]

    @staticmethod
    def pair_sealed(address: str, code: str, name: str, type: str = "other", keyboard: bool = True) -> tuple["Bridge", str, dict[str, str]]:  # noqa: A002
        """Pair through the relay, sealed end to end. Keep token and sealed together: Bridge(address, token, sealed=sealed)."""
        hashes, serialization, X25519PrivateKey, _, HKDF = _crypto()
        k = _key_from_code(code)
        mine = X25519PrivateKey.generate()
        public = mine.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        env = _seal(k, "parear", {"name": name, "type": type, "keyboard": keyboard, "key": base64.b64encode(public).decode()})
        x = _unseal(k, "parear:r", _request(address, None, "POST", "/bridge/v1/sealed", {"pair": env}))
        theirs = serialization.load_der_public_key(base64.b64decode(x["key"]))
        key = HKDF(algorithm=hashes.SHA256(), length=32, salt=x["kid"].encode(), info=_SALT).derive(mine.exchange(theirs))
        sealed = {"kid": x["kid"], "key": base64.b64encode(key).decode()}
        return Bridge(address, x["token"], sealed=sealed), x["token"], sealed

    @staticmethod
    def compat(address: str) -> dict[str, Any]:
        return _request(address, None, "GET", "/bridge/v1/compat")

    def _(self, method: str, url: str, body: Any = None) -> Any:
        if not self.sealed:
            return _request(self.address, self.token, method, url, body)
        kid, key = self.sealed["kid"], self.sealed["key"]
        inner = {"t": int(time.time() * 1000), "method": method, "path": url, "headers": {"authorization": f"Bearer {self.token}"}}
        if body is not None:
            inner["body"] = body
        x = _unseal(key, f"{kid}:r", _request(self.address, None, "POST", "/bridge/v1/sealed", {"k": kid, **_seal(key, kid, inner)}))
        if x["status"] >= 400:
            b = x.get("body") or {}
            raise BridgeError(x["status"], b.get("error", "error"), b.get("message", f"HTTP {x['status']}"))
        return x.get("body")

    def me(self) -> dict[str, Any]:
        return self._("GET", "/bridge/v1/me")

    def state(self) -> dict[str, Any]:
        return self._("GET", "/bridge/v1/state")

    def say(self, text: str, agent: str | None = None, voice: bool = False, origin: str | None = None, conversation: str | None = None, wait: bool = False) -> dict[str, Any]:
        """Talk to an agent (no agent: the coordinator). wait: returns the reply too (or None if it did not arrive in time)."""
        body: dict[str, Any] = {"text": text}
        if agent:
            body["agent"] = agent
        if voice:
            body["voice"] = True
        if origin:
            body["origin"] = origin
        if conversation:
            body["conversation"] = conversation
        if wait:
            body["wait"] = True
        return self._("POST", "/bridge/v1/say", body)

    def messages(self, conversation: str) -> dict[str, Any]:
        return self._("GET", f"/bridge/v1/conversations/{urllib.parse.quote(conversation)}/messages")

    def create_card(self, title: str, description: str | None = None, agent: str | None = None) -> dict[str, Any]:
        return self._("POST", "/bridge/v1/cards", {"title": title, **({"description": description} if description else {}), **({"agent": agent} if agent else {})})

    def comment(self, card: str, text: str) -> dict[str, Any]:
        return self._("POST", f"/bridge/v1/cards/{urllib.parse.quote(card)}/comments", {"text": text})

    def decide(self, approval: str, decision: str, pin: str | None = None) -> dict[str, Any]:
        """Approve or reject a card. Critical actions: the PIN the person typed on a screen of yours (never the chat)."""
        body: dict[str, Any] = {"decision": decision}
        if pin is not None:
            c = self._("GET", "/bridge/v1/pin/challenge")
            body["pin"] = {"challenge": c["challenge"], "proof": pin_proof(pin, c)}
        return self._("POST", f"/bridge/v1/approvals/{urllib.parse.quote(approval)}/decide", body)

    def answer(self, approval: str, reply: str) -> dict[str, Any]:
        return self._("POST", f"/bridge/v1/approvals/{urllib.parse.quote(approval)}/answer", {"reply": reply})

    def run_routine(self, routine: str) -> dict[str, Any]:
        return self._("POST", f"/bridge/v1/routines/{urllib.parse.quote(routine)}/run")

    def undo(self) -> dict[str, Any]:
        return self._("POST", "/bridge/v1/undo")

    def redo(self) -> dict[str, Any]:
        return self._("POST", "/bridge/v1/redo")

    # ---------- body
    def declare_tools(self, tools: list[dict[str, Any]]) -> dict[str, Any]:
        return self._("PUT", "/bridge/v1/body/tools", {"tools": tools})

    def embody(self, agent: str) -> dict[str, Any]:
        return self._("POST", "/bridge/v1/body/embody", {"agent": agent})

    def release(self) -> dict[str, Any]:
        return self._("POST", "/bridge/v1/body/release")

    def answer_call(self, call: str, result: Any = None, error: str | None = None) -> dict[str, Any]:
        return self._("POST", f"/bridge/v1/body/calls/{urllib.parse.quote(call)}", {"error": error} if error else {"result": result})

    def body_event(self, type: str, text: str | None = None, relevant: bool = False) -> dict[str, Any]:  # noqa: A002
        """Tell what happened in the body. Only relevant=True wakes the agent (within the bridge budget)."""
        return self._("POST", "/bridge/v1/body/events", {"type": type, **({"text": text} if text else {}), **({"relevant": True} if relevant else {})})

    def events(self, since: int | None = None, stop: Callable[[], bool] = lambda: False) -> Iterator[dict[str, Any]]:
        """The events, never lost or repeated (SSE; reconnects by itself from the last cursor)."""
        cursor = since if since is not None else self._("GET", "/bridge/v1/events")["next"]
        # the sealed channel has no continuous stream: fetch the list every second, from the cursor
        while self.sealed and not stop():
            try:
                r = self._("GET", f"/bridge/v1/events?since={cursor}")
            except BridgeError as e:
                if e.status in (401, 423):
                    raise
                time.sleep(2)
                continue
            for e in r["events"]:
                cursor = e["id"]
                yield e
                if stop():
                    return
            if not r["events"]:
                time.sleep(1)
        while not stop():
            req = urllib.request.Request(f"{self.address}/bridge/v1/events?since={cursor}", headers={"authorization": f"Bearer {self.token}", "accept": "text/event-stream"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    data: list[str] = []
                    for line in r:
                        s = line.decode().rstrip("\n")
                        if s.startswith("data: "):
                            data.append(s[6:])
                        elif s == "" and data:
                            e = json.loads("\n".join(data))
                            data = []
                            cursor = e["id"]
                            yield e
                            if stop():
                                return
            except urllib.error.HTTPError as e:
                if e.code in (401, 423):
                    raise BridgeError(e.code, "token" if e.code == 401 else "locked", "The bridge lost access (token revoked or Ergon locked).") from None
                time.sleep(2)
            except (OSError, ValueError):
                time.sleep(2)

    def serve_body(self, handle: Callable[[str, dict[str, Any]], Any], stop: Callable[[], bool] = lambda: False) -> None:
        """Serve the agent's calls to the body tools: handle(tool, arguments) returns the result."""
        me = self.me()["bridge"]["id"]
        for e in self.events(stop=stop):
            if e["type"] != "body.call" or e["data"].get("bridge") != me:
                continue
            try:
                self.answer_call(e["data"]["call"], result=handle(e["data"]["tool"], e["data"].get("arguments") or {}))
            except BridgeError:
                raise
            except Exception as x:  # noqa: BLE001 - the body's error goes back to the agent
                self.answer_call(e["data"]["call"], error=str(x)[:500])


# ---------- Portuguese works too (the first version of the SDK spoke Portuguese)
_OPCOES = {
    "nome": "name", "tipo": "type", "teclado": "keyboard", "agente": "agent", "voz": "voice", "origem": "origin", "conversa": "conversation",
    "esperar": "wait", "descricao": "description", "desde": "since", "parar": "stop", "texto": "text", "relevante": "relevant",
    "resultado": "result", "erro": "error", "pin": "pin", "decisao": "decision", "resposta": "reply", "ferramentas": "tools",
}
_METODOS = {
    "eu": "me", "estado": "state", "falar": "say", "mensagens": "messages", "criar_card": "create_card", "comentar": "comment",
    "decidir": "decide", "responder": "answer", "rodar_rotina": "run_routine", "desfazer": "undo", "refazer": "redo",
    "declarar_ferramentas": "declare_tools", "encarnar": "embody", "desencarnar": "release", "responder_chamada": "answer_call",
    "evento_do_corpo": "body_event", "eventos": "events", "atender_corpo": "serve_body",
}


def _apelido(en: str) -> Callable[..., Any]:
    def chamar(self: Bridge, *args: Any, **kw: Any) -> Any:
        return getattr(self, en)(*args, **{_OPCOES.get(k, k): v for k, v in kw.items()})
    chamar.__name__ = en
    chamar.__doc__ = f"Alias of {en}."
    return chamar


for _pt, _en in _METODOS.items():
    setattr(Bridge, _pt, _apelido(_en))


def _parear(address: str, code: str, *args: Any, **kw: Any) -> tuple[Bridge, str]:
    return Bridge.pair(address, code, *args, **{_OPCOES.get(k, k): v for k, v in kw.items()})


def _parear_selado(address: str, code: str, *args: Any, **kw: Any) -> tuple[Bridge, str, dict[str, str]]:
    return Bridge.pair_sealed(address, code, *args, **{_OPCOES.get(k, k): v for k, v in kw.items()})


Bridge.parear = staticmethod(_parear)  # type: ignore[attr-defined]
Bridge.parear_selado = staticmethod(_parear_selado)  # type: ignore[attr-defined]
Ponte = Bridge
ErroDaPonte = BridgeError
prova_do_pin = pin_proof
