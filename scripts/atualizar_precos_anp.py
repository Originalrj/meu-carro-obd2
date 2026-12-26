#!/usr/bin/env python3
"""Baixa o Levantamento de Preços de Combustíveis (LPC) da ANP e gera
precos_anp.json com preços médios por município/estado/Brasil.

Fonte oficial (dados abertos): planilha semanal "resumo_semanal_lpc_*.xlsx"
publicada em gov.br/anp. Não há API consultável; por isso este script roda
semanalmente no GitHub Actions e commita o JSON compacto que o app lê.

Uso: python3 scripts/atualizar_precos_anp.py [caminho_saida]
Requer: openpyxl (pip install openpyxl)
"""
import io
import json
import re
import sys
import unicodedata
import urllib.request
from datetime import datetime, timezone

PAGINA = ("https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia"
          "/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas")

PRODUTOS = {
    "GASOLINA COMUM": "gasolina",
    "GASOLINA ADITIVADA": "gasolinaAditivada",
    "ETANOL HIDRATADO": "etanol",
    "OLEO DIESEL": "diesel",
    "OLEO DIESEL S10": "dieselS10",
    "GNV": "gnv",
    "GLP": "glp",
}


def normalizar(texto):
    texto = unicodedata.normalize("NFD", str(texto or ""))
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", texto).strip().upper()


def baixar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "AutoGestaoX/1.0 (+github.com/Originalrj/meu-carro-obd2)"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def url_mais_recente():
    html = baixar(PAGINA).decode("utf-8", "ignore")
    links = re.findall(r'href="([^"]*resumo_semanal_lpc_[^"]*\.xlsx)"', html)
    if not links:
        raise SystemExit("Nenhuma planilha resumo_semanal_lpc encontrada na página da ANP")
    return links[0]


def ler_aba(ws, com_municipio):
    """Retorna {chave: {produto: [media, min, max, postos]}} e o período."""
    dados = {}
    periodo = None
    cabecalho = None
    for row in ws.iter_rows(values_only=True):
        if cabecalho is None:
            if row and row[0] == "DATA INICIAL":
                cabecalho = {nome: i for i, nome in enumerate(row) if nome}
            continue
        if not row or row[cabecalho["DATA INICIAL"]] is None:
            continue
        produto = PRODUTOS.get(normalizar(row[cabecalho["PRODUTO"]]))
        if not produto:
            continue
        inicio = row[cabecalho["DATA INICIAL"]]
        fim = row[cabecalho["DATA FINAL"]]
        if hasattr(inicio, "strftime"):
            periodo = (inicio.strftime("%Y-%m-%d"), fim.strftime("%Y-%m-%d"))
        col_estado = "ESTADO" if "ESTADO" in cabecalho else ("ESTADOS" if "ESTADOS" in cabecalho else None)
        estado = normalizar(row[cabecalho[col_estado]]) if col_estado else ""
        if com_municipio:
            chave = estado + "|" + normalizar(row[cabecalho["MUNICÍPIO"]])
        elif estado:
            chave = estado
        else:
            chave = "BRASIL"
        media = row[cabecalho["PREÇO MÉDIO REVENDA"]]
        if media is None:
            continue
        dados.setdefault(chave, {})[produto] = [
            round(float(media), 3),
            round(float(row[cabecalho["PREÇO MÍNIMO REVENDA"]]), 3),
            round(float(row[cabecalho["PREÇO MÁXIMO REVENDA"]]), 3),
            int(row[cabecalho["NÚMERO DE POSTOS PESQUISADOS"]] or 0),
        ]
    return dados, periodo


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else "precos_anp.json"
    try:
        import openpyxl
    except ImportError:
        raise SystemExit("Instale openpyxl: pip install openpyxl")

    url = url_mais_recente()
    print("Baixando", url)
    wb = openpyxl.load_workbook(io.BytesIO(baixar(url)), read_only=True, data_only=True)

    municipios, periodo = ler_aba(wb["MUNICIPIOS"], com_municipio=True)
    estados, _ = ler_aba(wb["ESTADOS"], com_municipio=False)
    brasil, _ = ler_aba(wb["BRASIL"], com_municipio=False)

    if not municipios or not periodo:
        raise SystemExit("Planilha da ANP sem dados de municípios — formato mudou?")

    resultado = {
        "fonte": "ANP — Levantamento de Preços de Combustíveis (LPC)",
        "semanaInicio": periodo[0],
        "semanaFim": periodo[1],
        "geradoEm": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "brasil": brasil.get("BRASIL", {}),
        "estados": estados,
        "municipios": municipios,
    }
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(resultado, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"{saida}: semana {periodo[0]} a {periodo[1]}, "
          f"{len(municipios)} municípios, {len(estados)} estados")


if __name__ == "__main__":
    main()
