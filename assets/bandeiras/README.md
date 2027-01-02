# Logotipos das bandeiras de postos

Os logotipos ficam embutidos como **data URI (base64)** em
`bandeiras-logos.js`, na raiz do app — não há mais PNG solto nesta pasta.
Motivo: o conector de publicação só aceita arquivos de texto (UTF-8), e o
data URI ainda garante funcionamento offline, sem hotlink (o app não busca
imagem de terceiros em tempo de execução).

Usados **só para identificar a bandeira de cada posto** no mapa, na lista
e no popup — uso nominativo, para o usuário reconhecer o posto.

**As marcas e logotipos pertencem aos respectivos donos.** O AutoGestao X
não é afiliado a nenhuma dessas empresas e o uso aqui não significa
endosso delas.

## Como foram gerados

PNGs baixados em 02/01/2027 das fontes abaixo (~250 px de largura),
reduzidos para **200 px de largura** e paleta de 128 cores (256 na
TotalEnergies, pelo degradê) e codificados em base64. São exibidos a no
máximo ~53 px, então sobra resolução para tela retina. Para regenerar ou
trocar um logo: baixar o PNG da fonte, reduzir/quantizar do mesmo jeito e
substituir a linha da bandeira em `bandeiras-logos.js`.

## Remoção a pedido de uma empresa

Apague a linha da bandeira em `bandeiras-logos.js` (e, se quiser, o campo
`logo:` dela em `BANDEIRAS_POSTOS`, em `ui.js`). O selo colorido com sigla
(fallback) assume automaticamente — bandeira branca, desconhecida e
distribuidoras regionais já usam esse selo.

## Fontes (Wikimedia)

| Chave em `BANDEIRAS_LOGOS` | Bandeira | Arquivo de origem |
|---|---|---|
| `br` | Petrobras BR (Vibra) | [File:Petrobras horizontal logo.svg](https://commons.wikimedia.org/wiki/File:Petrobras_horizontal_logo.svg) (Commons) |
| `shell` | Shell (Raízen) | [File:Shell logo.svg](https://en.wikipedia.org/wiki/File:Shell_logo.svg) (Wikipédia em inglês; no Commons só há o wordmark) |
| `ipiranga` | Ipiranga | [File:Ipiranga logo (2023).svg](https://commons.wikimedia.org/wiki/File:Ipiranga_logo_(2023).svg) (Commons) |
| `ale` | Ale (AleSat) | [File:AleSat Combustíveis.svg](https://commons.wikimedia.org/wiki/File:AleSat_Combust%C3%ADveis.svg) (Commons) |
| `totalenergies` | TotalEnergies | [File:TotalEnergies logo.svg](https://en.wikipedia.org/wiki/File:TotalEnergies_logo.svg) (Wikipédia em inglês; no Commons só há o wordmark) |
| `texaco` | Texaco | [File:Texacologo.svg](https://commons.wikimedia.org/wiki/File:Texacologo.svg) (Commons) |
| `esso` | Esso | [File:Esso-Logo.svg](https://commons.wikimedia.org/wiki/File:Esso-Logo.svg) (Commons) |
| `mobil` | Mobil | [File:Mobil-logo.svg](https://commons.wikimedia.org/wiki/File:Mobil-logo.svg) (Commons; margem branca aparada, desenho intacto) |
| `gulf` | Gulf | [File:Gulf Oil logo.svg](https://commons.wikimedia.org/wiki/File:Gulf_Oil_logo.svg) (Commons) |
| `petronas` | Petronas | [File:Petronas Logo.svg](https://commons.wikimedia.org/wiki/File:Petronas_Logo.svg) (Commons) |
