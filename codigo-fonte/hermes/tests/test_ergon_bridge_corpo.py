"""rc.51 (corpos): as ferramentas do corpo no plugin. corpo_usar marcada "sempre perguntar" no Ergon pede o sim da pessoa
pelo portão do motor (chave ergon_corpo_…, o pedido inteiro no cartão); sem a marca (o padrão), segue direto.

  python3 -I hermes/tests/test_ergon_bridge_corpo.py
"""
import os
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HERMES_HOME", tempfile.mkdtemp(prefix="ergon-teste-corpo-"))
sys.path.insert(0, os.environ.get("ERGON_PLUGINS") or ("/p" if os.path.isdir("/p/ergon_bridge") else os.path.join(AQUI, "..", "plugins")))
import ergon_bridge as b  # noqa: E402

ok = True


def check(nome, cond, extra=""):
    global ok
    print(("ok   " if cond else "FALHA ") + nome + ("" if cond else f" — {extra}"))
    ok = ok and bool(cond)


respostas = {"perguntar": {"ok": True, "perguntar": False, "corpo": "Vila"}}
b._corpo = lambda payload, s, t, timeout=0: respostas[payload["op"]]
check("padrão: sem perguntar, segue", b._corpo_antes({"ferramenta": "seguir", "argumentos": {"jogador": "Ana"}}, "s", "t") is None)
respostas["perguntar"] = {"ok": True, "perguntar": True, "corpo": "Robô"}
r = b._corpo_antes({"ferramenta": "mover_braco", "argumentos": {"angulo": 30}}, "s", "t")
check("sempre perguntar: pede o sim com a chave do corpo", r and r["action"] == "approve" and r["rule_key"].startswith("ergon_corpo_") and len(r["rule_key"]) == len("ergon_corpo_") + 24, str(r))
check("o cartão diz o corpo, a ferramenta e o pedido", r and "mover_braco" in r["message"] and "Robô" in r["message"] and '"angulo": 30' in r["message"], str(r))
check("as ferramentas do corpo são de todo agente do Ergon", "corpo_usar" in b._CARTOES_TOOLS and "corpo_listar" in b._CARTOES_TOOLS)

print("TUDO OK" if ok else "HÁ FALHAS")
sys.exit(0 if ok else 1)
