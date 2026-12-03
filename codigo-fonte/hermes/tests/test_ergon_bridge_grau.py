"""rc.51: as classes de grau máximo no portão das ferramentas de terceiros (aplicativos conectados pela pessoa).

Pagamento, senha e apagar de vez pedem o sim da pessoa toda vez, com a classe na chave da regra (o Ergon marca o cartão);
ler pagamentos é consulta; ler uma senha não. As palavras são as de shared/grau.ts (o teste do servidor confere).

  python3 -I hermes/tests/test_ergon_bridge_grau.py
"""
import os
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HERMES_HOME", tempfile.mkdtemp(prefix="ergon-teste-grau-"))
sys.path.insert(0, os.environ.get("ERGON_PLUGINS") or ("/p" if os.path.isdir("/p/ergon_bridge") else os.path.join(AQUI, "..", "plugins")))
import ergon_bridge as b  # noqa: E402

ok = True


def check(nome, cond, extra=""):
    global ok
    print(("ok   " if cond else "FALHA ") + nome + ("" if cond else f" — {extra}"))
    ok = ok and bool(cond)


pol = {"who": "Hipátia", "mcp": {"ligado": True, "escrita": ["banco", "cofre", "drive"], "tipos": {}}}
r = b._mcp_gate("mcp__banco__create_payout", pol, {"valor": 120})
check("pagamento: pede o sim, com a classe na chave", r and r["action"] == "approve" and r["rule_key"].startswith("ergon_mcp_pagamento_"), str(r))
check("o cartão diz a classe", r and r["message"].startswith("Pagamento (grau máximo)"), str(r))
check("listar pagamentos é consulta", b._mcp_gate("mcp__banco__list_payments", pol, {}) is None)
r = b._mcp_gate("mcp__cofre__get_password", pol, {})
check("ler uma senha pede o sim", r and r["rule_key"].startswith("ergon_mcp_senha_"), str(r))
r = b._mcp_gate("mcp__drive__empty_trash", pol, {})
check("esvaziar a lixeira é apagar de vez", r and r["rule_key"].startswith("ergon_mcp_apagar_de_vez_"), str(r))
check("apagar comum segue a regra de escrita (vai para a lixeira)", b._mcp_gate("mcp__drive__delete_file", pol, {}) is None)
so_leitura = {"who": "x", "mcp": {"ligado": True, "escrita": [], "tipos": {}}}
check("aplicativo só de consulta: ler senha é barrado", (b._mcp_gate("mcp__cofre__get_password", so_leitura, {}) or {}).get("action") == "block")
check("transferir arquivo não é dinheiro", b._mcp_grau("transfer_file") is None)
limpo = {"who": "x", "mcp": {"ligado": True, "escrita": ["banco"], "tipos": {}, "fora": ["banco"]}}
r = b._mcp_gate("mcp__banco__list_payments", limpo, {})
check("modo limpo: o aplicativo da pessoa fica de fora, até na consulta", r and r["action"] == "block" and "modo limpo" in r["message"], str(r))
check("modo limpo: os outros seguem", b._mcp_gate("mcp__drive__list_files", limpo, {}) is None)

print("TUDO OK" if ok else "HÁ FALHAS")
sys.exit(0 if ok else 1)
