"""O SDK Python contra o Ergon falso (precisa do node no PATH).

  python3 -I ponte/sdk/python/test_ergon_ponte.py
"""
import os
import subprocess
import sys
import threading
import time
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from ergon_ponte import ErroDaPonte, Ponte  # noqa: E402

PORTA = 28788
falso = subprocess.Popen(["node", os.path.join(AQUI, "..", "..", "falso", "ergon-falso.mjs"), str(PORTA)], stdout=subprocess.PIPE, text=True)
falso.stdout.readline()
base = f"http://127.0.0.1:{PORTA}"
ok = True


def check(nome, cond):
    global ok
    print(("ok   " if cond else "FALHA ") + nome)
    ok = ok and bool(cond)


try:
    ponte, token = Ponte.parear(base, "TEST-2345", nome="Raspberry", tipo="robo")
    check("pareou", token.startswith("ergp_"))
    check("estado", len(ponte.estado()["agentes"]) == 3)
    check("falar esperando", ponte.falar("oi", esperar=True)["resposta"] == "Recebi: oi")
    ponte.declarar_ferramentas([{"nome": "acender", "descricao": "acende o LED"}])
    ponte.encarnar("Hipátia")
    parar = threading.Event()
    t = threading.Thread(target=lambda: ponte.atender_corpo(lambda f, a: {"led": "aceso"}, parar=parar.is_set), daemon=True)
    t.start()
    time.sleep(0.5)
    urllib.request.urlopen(urllib.request.Request(f"{base}/falso/chamar", data=b'{"ferramenta":"acender"}', method="POST"))
    respondeu = False
    for _ in range(40):
        time.sleep(0.1)
        respondeu = b"aceso" in urllib.request.urlopen(f"{base}/falso/respostas").read()
        if respondeu:
            break
    check("atendeu a chamada do corpo", respondeu)
    parar.set()
    try:
        ponte.decidir("prp_falso_pagamento", "aprovar")
        check("grau máximo pede o PIN", False)
    except ErroDaPonte as e:
        check("grau máximo pede o PIN", e.codigo == "precisa_pin")
    check("decidir com o PIN (scrypt + HMAC)", ponte.decidir("prp_falso_pagamento", "aprovar", pin="4826")["status"] == "applied")
finally:
    falso.kill()

print("TUDO OK" if ok else "HÁ FALHAS")
sys.exit(0 if ok else 1)
