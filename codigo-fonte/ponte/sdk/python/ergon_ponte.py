"""SDK da Ponte do Ergon (Python 3.9+, um arquivo, só a biblioteca padrão: roda num Raspberry Pi).

Contrato: ../../openapi.yaml (rotas) e ../../asyncapi.yaml (eventos). Guia: docs/PONTES.md.

    from ergon_ponte import Ponte
    ponte, token = Ponte.parear("http://127.0.0.1:8788", "ABCD-2345", nome="Robô da sala", tipo="robo")
    print(ponte.falar("Quem está trabalhando agora?", esperar=True))
    for e in ponte.eventos():
        print(e["tipo"], e["dados"])

Guarde o token num lugar seu (nunca no código nem num chat): ele age como a pessoa que pareou.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Iterator


class ErroDaPonte(Exception):
    def __init__(self, status: int, codigo: str, mensagem: str):
        super().__init__(mensagem)
        self.status = status
        self.codigo = codigo


def prova_do_pin(pin: str, desafio: dict[str, Any]) -> str:
    """A prova do PIN digitado (o PIN nunca vai pela rede): hex(HMAC-SHA256(scrypt(pin, sal), desafio))."""
    p = desafio.get("scrypt") or {"N": 32768, "r": 8, "p": 1, "tamanho": 32}
    chave = hashlib.scrypt(str(pin).encode(), salt=base64.b64decode(desafio["sal"]), n=p["N"], r=p["r"], p=p["p"], dklen=p["tamanho"], maxmem=256 * p["N"] * p["r"])
    return hmac.new(chave, desafio["desafio"].encode(), hashlib.sha256).hexdigest()


def _pedir(endereco: str, token: str | None, metodo: str, url: str, corpo: Any = None, timeout: float = 120.0) -> Any:
    dados = json.dumps(corpo).encode() if corpo is not None else None
    cab = {"accept": "application/json"}
    if token:
        cab["authorization"] = f"Bearer {token}"
    if dados is not None:
        cab["content-type"] = "application/json"
    req = urllib.request.Request(endereco.rstrip("/") + url, data=dados, headers=cab, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            txt = r.read().decode()
            return json.loads(txt) if txt else None
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read().decode() or "{}")
        except ValueError:
            j = {}
        raise ErroDaPonte(e.code, j.get("error", "erro"), j.get("message", f"HTTP {e.code}")) from None


class Ponte:
    def __init__(self, endereco: str, token: str):
        self.endereco = endereco.rstrip("/")
        self.token = token

    @staticmethod
    def parear(endereco: str, codigo: str, nome: str, tipo: str = "outro", teclado: bool = True) -> tuple["Ponte", str]:
        """Troca o código mostrado no app (Conexões › Pontes, vale 5 min) por um token."""
        r = _pedir(endereco, None, "POST", "/ponte/v1/parear", {"codigo": codigo, "nome": nome, "tipo": tipo, "teclado": teclado})
        return Ponte(endereco, r["token"]), r["token"]

    @staticmethod
    def compat(endereco: str) -> dict[str, Any]:
        return _pedir(endereco, None, "GET", "/ponte/v1/compat")

    def _(self, metodo: str, url: str, corpo: Any = None) -> Any:
        return _pedir(self.endereco, self.token, metodo, url, corpo)

    def eu(self) -> dict[str, Any]:
        return self._("GET", "/ponte/v1/eu")

    def estado(self) -> dict[str, Any]:
        return self._("GET", "/ponte/v1/estado")

    def falar(self, texto: str, agente: str | None = None, voz: bool = False, origem: str | None = None, esperar: bool = False) -> dict[str, Any]:
        """Falar com um agente (sem agente: a coordenação). esperar: devolve a resposta junto (ou None se não chegou a tempo)."""
        corpo: dict[str, Any] = {"texto": texto}
        if agente:
            corpo["agente"] = agente
        if voz:
            corpo["voz"] = True
        if origem:
            corpo["origem"] = origem
        if esperar:
            corpo["esperar"] = True
        return self._("POST", "/ponte/v1/falar", corpo)

    def criar_card(self, titulo: str, descricao: str | None = None) -> dict[str, Any]:
        return self._("POST", "/ponte/v1/cards", {"titulo": titulo, **({"descricao": descricao} if descricao else {})})

    def decidir(self, cartao: str, decisao: str, pin: str | None = None) -> dict[str, Any]:
        """Aprovar ou recusar um cartão. Grau máximo: o PIN digitado pela pessoa numa tela sua (nunca o chat)."""
        corpo: dict[str, Any] = {"decisao": decisao}
        if pin is not None:
            d = self._("GET", "/ponte/v1/pin/desafio")
            corpo["pin"] = {"desafio": d["desafio"], "prova": prova_do_pin(pin, d)}
        return self._("POST", f"/ponte/v1/cartoes/{urllib.parse.quote(cartao)}/decidir", corpo)

    def desfazer(self) -> dict[str, Any]:
        return self._("POST", "/ponte/v1/desfazer")

    # ---------- corpo
    def declarar_ferramentas(self, ferramentas: list[dict[str, Any]]) -> dict[str, Any]:
        return self._("PUT", "/ponte/v1/corpo/ferramentas", {"ferramentas": ferramentas})

    def encarnar(self, agente: str) -> dict[str, Any]:
        return self._("POST", "/ponte/v1/corpo/encarnar", {"agente": agente})

    def desencarnar(self) -> dict[str, Any]:
        return self._("POST", "/ponte/v1/corpo/desencarnar")

    def responder_chamada(self, chamada: str, resultado: Any = None, erro: str | None = None) -> dict[str, Any]:
        return self._("POST", f"/ponte/v1/corpo/chamadas/{urllib.parse.quote(chamada)}", {"erro": erro} if erro else {"resultado": resultado})

    def evento_do_corpo(self, tipo: str, texto: str | None = None, relevante: bool = False) -> dict[str, Any]:
        """Conta o que aconteceu no corpo. Só relevante=True acorda o agente (dentro do orçamento da ponte)."""
        return self._("POST", "/ponte/v1/corpo/eventos", {"tipo": tipo, **({"texto": texto} if texto else {}), **({"relevante": True} if relevante else {})})

    def eventos(self, desde: int | None = None, parar: Callable[[], bool] = lambda: False) -> Iterator[dict[str, Any]]:
        """Os eventos, sem perder nem repetir (SSE; reconecta sozinho a partir do último cursor)."""
        cursor = desde if desde is not None else self._("GET", "/ponte/v1/eventos")["proximo"]
        while not parar():
            req = urllib.request.Request(f"{self.endereco}/ponte/v1/eventos?desde={cursor}", headers={"authorization": f"Bearer {self.token}", "accept": "text/event-stream"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    dados: list[str] = []
                    for linha in r:
                        s = linha.decode().rstrip("\n")
                        if s.startswith("data: "):
                            dados.append(s[6:])
                        elif s == "" and dados:
                            e = json.loads("\n".join(dados))
                            dados = []
                            cursor = e["id"]
                            yield e
                            if parar():
                                return
            except urllib.error.HTTPError as e:
                if e.code in (401, 423):
                    raise ErroDaPonte(e.code, "token" if e.code == 401 else "bloqueado", "A ponte perdeu o acesso (token revogado ou Ergon bloqueado).") from None
                time.sleep(2)
            except (OSError, ValueError):
                time.sleep(2)

    def atender_corpo(self, fazer: Callable[[str, dict[str, Any]], Any], parar: Callable[[], bool] = lambda: False) -> None:
        """Atende as chamadas do agente às ferramentas do corpo: fazer(ferramenta, argumentos) devolve o resultado."""
        eu = self.eu()["ponte"]["id"]
        for e in self.eventos(parar=parar):
            if e["tipo"] != "corpo.chamada" or e["dados"].get("ponte") != eu:
                continue
            try:
                self.responder_chamada(e["dados"]["chamada"], resultado=fazer(e["dados"]["ferramenta"], e["dados"].get("argumentos") or {}))
            except ErroDaPonte:
                raise
            except Exception as x:  # noqa: BLE001 - o erro do corpo volta ao agente
                self.responder_chamada(e["dados"]["chamada"], erro=str(x)[:500])
