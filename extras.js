// =============================================
// extras.js — Relatório p/ mecânico, documentos, custo total, tendência
// =============================================
function _chaveExtras(nome) {
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    return 'agx_' + nome + '_' + (v ? v.id : 'sem-veiculo');
}
function _lerExtras(nome, padrao) {
    try { const r = localStorage.getItem(_chaveExtras(nome)); return r ? JSON.parse(r) : padrao; } catch (e) { return padrao; }
}
function _gravarExtras(nome, valor) {
    try { localStorage.setItem(_chaveExtras(nome), JSON.stringify(valor)); } catch (e) {}
    if (typeof marcarDadosAlterados === 'function') marcarDadosAlterados();
}
// --- Relatório para o mecânico (texto compartilhável) ---
function gerarRelatorioMecanico() {
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    const linhas = ['RELATÓRIO DO VEÍCULO — AutoGestao X', 'Gerado em ' + new Date().toLocaleString('pt-BR'), ''];
    if (v) linhas.push(`Veículo: ${v.marca || ''} ${v.modelo || ''} ${v.ano || ''}`.trim(),
        `KM atual: ${(parseInt(v.km) || 0).toLocaleString('pt-BR')}`,
        v.fipe && v.fipe.valor ? `Valor FIPE: ${v.fipe.valor} (${v.fipe.mesReferencia || ''})` : '');
    const r = window.__readiness;
    if (r && r.total) {
        linhas.push('', `Autotestes da ECU (readiness): ${r.total - r.incompletos}/${r.total} completos`);
        r.itens.filter(i => !i.completo).forEach(i => linhas.push('  ⏳ pendente: ' + i.nome));
    }
    if (typeof gerarRelatorioCopilotoTexto === 'function') {
        linhas.push('', gerarRelatorioCopilotoTexto());
    }
    linhas.push('', 'Relatório de triagem gerado por scanner OBD genérico; não substitui diagnóstico de oficina.');
    return linhas.filter(l => l !== null && l !== undefined).join('\n');
}
async function compartilharRelatorioMecanico() {
    const texto = gerarRelatorioMecanico();
    if (navigator.share) {
        try { await navigator.share({ title: 'Relatório do veículo', text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(texto); showToast('Relatório copiado. Cole no WhatsApp do mecânico.', 'success'); }
    catch (e) { showToast('Não consegui copiar o relatório.', 'error'); }
}
// --- Documentos e prazos ---
const TIPOS_DOCUMENTO = ['IPVA', 'Licenciamento', 'Seguro', 'Revisão concessionária', 'Troca de óleo (data)', 'Outro'];
function adicionarDocumento() {
    const tipo = document.getElementById('doc-tipo').value;
    const data = document.getElementById('doc-data').value;
    if (!data) { showToast('Informe a data de vencimento.', 'error'); return; }
    const docs = _lerExtras('documentos', []);
    docs.push({ id: Date.now().toString(36), tipo, vencimento: data });
    _gravarExtras('documentos', docs);
    renderizarDocumentos();
    showToast(tipo + ' adicionado.', 'success');
}
function excluirDocumento(id) {
    _gravarExtras('documentos', _lerExtras('documentos', []).filter(d => d.id !== id));
    renderizarDocumentos();
}
function renderizarDocumentos() {
    const el = document.getElementById('perfil-documentos');
    if (!el) return;
    const docs = _lerExtras('documentos', []).slice().sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const linhas = docs.map(d => {
        const venc = new Date(d.vencimento + 'T12:00:00');
        const dias = Math.round((venc - hoje) / 86400000);
        const cor = dias < 0 ? 'var(--danger)' : dias <= 30 ? 'var(--warning)' : 'var(--success)';
        const rotulo = dias < 0 ? `vencido há ${-dias} dia(s)` : dias === 0 ? 'vence hoje' : `vence em ${dias} dia(s)`;
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.04);">
            <span style="font-size:12px;color:#e2e8f0;">${d.tipo}<br><span style="font-size:10px;color:${cor};font-weight:700;">${venc.toLocaleDateString('pt-BR')} · ${rotulo}</span></span>
            <button onclick="excluirDocumento('${d.id}')" style="background:none;border:none;color:#64748b;cursor:pointer;" title="Excluir"><i class="fas fa-trash-alt"></i></button></div>`;
    }).join('');
    el.innerHTML = `<div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;"><i class="fas fa-file-alt"></i> Documentos e prazos</div>
        ${linhas || '<div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">Nenhum prazo cadastrado. Adicione IPVA, licenciamento, seguro…</div>'}
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-top:10px;">
            <select id="doc-tipo" style="padding:8px;border-radius:8px;">${TIPOS_DOCUMENTO.map(t => `<option>${t}</option>`).join('')}</select>
            <input type="date" id="doc-data" style="padding:8px;border-radius:8px;">
            <button onclick="adicionarDocumento()" style="background:var(--accent);color:#06202b;border:none;border-radius:8px;padding:8px 14px;font-weight:800;cursor:pointer;">+</button>
        </div>`;
}
// --- Custo total ---
function renderizarCustoTotal() {
    const el = document.getElementById('perfil-custo');
    if (!el) return;
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    if (!v) { el.innerHTML = ''; return; }
    let abastecimentos = [], manutencoes = [];
    try { abastecimentos = JSON.parse(localStorage.getItem(chaveV('abastecimentos')) || '[]'); } catch (e) {}
    try { manutencoes = JSON.parse(localStorage.getItem(chaveV('maint_records')) || '[]'); } catch (e) {}
    const soma = (arr, campos) => arr.reduce((s, x) => s + (parseFloat(campos.map(c => x[c]).find(c => c !== undefined)) || 0), 0);
    const totalComb = soma(abastecimentos, ['valorTotal', 'valor', 'custo']);
    const totalManut = soma(manutencoes, ['custo', 'valor']);
    const total = totalComb + totalManut;
    const km = parseInt(v.km) || 0;
    const fmtR = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    el.innerHTML = `<div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;"><i class="fas fa-wallet"></i> Custo registrado do carro</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;">
            <div><div style="font-size:1rem;font-weight:800;color:#fff;">${fmtR(totalComb)}</div><div style="font-size:9px;color:#94a3b8;">combustível (${abastecimentos.length})</div></div>
            <div><div style="font-size:1rem;font-weight:800;color:#fff;">${fmtR(totalManut)}</div><div style="font-size:9px;color:#94a3b8;">manutenção (${manutencoes.length})</div></div>
            <div><div style="font-size:1rem;font-weight:800;color:var(--success);">${fmtR(total)}</div><div style="font-size:9px;color:#94a3b8;">total registrado</div></div>
        </div>
        ${total > 0 && km > 0 ? `<div style="font-size:10px;color:#94a3b8;margin-top:8px;text-align:center;">Equivale a ${fmtR(total / km)} por km rodado (sobre o KM total do painel).</div>` : '<div style="font-size:10px;color:#94a3b8;margin-top:8px;">Registre abastecimentos e manutenções para ver o custo real.</div>'}`;
}
// --- Tendência de saúde (snapshots mensais) ---
function registrarSnapshotSaude() {
    const volt = (typeof getSensorValue === 'function') ? getSensorValue('tensaoBateria') : null;
    const rpm = (typeof getSensorValue === 'function') ? getSensorValue('rpm') : null;
    if (volt === null || volt === undefined || !rpm || rpm < 500) return;
    const snaps = _lerExtras('saude_mensal', []);
    const mes = new Date().toISOString().slice(0, 7);
    if (snaps.some(s => s.mes === mes)) return;
    snaps.push({ mes, tensaoCarga: Number(volt.toFixed(2)) });
    _gravarExtras('saude_mensal', snaps.slice(-24));
}
function renderizarTendenciaSaude() {
    const el = document.getElementById('perfil-saude-tendencia');
    if (!el) return;
    const snaps = _lerExtras('saude_mensal', []);
    if (snaps.length < 2) { el.innerHTML = ''; return; }
    const primeiro = snaps[0], ultimo = snaps[snaps.length - 1];
    const delta = ultimo.tensaoCarga - primeiro.tensaoCarga;
    el.innerHTML = `<div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;"><i class="fas fa-heartbeat"></i> Tendência da carga</div>
        <div style="font-size:11px;color:#cbd5e1;">Tensão de carga: ${primeiro.tensaoCarga.toFixed(1)}V (${primeiro.mes}) → ${ultimo.tensaoCarga.toFixed(1)}V (${ultimo.mes})${delta <= -0.4 ? ' <span style="color:#fbbf24;font-weight:700;">— queda consistente, verifique bateria/alternador.</span>' : ' — estável.'}</div>`;
}
function renderizarExtrasPerfil() {
    renderizarDocumentos();
    renderizarCustoTotal();
    renderizarTendenciaSaude();
}
