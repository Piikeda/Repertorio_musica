import os
import json
import re

PASTA = r"C:\Users\IkedaMac\OneDrive\Documentos\Cifras"
DATA_JS = os.path.join(os.path.dirname(__file__), "data.js")

def ler_repertorio():
    with open(DATA_JS, encoding="utf-8") as f:
        conteudo = f.read()
    match = re.search(r"const REPERTORIO\s*=\s*\[(.*?)\];", conteudo, re.DOTALL)
    if not match:
        return []
    musicas = []
    for m in re.finditer(r"\{([^}]+)\}", match.group(1)):
        bloco = m.group(1)
        campos = {}
        for cmatch in re.finditer(r'"(\w+)"\s*:\s*(?:"((?:[^"\\]|\\.)*)"|(null))', bloco):
            chave, valor_str, valor_null = cmatch.groups()
            campos[chave] = valor_null if valor_null else valor_str
        musicas.append(campos)
    return musicas

def salvar_repertorio(musicas):
    linhas = ['const REPERTORIO =', '[']
    for i, s in enumerate(musicas):
        virgula = "," if i < len(musicas) - 1 else ""
        linhas.append("   {")
        linhas.append(f'      "musica":{json.dumps(s.get("musica"))},')
        linhas.append(f'      "genero":{json.dumps(s.get("genero"))},')
        linhas.append(f'      "genero2":{json.dumps(s.get("genero2"))},')
        linhas.append(f'      "tipo":{json.dumps(s.get("tipo"))},')
        linhas.append(f'      "conhecimento":{json.dumps(s.get("conhecimento"))},')
        linhas.append(f'      "interprete":{json.dumps(s.get("interprete"))}')
        linhas.append(f"   }}{virgula}")
    linhas.append("];")
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("\n".join(linhas))

def normalizar(s):
    return re.sub(r"\s+", " ", (s or "").strip().lower())

repertorio = ler_repertorio()
existentes = {(normalizar(m.get("musica")), normalizar(m.get("interprete"))) for m in repertorio}

adicionadas = 0
for arquivo in os.listdir(PASTA):
    if not os.path.isfile(os.path.join(PASTA, arquivo)):
        continue
    nome = os.path.splitext(arquivo)[0]
    partes = nome.split(" - ")
    if len(partes) < 3:
        continue
    interprete = partes[1].strip()
    musica = partes[2].strip()

    chave = (normalizar(musica), normalizar(interprete))
    if chave in existentes:
        continue

    repertorio.append({
        "musica": musica,
        "genero": None,
        "genero2": None,
        "tipo": None,
        "conhecimento": "Cifra",
        "interprete": interprete,
    })
    existentes.add(chave)
    adicionadas += 1

salvar_repertorio(repertorio)
print(f"{adicionadas} musica(s) adicionada(s). Total: {len(repertorio)}")
