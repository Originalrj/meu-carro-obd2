# Análise de capacidades: o que o app pode e não pode concluir com os dados OBD

> Esta análise considera o estado atual do app: leituras Mode 01 (PIDs), Mode 03 (DTCs), dados derivados, perfil de sensores por veículo e snapshots comparativos frio/quente/movimento.

---

## 1. Regra fundamental de disponibilidade

Todo sensor passa a ter **estado explícito**, e não mais valor numérico default:

| Estado | Significado | Como o app trata |
|---|---|---|
| `unknown` | Ainda não confirmado nesta conexão | Mostra "Aguardando...", não entra em cálculo nem diagnóstico |
| `supported` | Resposta válida recebida do PID | Valor real usado; `0` é válido se o sensor existe (RPM parado, velocidade 0, etc.) |
| `unsupported` | `NO DATA` confirmado após limite de falhas | Mostra "Não suportado", **nunca** é substituído por `0` |

O perfil por veículo fica em `localStorage` com chave do veículo ativo (`car_v{id}_sensor_profile`). Isso atende à diferença entre marcas/modelos, inclusive da mesma marca.

**Consequência prática:** se o carro não tem MAF, o app não diz "MAF = 0". Ele diz "MAF: Não suportado" e desliga os raciocínios que dependem de MAF.

---

## 2. Dados que conseguimos obter

### 2.1 PIDs Mode 01 lidos atualmente

| PID | Dado | Uso principal |
|---|---|---|
| 010C | RPM | Marcha lenta, instabilidade, faixa de rotação |
| 010D | Velocidade | Condição parado/movimento, consumo, estimativa de embreagem |
| 0105 | Temp. do motor | Frio/quente, superaquecimento, open/closed loop |
| 0142 | Tensão da bateria | Alternador/bateria |
| 0104 | Carga calculada | Correlação com MAP, trims e consumo |
| 0111 | Posição do acelerador | Intenção do motorista, carga |
| 010F | Temp. da admissão (IAT) | Densidade do ar, correlação com ambiente |
| 010B | MAP | Vácuo/carga, teste chave-on vs marcha lenta |
| 010E | Avanço de ignição | Correlação com carga/detonicação (limitado) |
| 0106 / 0107 | STFT / LTFT | Mistura, correção de longo e curto prazo |
| 010A | Pressão de combustível | Bomba/filtro/regulador |
| 0146 | Temp. ambiente | Correlação com IAT e trims |
| 012F | Nível de combustível | Autonomia, abastecimento |
| 0101 | MIL + quantidade de DTCs | Status de falha |
| 0103 | Status sistema de combustível | Open/closed loop |
| 0121 / 014D / 014E | Distância/tempo desde DTC e partida | Contexto de quando a falha ocorreu |
| 0114-0117 | O2 B1S1, B1S2, B2S1, B2S2 | Tendência rico/pobre e catalisador (limitado) |
| 0110 | MAF | Vazão de ar (quando existe) |
| 0152 | % etanol | Flex fuel, correção de mistura |
| 015C | Temp. do óleo | Estado térmico (não é temp. interna do pistão) |
| 015E | Consumo real (L/h) | Consumo quando o ECU fornece |
| 0133 | Pressão barométrica | Referência para MAP |
| 013C | Temp. do catalisador | Catalisador |
| 0161 / 0162 | Torque solicitado/real | Carga x resposta |
| 01A6 | Odômetro | Manutenção |

### 2.2 Mode 03

- DTCs confirmados, incluindo **P0300-P0308** (misfire aleatório ou por cilindro).
- É a melhor fonte disponível para apontar **qual cilindro** teve falha de combustão registrada.

### 2.3 Dados derivados pelo app

- Consumo instantâneo/estimado, km/L e autonomia.
- Deslizamento de embreagem (inferido de RPM x velocidade).
- Instabilidade de RPM (desvio padrão da janela recente).
- Teste MAP chave-on x marcha lenta x carga (quando MAP/BARO existem).
- Cruzamento STFT + LTFT + O2 + MAP + pressão de combustível.
- Histórico de anomalias persistente.
- **Snapshots comparativos**: frio/parado, quente/parado, movimento/carga.

---

## 3. O que PODE ser analisado com confiança razoável

### 3.1 Falha por cilindro
- **Pode:** identificar indício de cilindro específico via P030x e correlacionar com frio/quente/carga usando os snapshots.
- **Não pode:** medir compressão do cilindro. OBD não tem PID de pressão de cilindro.
- **Uso correto:** o DTC prioriza qual cilindro vai receber teste físico (compressão/leak-down), não substitui o teste.

### 3.2 Mistura (rico/pobre)
- **Pode (quando os sensores existem):** usar STFT/LTFT como correção da ECU, O2 como tendência rico/pobre, MAP/MAF como carga e pressão de combustível como suporte.
- **Pode dizer:** "há tendência pobre", "ECU está corrigindo muito", "contradição entre O2 e fuel trim".
- **Não pode:** medir AFR/lambda exato com O2 de banda estreita. Tensão de O2 não é igual a lambda.

### 3.3 Estado térmico
- **Pode:** separar frio/quente por coolant temp, IAT, ambiente, óleo e catalisador.
- **Não pode:** afirmar temperatura interna da câmara de combustão ou pistão a partir de coolant/oil temp.

### 3.4 Sistema elétrico
- **Pode:** detectar subtensão/sobretensão pela tensão da bateria.
- **Não pode:** medir corrente de carga, saúde real da bateria ou ripple do alternador.

### 3.5 Carga, desempenho e consumo
- **Pode:** comparar RPM x velocidade x carga x torque para ver se o motor responde.
- **Pode:** estimar consumo e autonomia quando velocidade/consumo/nível existem.
- **Não pode:** medir potência real em rodas nem fazer balanceamento de cilindros por OBD.

### 3.6 Comparativo frio/quente/movimento
- **Pode:** identificar **quando** o sintoma aparece:
  - pior no frio → partida, mistura, vazamento, ignição;
  - pior no quente → bobina/vela/injetor sensíveis ao calor, vedação/compressão;
  - pior sob carga → combustível, ignição sob carga, admissão, MAP/MAF.
- **Não pode:** transformar essa correlação em diagnóstico mecânico definitivo sem testes físicos.

---

## 4. O que NÃO pode ser concluído apenas com OBD

- Compressão ou pressão de cilindro (baixa compressão).
- Leak-down: anéis, válvulas, junta de cabeçote, bloco/cabeçote trincado.
- Pulso exato do injetor, vazão, pulverização ou obstrução.
- Dwell/tempo de carga da bobina e energia de faísca por cilindro.
- Knock/detonicação por cilindro (não há PID Mode 01 para isso; contadores Mode 06 não estão implementados).
- Eficiência real do catalisador (sem Mode 06; O2 traseiro dá apenas indício limitado).
- Posição de EGR, VVT, EVAP purge e comandos específicos do fabricante.
- Fuel trim por cilindro (PIDs Mode 01 trazem banco, não cilindro).
- Lambda/AFR exato com sensor de banda estreita.
- Diagnóstico de "cilindro fraco" por compressão; o máximo é "cilindro com misfire reportado".

---

## 5. Como tratar veículos com menos sensores

| Sensor ausente | O que o app faz | O que NÃO deve ser assumido |
|---|---|---|
| MAF | Marca "Não suportado"; usa MAP/carga/rotação se disponíveis | Não é defeito: muitos carros flex usam speed-density |
| MAP | Desliga teste MAP e inferências que dependem dele | Não assumir 0 kPa nem "MAP travado" |
| O2 | Desliga correlação rico/pobre e catalisador | Não assumir 0 V como mistura pobre real |
| STFT/LTFT | Desliga diagnóstico de fuel trim | Não assumir 0% = mistura perfeita |
| Pressão de combustível | Remove esse ramo da árvore de decisão | Não assumir 300 kPa |
| IAT/ambiente | Remove correlações térmicas | Não inventar 25 °C |
| Temp. óleo/catalisador/torque | Marca "Não suportado" e ignora checagens | Não usar 0 como valor normal |
| BARO | Interpreta MAP com menos referência | Não tratar MAP absoluto como equivalente a vácuo relativo sem BARO |

**Regra:** se faltam dados para uma conclusão, o app deve dizer explicitamente **"dados insuficientes para esta análise"**, em vez de gerar um resultado com valor zero.

---

## 6. Níveis de confiança sugeridos

- **Alto:** DTC P030x, RPM, temp. do motor, tensão, velocidade, carga e fuel trim quando confirmados.
- **Médio:** mistura cruzada (STFT + O2 + MAP + pressão), piora frio/quente/carga.
- **Baixo / indireto:** deslizamento de embreagem, consumo estimado, eficiência de catalisador por O2 traseiro.
- **Nulo para compressão:** nenhum dado OBD padrão atual prova baixa compressão.

---

## 7. Fluxo recomendado para o caso atual (suspeita de baixa pressão em um cilindro)

1. Conectar OBD e confirmar DTCs P030x.
2. Capturar snapshots: frio/parado, quente/parado, movimento/carga com o sintoma.
3. Ver se o cilindro apontado muda com temperatura/carga.
4. Teste rápido de ignição: trocar bobina/vela com outro cilindro; se a falha acompanhar, é ignição.
5. Verificar injetor/pulso/conector e vazamento de admissão.
6. Teste de compressão em **todos** os cilindros, motor quente, borboleta aberta, bateria carregada.
7. Se algum estiver baixo: leak-down para separar anéis, válvulas, junta ou cabeçote.

Conclusão: o app pode **priorizar e contextualizar** o cilindro suspeito; a **confirmação da baixa pressão é mecânica**, não OBD.

---

## 8. Copiloto local (IA embarcada, sem API)

- `gerarContextoIA()` produz um contexto estruturado com **somente leituras confirmadas** (`supported` + valor real). Sensores `unsupported` aparecem apenas na lista `capacidades.naoSuportados` e **nunca** em `leituras`. O valor `0` é preservado quando o sensor existe (ex.: velocidade 0 com carro parado).
- `interpretarContextoIA()` converte esse contexto em hipóteses ordenadas por confiança, testes sugeridos, pontos de atenção e uma lista explícita de **dados insuficientes** para cada ramo não avaliado.
- O painel `#diag-copiloto` mostra esse resultado no Diagnóstico, com o lembrete obrigatório de que OBD não mede compressão.
- Os botões **Copiar contexto (JSON)** e **Copiar relatório** exportam os dados já filtrados — base segura para uma futura IA na nuvem via proxy, sem precisar reimplementar a filtragem e sem expor chave de API no GitHub Pages.
- Validação automatizada cobre: sensor ausente não virar 0, `0` real preservado, gating de MIL/qtdDTCs, geração de hipótese por P030x, sugestão de compressão/leak-down e comportamento com nenhum sensor confirmado.

---

## 9. Informacoes do usuario + historico + feedback (copiloto local v2)

- O painel do copiloto agora tem campos para o usuario informar **sintoma, condicao (frio/quente/movimento), momento, combustivel, detalhes e testes ja realizados**. Esses dados ficam salvos por veiculo (`car_v{id}_diag_observacoes`) e sao incluidos no contexto da IA.
- O contexto tambem traz um **resumo estatistico do historico recente de leituras** (min, max, media, ultimo e desvio por sensor, ignorando `null` e sensores nao suportados), os **snapshots** frio/quente/carga, as **anomalias persistentes** e os **DTCs**.
- As regras cruzam o relato com os dados: se o usuario diz que o sintoma e no frio e os snapshots mostram maior instabilidade no frio, o app reforca esse ponto. Relato de perda de potencia e cruzado com torque; relato de consumo, com trims/consumo da ECU. Barulhos sao explicitamente marcados como nao medidos pelo OBD.
- Relatos tem **peso menor** que DTC confirmado e leitura real; isso fica visivel no painel e no relatorio exportado.
- Ha um canal de **feedback para aprimoramento**: avaliacao (ajudou/parcial/nao ajudou), texto do que faltou ou sugestao de nova regra, e exportacao JSON por veiculo (`car_v{id}_diag_feedback`). O contexto exportado ja contem observacoes, feedback e capacidades do veiculo — base para evoluir as regras sem precisar coletar dados zerados.
- O historico de anomalias foi ajustado para registrar velocidade/RPM como `null` quando o sensor nao esta confirmado, e mostrar `N/D` na UI em vez de `0`.
