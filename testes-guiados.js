// =============================================
// testes-guiados.js — Testes passo a passo com veredito
// =============================================
const TESTES_GUIADOS = {
    bateria: {
        titulo: 'Bateria e alternador', icone: 'fa-car-battery',
        descricao: 'Repouso, queda na partida e carga com motor ligado.',
        passos: [
            { instrucao: 'Com o motor DESLIGADO e a chave ligada, toque em Medir. Desligue farol e som.', sensor: 'tensaoBateria', unidade: 'V', segundos: 3, chave: 'repouso' },
            { instrucao: 'Agora dê a partida no motor e toque em Medir logo em seguida (capturamos a menor tensão).', sensor: 'tensaoBateria', unidade: 'V', segundos: 4, chave: 'partida', minimo: true },
            { instrucao: 'Motor ligado em marcha lenta: ligue farol alto, ar-condicionado e desembaçador, e toque em Medir.', sensor: 'tensaoBateria', unidade: 'V', segundos: 4, chave: 'carga' }
        ],
        veredito: (r) => {
            const achados = [];
            if (r.repouso < 12.2) achados.push(['alerta', `Bateria fraca em repouso (${r.repouso.toFixed(1)}V; saudável ≈12,6V).`]);
            else achados.push(['ok', `Repouso saudável (${r.repouso.toFixed(1)}V).`]);
            if (r.partida < 9.5) achados.push(['alerta', `Queda forte na partida (${r.partida.toFixed(1)}V) — bateria no fim da vida ou bornes com mau contato.`]);
            else achados.push(['ok', `Partida normal (mínimo ${r.partida.toFixed(1)}V).`]);
            if (r.carga < 13.2) achados.push(['alerta', `Carga baixa sob demanda (${r.carga.toFixed(1)}V; esperado 13,8–14,8V) — alternador, regulador ou correia.`]);
            else if (r.carga > 15.0) achados.push(['alerta', `Carga alta (${r.carga.toFixed(1)}V) — regulador pode estar sobrecarregando a bateria.`]);
            else achados.push(['ok', `Alternador carregando bem (${r.carga.toFixed(1)}V sob demanda).`]);
            return achados;
        }
    },
    map: {
        titulo: 'Vácuo e sensor MAP', icone: 'fa-gauge',
        descricao: 'Compara a pressão do coletor desligado, em marcha lenta e acelerando.',
        passos: [
            { instrucao: 'Motor DESLIGADO, chave ligada: toque em Medir (pressão atmosférica).', sensor: 'pressaoMAP', unidade: 'kPa', segundos: 3, chave: 'desligado' },
            { instrucao: 'Ligue o motor e deixe em marcha lenta, sem acelerar: toque em Medir.', sensor: 'pressaoMAP', unidade: 'kPa', segundos: 4, chave: 'lenta' },
            { instrucao: 'Acelere e segure perto de 2.500 rpm (carro parado, freio de mão): toque em Medir.', sensor: 'pressaoMAP', unidade: 'kPa', segundos: 4, chave: 'acelerado' }
        ],
        veredito: (r, ctx) => {
            const queda = r.desligado - r.lenta;
            const achados = [];
            const c = ctx || ((typeof contextoVeiculoDiagnostico === 'function') ? contextoVeiculoDiagnostico() : {});
            if (c.diesel) {
                // Diesel não tem borboleta/vácuo: MAP na lenta perto do
                // atmosférico é o normal — o teste de queda não reprova.
                achados.push(['ok', `Diesel: sem vácuo de admissão, MAP em marcha lenta (${r.lenta.toFixed(0)} kPa) perto do atmosférico é o esperado; teste de queda não se aplica.`]);
                if (r.acelerado > r.lenta + 5) achados.push(['ok', `MAP subiu ao acelerar (${r.lenta.toFixed(0)} → ${r.acelerado.toFixed(0)} kPa): sensor e boost respondendo.`]);
                else achados.push(['info', 'MAP pouco subiu acelerando parado: sem carga o boost pode não pressurizar — resultado indeterminado, não reprova. Teste rodando sob carga.']);
                return achados;
            }
            if (queda < 15) achados.push(['alerta', `Vácuo quase não se forma (queda de ${queda.toFixed(0)} kPa) — vazamento grande na admissão ou sensor MAP travado.`]);
            else if (queda < 30) achados.push(['alerta', `Vácuo parcial (queda de ${queda.toFixed(0)} kPa) — possível vazamento pequeno, mangueiras ou junta do coletor.`]);
            else achados.push(['ok', `Vácuo de marcha lenta saudável (queda de ${queda.toFixed(0)} kPa).`]);
            if (Math.abs(r.acelerado - r.lenta) < 5) achados.push(['alerta', 'MAP quase não reagiu à aceleração — sensor pode estar lento/travado.']);
            else if (c.turbo && r.acelerado > r.desligado) achados.push(['ok', `MAP passou do atmosférico ao acelerar (${r.acelerado.toFixed(0)} kPa): boost do turbo, comportamento normal.`]);
            else achados.push(['ok', 'MAP reage à aceleração normalmente.']);
            return achados;
        }
    },
    mistura: {
        titulo: 'Mistura em duas rotações', icone: 'fa-flask',
        descricao: 'Fuel trim na lenta x acelerado separa vazamento de ar de problema de combustível.',
        passos: [
            { instrucao: 'Motor QUENTE (acima de 80°C), marcha lenta, sem acelerar: toque em Medir.', sensor: 'fuelTrimSTFT', unidade: '%', segundos: 5, chave: 'lenta' },
            { instrucao: 'Acelere e segure perto de 2.500 rpm por alguns segundos: toque em Medir.', sensor: 'fuelTrimSTFT', unidade: '%', segundos: 5, chave: 'acelerado' }
        ],
        veredito: (r) => {
            const achados = [];
            const lentaAlta = Math.abs(r.lenta) >= 10, acelAlta = Math.abs(r.acelerado) >= 10;
            if (!lentaAlta && !acelAlta) achados.push(['ok', `Correção de mistura dentro da faixa nas duas rotações (lenta ${r.lenta.toFixed(1)}%, 2.500 rpm ${r.acelerado.toFixed(1)}%).`]);
            else if (lentaAlta && !acelAlta) achados.push(['alerta', 'Desvio só em marcha lenta — padrão clássico de vazamento de ar/vácuo (o efeito dilui ao acelerar). Verifique mangueiras e junta do coletor.']);
            else if (lentaAlta && acelAlta) achados.push(['alerta', 'Desvio nas duas rotações — mais provável combustível, pressão da bomba, bicos ou sensor (MAP/O₂) do que vazamento.']);
            else achados.push(['alerta', 'Desvio aparece ao acelerar — investigue alimentação de combustível sob demanda e sensor MAP/MAF.']);
            return achados;
        }
    }
};
let _testeAtual = null;
function renderizarTestesGuiados() {
    const el = document.getElementById('diag-testes-guiados');
    if (!el) return;
    if (_testeAtual) return; // nao reconstruir durante o teste
    el.innerHTML = `<div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:14px;">
        <div style="font-size:11px;font-weight:900;color:#e2e8f0;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;"><i class="fas fa-vial"></i> Testes guiados</div>
        <div style="font-size:10px;color:#94a3b8;margin-bottom:10px;">O app instrui, mede com o scanner e dá o veredito. Conecte o OBD antes de começar.</div>
        ${Object.entries(TESTES_GUIADOS).map(([id, t]) => `
            <button onclick="iniciarTesteGuiado('${id}')" style="display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:rgba(0,242,255,0.05);border:1px solid rgba(0,242,255,0.15);border-radius:10px;padding:12px;margin-bottom:8px;cursor:pointer;color:#e2e8f0;">
                <i class="fas ${t.icone}" style="color:var(--accent);font-size:16px;"></i>
                <span><strong style="font-size:12px;">${t.titulo}</strong><br><span style="font-size:10px;color:#94a3b8;">${t.descricao}</span></span>
            </button>`).join('')}
    </div>`;
}
function iniciarTesteGuiado(id) {
    _testeAtual = { id, passo: 0, resultados: {}, medindo: false };
    _renderPassoTeste();
}
function cancelarTesteGuiado() { _testeAtual = null; renderizarTestesGuiados(); }
function _renderPassoTeste(mensagem) {
    const el = document.getElementById('diag-testes-guiados');
    if (!el || !_testeAtual) return;
    const t = TESTES_GUIADOS[_testeAtual.id];
    const p = t.passos[_testeAtual.passo];
    el.innerHTML = `<div style="background:rgba(255,255,255,0.03);border:1px solid rgba(0,242,255,0.25);border-radius:12px;padding:14px;">
        <div style="font-size:11px;font-weight:900;color:#e2e8f0;text-transform:uppercase;margin-bottom:4px;"><i class="fas ${t.icone}"></i> ${t.titulo}</div>
        <div style="font-size:10px;color:#94a3b8;margin-bottom:10px;">Passo ${_testeAtual.passo + 1} de ${t.passos.length}</div>
        <div style="font-size:12px;color:#e2e8f0;margin-bottom:12px;">${p.instrucao}</div>
        ${mensagem ? `<div style="font-size:11px;color:#fbbf24;margin-bottom:10px;">${mensagem}</div>` : ''}
        <div id="teste-valor-ao-vivo" style="font-size:11px;color:#94a3b8;margin-bottom:12px;"></div>
        <div style="display:flex;gap:8px;">
            <button onclick="medirPassoTeste()" style="flex:1;background:var(--accent);color:#06202b;border:none;border-radius:8px;padding:12px;font-weight:800;cursor:pointer;">Medir</button>
            <button onclick="cancelarTesteGuiado()" style="background:#334155;color:#e2e8f0;border:none;border-radius:8px;padding:12px;cursor:pointer;">Cancelar</button>
        </div>
    </div>`;
    _atualizarValorAoVivo();
}
function _atualizarValorAoVivo() {
    const alvo = document.getElementById('teste-valor-ao-vivo');
    if (!alvo || !_testeAtual) return;
    const p = TESTES_GUIADOS[_testeAtual.id].passos[_testeAtual.passo];
    const v = (typeof getSensorValue === 'function') ? getSensorValue(p.sensor) : null;
    alvo.textContent = (v === null || v === undefined)
        ? 'Aguardando leitura do scanner… (conecte o OBD)'
        : `Valor atual: ${Number(v).toFixed(1)} ${p.unidade}`;
    if (_testeAtual) setTimeout(_atualizarValorAoVivo, 700);
}
function medirPassoTeste() {
    if (!_testeAtual || _testeAtual.medindo) return;
    const t = TESTES_GUIADOS[_testeAtual.id];
    const p = t.passos[_testeAtual.passo];
    _testeAtual.medindo = true;
    const amostras = [];
    const inicio = Date.now();
    const meuTeste = _testeAtual;
    const coletar = () => {
        if (_testeAtual !== meuTeste) return; // cancelado/trocado
        const v = (typeof getSensorValue === 'function') ? getSensorValue(p.sensor) : null;
        if (v !== null && v !== undefined && !Number.isNaN(v)) amostras.push(v);
        if (Date.now() - inicio < p.segundos * 1000) { setTimeout(coletar, 400); return; }
        _testeAtual.medindo = false;
        if (amostras.length < 2) { _renderPassoTeste('Não recebi leituras suficientes do scanner. Confira a conexão e tente de novo.'); return; }
        const valor = p.minimo ? Math.min.apply(null, amostras)
            : amostras.reduce((a, b) => a + b, 0) / amostras.length;
        _testeAtual.resultados[p.chave] = valor;
        _testeAtual.passo++;
        if (_testeAtual.passo < t.passos.length) _renderPassoTeste();
        else _renderVereditoTeste();
    };
    coletar();
}
function _renderVereditoTeste() {
    const el = document.getElementById('diag-testes-guiados');
    const t = TESTES_GUIADOS[_testeAtual.id];
    const achados = t.veredito(_testeAtual.resultados);
    const reprovou = achados.some(a => a[0] === 'alerta');
    if (typeof AGXLogger !== 'undefined') AGXLogger.log('TESTE_GUIADO', t.titulo + ': ' + (reprovou ? 'atencao' : 'ok'), _testeAtual.resultados);
    el.innerHTML = `<div style="background:rgba(255,255,255,0.03);border:1px solid ${reprovou ? 'var(--warning)' : 'var(--success)'};border-radius:12px;padding:14px;">
        <div style="font-size:11px;font-weight:900;color:#e2e8f0;text-transform:uppercase;margin-bottom:10px;"><i class="fas ${t.icone}"></i> ${t.titulo} — ${reprovou ? '⚠ atenção' : '✓ aprovado'}</div>
        ${achados.map(a => `<div style="font-size:11px;color:${a[0] === 'ok' ? '#cbd5e1' : a[0] === 'info' ? '#93c5fd' : '#fde68a'};padding:3px 0;">${a[0] === 'ok' ? '✓' : a[0] === 'info' ? 'ℹ' : '⚠'} ${a[1]}</div>`).join('')}
        <div style="font-size:9px;color:#94a3b8;margin-top:8px;">Resultado de triagem com scanner genérico; confirmação de peça exige teste físico/oficina.</div>
        <button onclick="cancelarTesteGuiado()" style="width:100%;margin-top:12px;background:#334155;color:#e2e8f0;border:none;border-radius:8px;padding:12px;cursor:pointer;font-weight:700;">Voltar aos testes</button>
    </div>`;
    _testeAtual = null;
}
