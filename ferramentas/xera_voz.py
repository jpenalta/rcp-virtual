#!/usr/bin/env python3
"""Xera as locucións de app/voz a partir das frases de app/js/protocolo.js.

Só fai falta se cambias frases. Precisa numpy, onnxruntime e lameenc, e o modelo Celtia do Proxecto Nós
(Apache 2.0) en ONNX: huggingface.co/OpenVoiceOS-Model-Exports/proxectonos-celtia-vits-graphemes-onnx

Uso:  python3 xera_voz.py CARTAFOL_DO_MODELO
"""
import hashlib
import json
import pathlib
import re
import sys

import lameenc
import numpy as np
import onnxruntime as ort

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
# Como se len as siglas e os números.
LECTURA = [(r"\b112\b", "cento doce"), (r"\bRCP\b", "erre ce pe"), (r"\bDEA\b", "dea"), (r"\b10\b", "dez"), (r"[«»]", ""), (r"\s+", " ")]


def frases():
    js = (APP / "js" / "protocolo.js").read_text()
    cad = r"'((?:[^'\\]|\\.)*)'"
    achadas = []
    for patron in (rf"\bvoz: {cad}", rf"\bdi\({cad}\)", rf"\bm = {cad}", rf"^  \w+: \[{cad.replace('(', '(?:', 1)}, {cad}\]", rf"\bcolle\({cad.replace('(', '(?:', 1)}, {cad}\)"):
        achadas += re.findall(patron, js, re.M)
    return [f.replace("\\n", "\n") for f in dict.fromkeys(achadas) if f]


def main():
    modelo = pathlib.Path(sys.argv[1])
    cfg = json.loads((modelo / "config.json").read_text())
    c = cfg["characters"]
    simbolos = [c["pad"], *c["punctuations"], *c["characters"]]
    ids, branco = {s: i for i, s in enumerate(simbolos)}, len(simbolos)
    taxa = cfg["audio"]["sample_rate"]
    sesion = ort.InferenceSession(str(modelo / "model.onnx"), providers=["CPUExecutionProvider"])
    entradas = {i.name for i in sesion.get_inputs()}
    saida, indice = APP / "voz", {}
    for texto in frases():
        lido = texto
        for a, b in LECTURA:
            lido = re.sub(a, b, lido)
        lido = lido.strip().lower()   # o modelo adestrouse só con minúsculas
        if lido[-1] not in ".?!":
            lido += "."
        seq = [branco]
        for ch in lido:
            if ch in ids:
                seq += [ids[ch], branco]
            else:
                print("carácter sen voz:", repr(ch), "en", texto)
        x = np.array([seq], np.int64)
        todo = {"input": x, "input_lengths": np.array([x.shape[1]], np.int64), "scales": np.array([0.4, 1.0, 0.5], np.float32)}
        onda = sesion.run(None, {k: v for k, v in todo.items() if k in entradas})[0].squeeze()
        onda = onda / max(0.01, np.abs(onda).max()) * 0.9
        cod = lameenc.Encoder()
        cod.set_bit_rate(48); cod.set_in_sample_rate(taxa); cod.set_channels(1); cod.set_quality(2); cod.silence()
        mp3 = bytes(cod.encode((onda * 32767).astype("<i2").tobytes()) + cod.flush())
        nome = hashlib.sha1(texto.encode()).hexdigest()[:10] + ".mp3"
        (saida / nome).write_bytes(mp3)
        indice[texto] = nome
        print(f"{len(onda) / taxa:5.1f} s  {nome}  {texto!r}")
    (saida / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
