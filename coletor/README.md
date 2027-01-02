# Coletor (grátis) — telemetria + proxy da ANP

Worker único com dois trabalhos:

1. **Telemetria anônima opt-in** — `POST /` com `{ "eventos": [...] }` grava no KV (90 dias). Sem IP, sem dado pessoal.
2. **Proxy do registro de revendedores da ANP** — `GET /postos-anp?municipio=TATUI&uf=SP` devolve os postos autorizados naquele município em JSON enxuto:

   ```json
   {
     "municipio": "TATUI", "uf": "SP", "total": 25,
     "postos": [
       { "nome": "Auto Posto Tres Irmaos de Tatui", "bandeira": "VIBRA",
         "endereco": "Rua Sao Bento, 287 — Centro",
         "lat": -23.34743836, "lng": -47.84459715,
         "produtos": ["Gasolina aditivada", "Diesel S10", "Etanol", "Gasolina"] }
     ]
   }
   ```

   A API oficial (`revendedoresapi.anp.gov.br/v1/combustivel`) não manda header CORS, então o navegador não a chama direto — o Worker faz a ponte. `lat`/`lng` vêm `null` quando a ANP não tem a coordenada (~1/3 dos postos). `bandeira` é a distribuidora registrada (`VIBRA`, `RAIZEN`, `IPIRANGA`, `BANDEIRA BRANCA`...); o app traduz para a bandeira da testeira.

   Proteções: CORS só para `https://originalrj.github.io`; `uf` com 2 letras e `municipio` com até 60 letras (senão 400 — não é proxy aberto); cache de borda de 24 h por município/UF + `Cache-Control: public, max-age=86400`; ANP fora do ar → 502 e o app segue só com o OpenStreetMap.

## Publicar / atualizar

1. Crie conta em dash.cloudflare.com (grátis, sem cartão).
2. Workers & Pages → Create → Worker → nome `autogestaox-telemetria` → Deploy.
3. Edit code → apague tudo e cole o conteúdo de `worker.js` → Deploy.
4. Storage & Databases → KV → Create namespace `TELEMETRIA`.
5. No Worker: Settings → Bindings → Add → KV namespace, variável `TELEMETRIA`, namespace criado.
6. Copie a URL do Worker (algo como https://autogestaox-telemetria.SEUUSUARIO.workers.dev) e passe para o Muse preencher no app.

Para atualizar um Worker que já existe (ex.: ligar o `/postos-anp`): repita o passo 3 com o `worker.js` atual — telemetria e KV continuam como estão. Depois teste no navegador: `https://autogestaox-telemetria.SEUUSUARIO.workers.dev/postos-anp?municipio=TATUI&uf=SP` deve devolver o JSON acima.

Plano grátis: 100 mil requisições/dia — sobra para o app (o cache de 24 h faz a ANP receber no máximo uma chamada por município por dia).
Os eventos de telemetria ficam 90 dias no KV e depois somem sozinhos.
