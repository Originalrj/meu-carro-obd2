# Levantamento e correções — 26/12/2026

Auditoria completa do app (segurança/dados, lógica OBD2, interface/APIs/PWA),
feita sobre o commit `2cc8773` da `main`. As correções estão na branch
`ajustes/revisao-inicial`; o ponto de restauração do estado original é a tag
`pre-ajustes-2026-12-26`.

## Token exposto — resolvido

- **Token da API Brasil que estava publicado no repositório público** (em
  `test_apibrasil.js` e `test_brasilapi.js`). Os arquivos foram limpos e
  passaram a ler `APIBRASIL_JWT` do ambiente, e as placas de teste foram
  trocadas por exemplo fictício. **O dono resetou o token em 26/12/2026**,
  então a cópia que restou no histórico do Git não vale mais. Purgar o
  histórico (`git filter-repo`/BFG + force push) virou opcional.

## Corrigido nesta leva

### Segurança e dados
- Token e placas removidos dos scripts de teste; `.env*` no `.gitignore`.
- Backup importado/Drive passa por validação e normalização antes de gravar
  (tipos forçados, IDs duplicados regenerados, `activeIdx` limitado, limite
  de 5 MB, campos desconhecidos descartados) — fecha XSS armazenado e
  backup malformado quebrando o app.
- Excluir o último veículo apaga o espelho legado e não "ressuscita";
  `car_km` sempre espelhado (inclusive 0).
- Trocar de veículo salva o perfil de sensores do veículo anterior antes da
  troca (não contamina o novo); debounce captura chave e snapshot.
- Drive: comparação por `atualizadoEm` real (não pelo horário da coleta),
  conflito quando o remoto mudou desde a última sync, token com expiração
  tratada (401 → reconectar), busca ordenada preferindo o arquivo conhecido,
  Client ID validado por formato completo.
- Backup v9 inclui perfil de sensores, observações/feedback do copiloto e
  snapshots; importação remove coleções dos veículos substituídos.
- Anomalias ganham `veiculoId`, filtro por veículo, escape na renderização
  e o `clear()` não lança mais `TypeError`.
- Logger valida o JSON salvo, limita tamanho de entrada, corta pela metade
  quando a cota estoura e não grava entrada após limpar.
- Coordenadas precisas fora do log; aviso ao exportar backup com
  placa/VIN/localização; links externos com `rel="noopener noreferrer"`.

### OBD2
- Simulação não grava abastecimento real, não entra em acumuladores/perfil
  e tem nível inicial explícito.
- Limpar DTCs só declara sucesso com a confirmação `44` da ECU; `7F`,
  timeout e desconexão são falha explícita; confirmação avisa sobre freeze
  frame/readiness; re-escaneia depois.
- Fila ELM de verdade: a Promise resolve na execução, `lastPidSent` no
  despacho, comandos 03/04/AT nunca descartados pelo teto.
- DTC multi-ECU acumulado, ISO-TP multi-frame remontado, header CAN
  removido, padding/contagem corretos, P1000 preservado.
- `NO DATA` de PID comum não vira "sistema normal"; scan sem resposta é
  dito como sem resposta, com timeout.
- O₂ lê o byte A (era o B); PID 03 lê o byte inteiro; status e consumo
  derivados não são mais marcados como sensor suportado.
- Sensor ausente (`null`) não satisfaz mais comparação de "valor baixo" nos
  diagnósticos cruzados.
- Confirmar abastecimento não quebra sem OBD; nível desconhecido é `null`,
  nunca 50% inventado; snapshot só com sensores confirmados.
- Qualidade do combustível exige métricas comparáveis do mesmo veículo;
  ausência não vira nota 100 nem NaN vira "muito ruim".
- Handlers `41 XX` ancorados no início da linha; VIN validado.
- Serial: leitor antes dos comandos AT, framing por prompt preservando
  fragmento, teardown completo; BLE preserva fragmento após `>`.
- Desconexão limpa fila/buffers (comando velho não executa na reconexão);
  polling pausa com aba oculta e tem período mínimo; falhas de PID zeram
  quando o dado volta.
- Postos do modal: distância com `e.lon` (era `e.lng` = NaN), busca
  node+way com timeout; prefill do mapa não é sobrescrito.
- Faixas de anomalia revisadas (O₂ oscilando, acelerador/carga altos,
  altitude e óleo frio não são mais anomalia; tensão alta e pressão de
  combustível muito baixa agora são).

### Interface, APIs e PWA
- FIPE: URL de preço não duplica mais `/marcas/marcas`; cache com TTL de
  30 dias; lista de modelos vazia não é cacheada; timeout nas chamadas;
  opções criadas com `textContent`; ano salvo como ano (não "2020 (3 ver.)").
- Modal com rolagem e `100dvh`; dock como botões com `aria-current`;
  labels associados; foco visível; `prefers-reduced-motion`; inputs a
  16px no celular (sem zoom automático); safe-area no dock.
- Postos: fallback offline não apaga a lista; distância recalculada ao ler
  cache; resposta antiga não vence a nova; expurgo de caches por área;
  atribuição OpenStreetMap no mapa; fallback São Paulo rotulado.
- Preço histórico não casa com nome vazio; bandeira por palavra inteira.
- Km/L por abastecimento usa o índice da lista ordenada.
- Estimativa de quilometragem volta a funcionar (data não é mais
  sobrescrita a cada sincronização).
- Manutenção: "sem histórico" não é troca vencida; moeda pt-BR
  (`1.234,56`) parseada certo; validações de custo/data/KM; registro guarda
  `catalogoId` e o casamento de nome ignora acento/caixa; exclusões pedem
  confirmação.
- Service worker v12: rede primeiro com timeout e `no-cache`, erro HTTP
  usa o cache, assets do app são críticos na instalação, CDN restrita às
  URLs/pastas conhecidas, APIs e requisições autenticadas nunca cacheadas.
- Manifest: cor de fundo alinhada, categorias válidas.
- Botão "Buscar Peças" destaca a aba certa; erro de inicialização é
  logado e avisado em vez de engolido.

### Testes
- `tests/obd-core.test.js`: 20 testes (`npm test`), incluindo DTC com
  padding/contagem, multi-ECU, ISO-TP, O₂, PID 03, moeda pt-BR e
  normalização de backup. `npm run check` valida a sintaxe de tudo.

## Pendente (próximas levas)

- Validar no aparelho: scanner/limpeza de DTC, mapa de postos, FIPE e a
  troca de veículo com perfil de sensores.
- Diagnósticos/copiloto: conclusões ainda são de amostra única em vários
  cruzamentos; ideal é exigir persistência e contexto (closed loop,
  temperatura, carga) antes de afirmar causa.
- Scanner completo em 26/12/2026: confirmados (03), pendentes (07),
  permanentes (0A) e freeze frame (02); reconexão automática BLE (3
  tentativas) e ATZ com retry no init. Falta validar no aparelho.
- Acessibilidade restante: semântica completa de modais/combobox, alvos de
  toque pequenos em ações de ícone, textos de 7–10px em várias telas.
- Performance: Leaflet/jsPDF carregados sempre; arquivos grandes sem
  minificação; renderizações com `innerHTML` em listas.
- CSP só é viável após migrar os `onclick` inline para `addEventListener`.
- Consumo médio pressupõe tanque cheio; registrar cheio/parcial melhora a
  média. Ranking de postos credita o snapshot ao posto novo (o combustível
  medido é o anterior) — tratar com janela posterior.
- Preços de referência da ANP integrados em 26/12/2026: média municipal/
  estadual semanal (`precos_anp.json`, atualizado por GitHub Action a partir
  do LPC oficial), exibida com a semana da coleta e usada como prefill
  editável. Preço por posto específico continua sendo o registro do usuário.
- Google Drive continua dependendo de Client ID próprio do usuário
  (verificação do Google); embutir um oficial exige projeto verificado.
