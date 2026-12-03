"""A voz Kokoro num processo próprio (rc.50, item 5).

O Kokoro-82M (Apache 2.0) roda pelo kokoro-onnx (MIT), que usa o phonemizer e o espeak-ng (GPL-3.0) para a pronúncia: como
o Piper, fica fora do processo do motor. O Ergon chama este arquivo com o texto num arquivo, a voz (base, mistura e ritmo)
e o idioma; ele escreve um WAV.

O modelo (int8, ~92 MB) e as vozes (~28 MB) são baixados no 1º uso para HERMES_HOME/cache/kokoro, conferidos pelo SHA-256
fixado aqui (arquivo diferente é apagado e recusado).
"""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys
import tempfile
import urllib.request
import wave

BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
ARQUIVOS = {
    "kokoro-v1.0.int8.onnx": "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}
LINGUAS = ("pt-br", "en-us", "cmn", "hi")
_VOZ = re.compile(r"[abhjpz][fm]_[a-z]{2,20}")


def pasta_padrao() -> str:
    return os.path.join(os.environ.get("HERMES_HOME", "/opt/data"), "cache", "kokoro")


def baixados(pasta: str) -> bool:
    return all(os.path.isfile(os.path.join(pasta, n)) for n in ARQUIVOS)


def _sha(caminho: str) -> str:
    h = hashlib.sha256()
    with open(caminho, "rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def garantir(pasta: str) -> None:
    """Baixa o que falta e confere o SHA-256 de cada arquivo."""
    os.makedirs(pasta, exist_ok=True)
    for nome, sha in ARQUIVOS.items():
        destino = os.path.join(pasta, nome)
        if os.path.isfile(destino):
            continue
        fd, tmp = tempfile.mkstemp(dir=pasta, suffix=".parte")
        os.close(fd)
        try:
            with urllib.request.urlopen(BASE + nome, timeout=120) as r, open(tmp, "wb") as f:  # noqa: S310 (endereço fixo acima)
                while True:
                    bloco = r.read(1 << 20)
                    if not bloco:
                        break
                    f.write(bloco)
            if _sha(tmp) != sha:
                raise RuntimeError(f"o arquivo {nome} não confere (SHA-256)")
            os.replace(tmp, destino)
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)


def falar(texto: str, saida: str, base: str, mistura: str | None, peso: float, velocidade: float, lingua: str, pasta: str) -> None:
    if not _VOZ.fullmatch(base) or (mistura and not _VOZ.fullmatch(mistura)):
        raise ValueError("voz inválida")
    if lingua not in LINGUAS:
        raise ValueError("idioma inválido")
    garantir(pasta)
    from kokoro_onnx import Kokoro  # type: ignore[import-not-found]
    import numpy as np  # type: ignore[import-not-found]

    k = Kokoro(os.path.join(pasta, "kokoro-v1.0.int8.onnx"), os.path.join(pasta, "voices-v1.0.bin"))
    vozes = set(k.get_voices())
    if base not in vozes or (mistura and mistura not in vozes):
        raise ValueError("voz que o arquivo de vozes não tem")
    voz = k.get_voice_style(base)
    if mistura and peso > 0:
        p = min(0.45, max(0.0, peso))
        voz = (1 - p) * voz + p * k.get_voice_style(mistura)
    amostras, taxa = k.create(texto, voice=voz, speed=min(1.2, max(0.8, velocidade)), lang=lingua)
    with wave.open(saida, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(int(taxa))
        w.writeframes((np.clip(amostras, -1, 1) * 32767).astype("<i2").tobytes())


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--texto", required=True)
    ap.add_argument("--saida", required=True)
    ap.add_argument("--base", required=True)
    ap.add_argument("--mistura", default="")
    ap.add_argument("--peso", type=float, default=0.0)
    ap.add_argument("--velocidade", type=float, default=1.0)
    ap.add_argument("--lingua", default="pt-br")
    ap.add_argument("--pasta", default=pasta_padrao())
    ap.add_argument("--so-baixar", action="store_true")
    a = ap.parse_args(argv)
    try:
        if a.so_baixar:
            garantir(a.pasta)
            return 0
        with open(a.texto, encoding="utf-8") as f:
            texto = f.read().strip()
        if not texto:
            raise ValueError("texto vazio")
        falar(texto, a.saida, a.base, a.mistura or None, a.peso, a.velocidade, a.lingua, a.pasta)
        return 0
    except Exception as exc:  # noqa: BLE001
        sys.stderr.write(f"{type(exc).__name__}: {str(exc)[:200]}\n")
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
