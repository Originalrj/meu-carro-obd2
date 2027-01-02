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
// Calendario SP (publico, pelo final da placa): IPVA vence em janeiro,
// dia conforme o final; licenciamento no fim do mes conforme o final.
// Faixas de prefixo de placa por UF: tabela publica (Wikipedia/Sinesp,
// coletada jan/2025, CC BY-SA 4.0 via projeto veiculosbr).
const FAIXAS_PLACA_UF = [
    ['AAA','BEZ','PR'],
    ['BFA','GKI','SP'],
    ['GKJ','HOK','MG'],
    ['HOL','HQE','MA'],
    ['HQF','HTW','MS'],
    ['HTX','HZA','CE'],
    ['HZB','IAP','SE'],
    ['IAQ','JDO','RS'],
    ['JDP','JKR','DF'],
    ['JKS','JSZ','BA'],
    ['JTA','JWE','PA'],
    ['JWF','JXY','AM'],
    ['JXZ','KAU','MT'],
    ['KAV','KFC','GO'],
    ['KFD','KME','PE'],
    ['KMF','LVE','RJ'],
    ['LVF','LWQ','PI'],
    ['LWR','MMM','SC'],
    ['MMN','MOW','PB'],
    ['MOX','MTZ','ES'],
    ['MUA','MVK','AL'],
    ['MVL','MXG','TO'],
    ['MXH','MZM','RN'],
    ['MZN','NAG','AC'],
    ['NAH','NBA','RR'],
    ['NBB','NEH','RO'],
    ['NEI','NFB','AP'],
    ['NFC','NGZ','GO'],
    ['NHA','NHT','MA'],
    ['NHU','NIX','PI'],
    ['NIY','NJW','MT'],
    ['NJX','NLU','GO'],
    ['NLV','NMO','AL'],
    ['NMP','NNI','MA'],
    ['NNJ','NOH','RN'],
    ['NOI','NPB','AM'],
    ['NPC','NPQ','MT'],
    ['NPR','NQK','PB'],
    ['NQL','NRE','CE'],
    ['NRF','NSD','MS'],
    ['NSE','NTC','PA'],
    ['NTD','NTW','BA'],
    ['NTX','NUG','MT'],
    ['NUH','NUL','RR'],
    ['NUM','NVF','CE'],
    ['NVG','NVN','SE'],
    ['NVO','NWR','GO'],
    ['NWS','NXQ','MA'],
    ['NXR','NXT','AC'],
    ['NXU','NXW','PE'],
    ['NXX','NYG','MG'],
    ['NYH','NZZ','BA'],
    ['OAA','OAO','AM'],
    ['OAP','OBS','MT'],
    ['OBT','OCA','PA'],
    ['OCB','OCU','CE'],
    ['OCV','ODT','ES'],
    ['ODU','OEI','PI'],
    ['OEJ','OES','SE'],
    ['OET','OFH','PB'],
    ['OFI','OFW','PA'],
    ['OFX','OGG','PB'],
    ['OGH','OHA','GO'],
    ['OHB','OHK','AL'],
    ['OHL','OHW','RO'],
    ['OHX','OIQ','CE'],
    ['OIR','OJQ','MA'],
    ['OJR','OKC','RN'],
    ['OKD','OKH','SC'],
    ['OKI','OLG','BA'],
    ['OLH','OLN','TO'],
    ['OLO','OMH','MG'],
    ['OMI','OOF','GO'],
    ['OOG','OOU','MS'],
    ['OOV','ORC','MG'],
    ['ORD','ORM','AL'],
    ['ORN','OSV','CE'],
    ['OSW','OTZ','PA'],
    ['OUA','OUE','PI'],
    ['OUF','OVD','BA'],
    ['OVE','OVF','ES'],
    ['OVG','OVG','AC'],
    ['OVH','OVL','ES'],
    ['OVM','OVV','DF'],
    ['OVW','OVY','PI'],
    ['OVZ','OWG','RN'],
    ['OWH','OXK','MG'],
    ['OXL','OXL','RO'],
    ['OXM','OXM','AM'],
    ['OXN','OXN','AL'],
    ['OXO','OXO','PB'],
    ['OXP','OXP','AC'],
    ['OXQ','OXZ','MA'],
    ['OYA','OYC','TO'],
    ['OYD','OYK','ES'],
    ['OYL','OYZ','PE'],
    ['OZA','OZA','CE'],
    ['OZB','OZB','SE'],
    ['OZC','OZV','BA'],
    ['OZW','PBZ','DF'],
    ['PCA','PED','PE'],
    ['PEE','PFQ','PE'],
    ['PFR','PGK','PE'],
    ['PGL','PGU','PE'],
    ['PGV','PGZ','PE'],
    ['PHA','PHZ','AM'],
    ['PIA','PIZ','PI'],
    ['PJA','PLZ','BA'],
    ['PMA','POZ','CE'],
    ['PPA','PPZ','ES'],
    ['PQA','PRZ','GO'],
    ['PSA','PTZ','MA'],
    ['PUA','PZZ','MG'],
    ['QAA','QAZ','MS'],
    ['QBA','QCZ','MT'],
    ['QDA','QEZ','PA'],
    ['QFA','QFZ','PB'],
    ['QGA','QGZ','RN'],
    ['QHA','QJZ','SC'],
    ['QKA','QKM','TO'],
    ['QKN','QKZ','SE'],
    ['QLA','QLM','AL'],
    ['QLN','QLT','AP'],
    ['QLU','QLZ','AC'],
    ['QMA','QMP','SE'],
    ['QMQ','QQZ','MG'],
    ['QRA','QRA','RO'],
    ['QRB','QRM','ES'],
    ['QRN','QRZ','PI'],
    ['QSA','QSM','PB'],
    ['QTA','QTJ','RO'],
    ['QTK','QTM','SC'],
    ['QTN','QTS','GO'],
    ['QTT','QTT','AL'],
    ['QTU','QTZ','BA'],
    ['QUA','QUZ','MG'],
    ['QVA','QVZ','PA'],
    ['QWA','QWF','TO'],
    ['QWG','QWL','AL'],
    ['QWM','QWQ','AC'],
    ['QWR','QXZ','MG'],
    ['QYA','QYZ','PE'],
    ['QZA','QZZ','AM'],
    ['RAA','RAJ','SC'],
    ['RAK','RAZ','MT'],
    ['RBA','RBJ','ES'],
    ['RBK','RCN','GO'],
    ['RCO','RDR','BA'],
    ['RDS','REB','SC'],
    ['REC','REV','DF'],
    ['REW','REZ','MS'],
    ['RFA','RGD','MG'],
    ['RGE','RGM','RN'],
    ['RGN','RGN','RN'],
    ['RGO','RGU','AL'],
    ['RGV','RGZ','AL'],
    ['RHA','RHZ','PR'],
    ['RIA','RIL','CE'],
    ['RIM','RIN','TO'],
    ['RIO','RIO','RJ'],
    ['RIP','RKV','RJ'],
    ['RKW','RLP','SC'],
    ['RLQ','RLZ','PB'],
    ['RMA','RMC','TO'],
    ['RMD','RNZ','MG'],
    ['ROA','ROZ','MA'],
    ['RPA','RPZ','BA'],
    ['RQA','RQL','RN'],
    ['RQM','RQV','ES'],
    ['RQW','RRH','SE'],
    ['RRI','RRZ','MT'],
    ['RSA','RSF','TO'],
    ['RSG','RST','PI'],
    ['RSU','RSZ','RO'],
    ['RTA','RVZ','MG'],
    ['RWA','RWJ','MS'],
    ['RWK','RXJ','PA'],
    ['RXK','RYZ','SC'],
    ['RZA','RZD','RR'],
    ['RZE','RZZ','PE'],
    ['SAA','SAJ','AL'],
    ['SAK','SAM','AP'],
    ['SAN','SAU','CE'],
    ['SAV','SAV','SP'],
    ['SAV','SAV','CE'],
    ['SAW','SBV','CE'],
    ['SBW','SDO','GO'],
    ['SDP','SFO','PR'],
    ['SFP','SGM','ES'],
    ['SGN','SGZ','DF'],
    ['SHA','SHA','AC'],
    ['SHB','SJI','MG'],
    ['SJJ','SKT','BA'],
    ['SKU','SLF','PB'],
    ['SLG','SLL','RO'],
    ['SLM','SLV','PI'],
    ['SLW','SML','MS'],
    ['SMM','SNJ','MA'],
    ['SNK','SPB','PE'],
    ['SPC','SQP','MT'],
    ['SQQ','SQU','AC'],
    ['SQV','SSE','RJ'],
    ['SSF','SSQ','DF'],
    ['SSR','SWZ','SP'],
    ['SXA','SXZ','SC'],
    ['SYA','SYZ','MG'],
    ['SZA','SZZ','PA'],
    ['TAA','TAH','AM'],
    ['TAI','TBZ','PR'],
    ['TCA','TEZ','MG'],
    ['TFA','TGN','GO'],
    ['TGO','TGQ','AP'],
    ['TGR','THH','BA'],
    ['THI','THM','RO'],
    ['THN','TIN','CE'],
    ['TIO','TMJ','SP'],
    ['TMK','TNG','BA'],
    ['TNH','TNT','AL'],
    ['TNU','TOD','SE'],
    ['TOE','TOS','ES'],
    ['TOT','TPH','PB'],
    ['TPI','TQE','SC'],
    ['TQO','TRW','RS'],
    ['TRX','TSO','AM'],
    ['TSP','TSZ','RN'],
    ['TTA','TUX','RJ'],
    ['TUY','TUZ','DF'],
    ['TVA','TVD','TO'],
    ['TVK','TVK','DF'],
    ['TVL','TWK','PA'],
    ['TWY','UAH','MG'],
    ['UAI','UAI','MG'],
    ['UAJ','UAR','RO'],
    ['UAS','UCZ','PR'],
    ['UDA','UGV','SP'],
    ['UHJ','UII','PE'],
    ['UIV','UJL','DF'],
    ['UJM','UJZ','MA'],
    ['UKF','UKN','PI'],
    ['UKO','UKQ','AP']
];
function ufDaPlaca(placa) {
    const prefixo = String(placa || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    if (prefixo.length < 3) return null;
    const faixa = FAIXAS_PLACA_UF.find(([ini, fim]) => prefixo >= ini && prefixo <= fim);
    return faixa ? faixa[2] : null;
}
// Calendarios IPVA/licenciamento por UF e final de placa (1..9,0),
// conferidos em fontes oficiais (Sefaz/Detran) em jan/2027, exercicios
// 2026/2027 conforme o estado. Datas variam por ano: confirmar no Detran.
const CALENDARIOS_ANO = 2027; // ano-base da tabela abaixo
const CALENDARIOS_UF = {
    SP: { ipva: [[1,12],[1,13],[1,14],[1,15],[1,16],[1,19],[1,20],[1,21],[1,22],[1,23]], lic: [[7,31],[7,31],[8,31],[8,31],[9,30],[9,30],[10,31],[10,31],[11,30],[12,31]] },
    RJ: { ipva: [[1,21],[1,22],[1,26],[1,27],[1,28],[1,29],[2,1],[2,2],[2,3],[1,19]], lic: [[7,31],[7,31],[8,31],[8,31],[8,31],[9,30],[9,30],[9,30],[9,30],[7,31]] },
    MG: { ipva: [[2,15],[2,15],[2,16],[2,16],[2,17],[2,17],[2,18],[2,18],[2,19],[2,19]], lic: [[8,31],[8,31],[8,31],[9,30],[9,30],[9,30],[10,31],[10,31],[10,31],[10,31]] },
    PR: { ipva: [[1,12],[1,12],[1,13],[1,13],[1,14],[1,14],[1,15],[1,15],[1,18],[1,18]], lic: [[8,13],[8,27],[9,9],[9,17],[9,28],[10,8],[10,20],[10,29],[11,12],[11,26]] },
    RS: { ipva: [[4,30],[4,30],[4,30],[4,30],[4,30],[4,30],[4,30],[4,30],[4,30],[4,30]], lic: [[7,31],[7,31],[7,31],[7,31],[7,31],[7,31],[7,31],[7,31],[7,31],[7,31]] },
    SC: { ipva: [[1,10],[2,10],[3,10],[4,10],[5,10],[6,10],[7,10],[8,10],[9,10],[10,10]], lic: [[3,31],[4,30],[5,31],[6,30],[7,31],[8,31],[9,30],[10,31],[11,30],[12,30]] },
    BA: { ipva: [[3,30],[3,31],[4,29],[4,30],[5,28],[5,29],[6,29],[6,30],[7,30],[7,31]], lic: [[7,30],[7,31],[8,28],[8,31],[9,29],[9,30],[10,29],[10,30],[11,27],[11,30]] },
    GO: { ipva: [[1,15],[1,15],[1,15],[1,15],[1,15],[1,15],[1,15],[1,15],[1,15],[1,15]], lic: [[9,15],[9,15],[10,15],[10,15],[10,15],[10,15],[10,15],[10,15],[10,15],[10,15]] },
    PE: { ipva: [[2,5],[2,5],[2,10],[2,10],[2,19],[2,19],[2,20],[2,20],[2,25],[2,25]], lic: [[9,30],[9,30],[10,31],[10,31],[10,31],[11,30],[11,30],[11,30],[12,31],[12,31]] },
    CE: { ipva: [[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30]], lic: [[3,10],[4,10],[5,10],[6,10],[7,10],[8,10],[9,10],[10,10],[11,10],[12,10]] },
    DF: { ipva: [[2,23],[2,23],[2,24],[2,24],[2,25],[2,25],[2,26],[2,26],[2,27],[2,27]], lic: [[9,30],[9,30],[10,31],[10,31],[10,31],[11,30],[11,30],[11,30],[12,31],[12,31]] },
    ES: { ipva: [[4,1],[4,1],[4,2],[4,2],[4,6],[4,6],[4,7],[4,7],[4,8],[4,8]], lic: [[9,9],[9,9],[9,10],[9,10],[9,11],[9,11],[9,14],[9,14],[9,15],[9,15]] },
    PA: { ipva: [[1,6],[1,27],[2,24],[3,23],[4,20],[5,11],[6,15],[7,6],[7,27],[8,24]], lic: [[3,6],[3,27],[4,24],[5,22],[6,19],[7,10],[8,14],[9,4],[9,25],[10,23]] },
    MA: { ipva: [[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27]], lic: [[6,4],[6,4],[6,8],[6,8],[6,15],[6,15],[6,22],[6,22],[6,29],[6,29]] },
    MT: { ipva: [[3,31],[3,31],[3,31],[3,31],[4,30],[4,30],[4,30],[5,29],[5,29],[5,29]], lic: [[3,31],[3,31],[3,31],[4,30],[5,31],[6,30],[7,31],[8,31],[9,30],[10,31]] },
    MS: { ipva: [[1,29],[1,29],[1,29],[1,29],[1,29],[1,29],[1,29],[1,29],[1,29],[1,29]], lic: [[6,30],[6,30],[6,30],[7,31],[7,31],[7,31],[8,31],[8,31],[9,30],[10,31]] },
    PB: { ipva: [[1,29],[2,26],[3,31],[4,30],[5,31],[6,30],[7,30],[8,31],[9,30],[10,29]], lic: [[3,31],[4,30],[5,31],[6,30],[7,30],[8,31],[9,30],[10,29],[11,30],[12,30]] },
    RN: { ipva: [[3,10],[3,10],[4,10],[4,10],[4,10],[5,11],[5,11],[5,11],[6,10],[6,10]], lic: [[3,10],[3,10],[4,10],[4,10],[4,10],[5,11],[5,11],[5,11],[6,10],[6,10]] },
    AL: { ipva: [[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27]], lic: [[2,27],[2,27],[3,31],[3,31],[4,30],[4,30],[5,29],[5,29],[6,30],[6,30]] },
    PI: { ipva: [[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30]], lic: [[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31]] },
    AM: { ipva: [[1,30],[2,27],[3,31],[4,30],[5,29],[6,30],[7,31],[8,31],[9,30],[10,30]], lic: [[3,31],[4,30],[5,29],[6,30],[7,31],[8,31],[9,30],[10,30],[11,30],[12,29]] },
    RO: { ipva: [[1,30],[1,30],[1,30],[2,27],[3,31],[4,30],[5,29],[6,30],[7,31],[8,31]], lic: [[3,31],[3,31],[3,31],[4,30],[5,29],[6,30],[7,31],[8,31],[9,30],[10,30]] },
    TO: { ipva: [[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30],[1,30]], lic: [[9,30],[9,30],[10,30],[10,30],[10,30],[10,30],[10,30],[10,30],[10,30],[10,30]] },
    SE: { ipva: [[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31]], lic: [[4,30],[4,30],[5,29],[5,29],[6,30],[7,31],[8,31],[9,30],[10,30],[11,30]] },
    AC: { ipva: [[1,30],[1,30],[2,27],[2,27],[3,31],[3,31],[4,30],[4,30],[5,29],[5,29]], lic: [[5,29],[5,29],[6,30],[6,30],[7,31],[7,31],[8,31],[8,31],[9,30],[10,30]] },
    AP: { ipva: [[4,17],[4,17],[4,17],[4,17],[4,17],[4,17],[4,17],[4,17],[4,17],[4,17]], lic: [[9,30],[9,30],[9,30],[9,30],[9,30],[9,30],[9,30],[9,30],[9,30],[9,30]] },
    RR: { ipva: [[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27],[2,27]], lic: [[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31],[3,31]] },
};
function adicionarPrazosPelaPlaca() {
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    const placa = (v && v.placa || '').replace(/[^A-Za-z0-9]/g, '');
    const final = placa.slice(-1);
    if (!/\d/.test(final)) { showToast('Cadastre a placa do veículo primeiro.', 'warning'); return; }
    const uf = ufDaPlaca(placa) || 'SP';
    const cal = CALENDARIOS_UF[uf];
    if (!cal) { showToast(`Calendário de ${uf} não confirmado. Adicione os prazos manualmente.`, 'warning', 8000); return; }
    const idx = final === '0' ? 9 : Number(final) - 1;
    const hoje = new Date();
    const proxima = ([mes, dia]) => {
        let d = new Date(hoje.getFullYear(), mes - 1, dia);
        if (d < hoje) d = new Date(hoje.getFullYear() + 1, mes - 1, dia);
        return d.toISOString().slice(0, 10);
    };
    const docs = _lerExtras('documentos', []);
    const porTipo = tipo => docs.findIndex(d => d.tipo === tipo);
    [{ id: 'ipva-auto', tipo: 'IPVA', vencimento: proxima(cal.ipva[idx]) },
     { id: 'lic-auto', tipo: 'Licenciamento', vencimento: proxima(cal.lic[idx]) }].forEach(novo => {
        const i = porTipo(novo.tipo);
        if (i >= 0) docs[i] = novo; else docs.push(novo);
    });
    _gravarExtras('documentos', docs);
    renderizarDocumentos();
    const defasado = new Date().getFullYear() > CALENDARIOS_ANO;
    showToast(defasado
        ? `Prazos de ${uf} adicionados, mas a tabela do app é de ${CALENDARIOS_ANO} e pode estar defasada. Confira no Detran-${uf} e peça atualização do app.`
        : `Prazos de ${uf} adicionados pelo final da placa. Confira no Detran-${uf}, o calendário muda todo ano.`,
        defasado ? 'warning' : 'success', 8000);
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
            <button onclick="excluirDocumento('${d.id}')" style="background:none;border:none;color:#94a3b8;cursor:pointer;" title="Excluir"><i class="fas fa-trash-alt"></i></button></div>`;
    }).join('');
    el.innerHTML = `<div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;"><i class="fas fa-file-alt"></i> Documentos e prazos</div>
        ${linhas || '<div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">Nenhum prazo cadastrado. Adicione IPVA, licenciamento, seguro…</div>'}
        <button onclick="adicionarPrazosPelaPlaca()" style="width:100%;margin-top:8px;background:rgba(0,242,255,0.08);border:1px solid rgba(0,242,255,0.3);color:var(--accent);border-radius:8px;padding:8px;font-size:11px;font-weight:700;cursor:pointer;">Preencher IPVA e licenciamento pelo final da placa</button>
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
    const totalManut = manutencoes.reduce((s,x)=>s+(parseFloat(x.custoPeca)||0)+(parseFloat(x.custoMao)||0)+(parseFloat(x.custo)||0),0);
    const total = totalComb + totalManut;
    const km = parseInt(v.km) || 0;
    const fmtR = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    el.innerHTML = `<div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;"><i class="fas fa-wallet"></i> Custo registrado do carro</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;">
            <div><div style="font-size:1rem;font-weight:800;color:#fff;">${fmtR(totalComb)}</div><div style="font-size:11px;color:#94a3b8;">combustível (${abastecimentos.length})</div></div>
            <div><div style="font-size:1rem;font-weight:800;color:#fff;">${fmtR(totalManut)}</div><div style="font-size:11px;color:#94a3b8;">manutenção (${manutencoes.length})</div></div>
            <div><div style="font-size:1rem;font-weight:800;color:var(--success);">${fmtR(total)}</div><div style="font-size:11px;color:#94a3b8;">total registrado</div></div>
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
    if (snaps.length < 2) { el.innerHTML = ''; el.style.display = 'none'; return; }
    el.style.display = '';
    const primeiro = snaps[0], ultimo = snaps[snaps.length - 1];
    const delta = ultimo.tensaoCarga - primeiro.tensaoCarga;
    el.innerHTML = `<div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;"><i class="fas fa-heartbeat"></i> Tendência da carga</div>
        <div style="font-size:11px;color:#cbd5e1;">Tensão de carga: ${primeiro.tensaoCarga.toFixed(1)}V (${primeiro.mes}) → ${ultimo.tensaoCarga.toFixed(1)}V (${ultimo.mes})${delta <= -0.4 ? ' <span style="color:#fbbf24;font-weight:700;">— queda consistente, verifique bateria/alternador.</span>' : ' — estável.'}</div>`;
}
function renderizarExtrasPerfil() {
    renderizarDocumentos();
    renderizarCustoTotal();
    renderizarLancamentos();
    renderizarTendenciaSaude();
}

// --- Modo compra de usado: inspecao rapida sem contaminar o historico ---
const INSPECAO_MANUAL = [
    'Partida a frio sem fumaça azul/branca densa',
    'Óleo sem aspecto de café com leite (água no óleo)',
    'Fluido de arrefecimento limpo, sem óleo boiando',
    'Sem vazamento visível embaixo do motor/câmbio',
    'Marcha lenta estável, sem trepidação',
    'Ar-condicionado gelando',
    'Todos os vidros/travas/retrovisores elétricos funcionando',
    'Pneus com desgaste parelho (desgaste irregular = alinhamento/suspensão)',
    'Freio firme, sem puxar para o lado',
    'Documentos conferidos (renavam, multas, alienação)'
];
function abrirInspecaoCompra() {
    const antigos = document.getElementById('modal-inspecao');
    if (antigos) antigos.remove();
    const g = (id) => (typeof getSensorValue === 'function') ? getSensorValue(id) : null;
    const itens = [];
    const qtd = g('qtdDTCs'), mil = g('statusMIL');
    if (qtd !== null) itens.push({ ok: qtd === 0, txt: qtd === 0 ? 'Nenhum código de falha confirmado' : qtd + ' código(s) de falha confirmado(s)' });
    if (mil !== null) itens.push({ ok: !mil, txt: mil ? 'Luz da injeção (MIL) acesa' : 'Luz da injeção apagada' });
    const dist = g('distDesdeDTC');
    if (dist !== null) itens.push({ ok: dist >= 300, txt: dist < 100 ? `Códigos apagados há só ${dist} km — possível maquiagem, desconfie` : `Última limpeza de códigos há ${dist.toLocaleString('pt-BR')} km` });
    const r = window.__readiness;
    if (r && r.total) itens.push({ ok: r.incompletos === 0, txt: r.incompletos === 0 ? 'Autotestes da ECU completos' : `${r.incompletos} autoteste(s) incompleto(s) — carro pode ter tido código apagado recentemente` });
    const tensao = g('tensaoBateria');
    if (tensao !== null) itens.push({ ok: tensao >= 13.2, txt: `Tensão com motor ligado: ${tensao.toFixed(1)}V` + (tensao < 13.2 ? ' — carga fraca, testar alternador/bateria' : '') });
    const temp = g('tempMotor');
    if (temp !== null) itens.push({ ok: temp <= 105, txt: `Temperatura do motor: ${temp.toFixed(0)}°C` });
    const stft = g('fuelTrimSTFT'), ltft = g('fuelTrimLTFT');
    if (stft !== null || ltft !== null) {
        const soma = (stft || 0) + (ltft || 0);
        itens.push({ ok: Math.abs(soma) <= 15, txt: `Correção de combustível (STFT+LTFT): ${soma.toFixed(0)}%` + (Math.abs(soma) > 15 ? ' — mistura fora do normal, investigar' : '') });
    }
    if (!itens.length) itens.push({ ok: null, txt: 'Sem leituras ainda: conecte o scanner neste carro e rode o scanner completo antes de inspecionar.' });
    const modal = document.createElement('div');
    modal.className = 'modal-overlay'; modal.id = 'modal-inspecao';
    modal.innerHTML = `<div class="modal-content glass-card" style="max-width:440px; max-height:88vh; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong style="font-size:15px;">Inspeção para compra</strong>
            <button onclick="document.getElementById('modal-inspecao').remove()" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <p style="font-size:11px; color:#94a3b8;">Triagem com scanner genérico (motor/emissões). Não lê ABS, airbag nem câmbio — para fechar negócio, vistoria de oficina continua valendo.</p>
        <div style="font-size:11px; font-weight:800; color:var(--accent); text-transform:uppercase; margin:12px 0 6px;">O que o scanner diz</div>
        ${itens.map(i => `<div style="font-size:12px; padding:7px 10px; margin-bottom:6px; border-radius:8px; background:rgba(255,255,255,0.03); border-left:3px solid ${i.ok === null ? '#94a3b8' : i.ok ? 'var(--success)' : 'var(--danger)'};">${i.ok === null ? 'ℹ️' : i.ok ? '✅' : '⚠️'} ${escapeHtml(i.txt)}</div>`).join('')}
        <div style="font-size:11px; font-weight:800; color:var(--accent); text-transform:uppercase; margin:14px 0 6px;">Confira com os olhos</div>
        ${INSPECAO_MANUAL.map((t, i) => `<label style="display:flex; gap:8px; font-size:12px; padding:6px 0; align-items:flex-start;"><input type="checkbox" class="insp-check" data-txt="${escapeHtml(t)}" style="margin-top:2px;"> ${escapeHtml(t)}</label>`).join('')}
        <a href="https://www.gov.br/senatran/pt-br" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;width:100%;margin-top:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);color:#e2e8f0;border-radius:8px;padding:10px;font-size:12px;font-weight:700;text-decoration:none;">Consultar roubo/furto no Sinesp Cidadão (oficial, grátis)</a>
        <button class="btn-main" style="width:100%; margin-top:10px;" onclick="compartilharInspecao()">Compartilhar inspeção</button>
    </div>`;
    document.body.appendChild(modal);
    window.__inspecaoItens = itens;
}
async function compartilharInspecao() {
    const linhas = ['INSPEÇÃO PARA COMPRA — AutoGestao X', new Date().toLocaleString('pt-BR'), '', 'Scanner:'];
    (window.__inspecaoItens || []).forEach(i => linhas.push((i.ok === null ? 'ℹ️ ' : i.ok ? '✅ ' : '⚠️ ') + i.txt));
    linhas.push('', 'Conferência visual:');
    document.querySelectorAll('.insp-check').forEach(c => linhas.push((c.checked ? '✅ ' : '⬜ ') + c.dataset.txt));
    linhas.push('', 'Triagem por scanner OBD genérico; não substitui vistoria de oficina.');
    const texto = linhas.join('\n');
    if (navigator.share) { try { await navigator.share({ title: 'Inspeção para compra', text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texto); showToast('Inspeção copiada.', 'success'); } catch (e) {}
}

// "Funciona no meu carro?" — compatibilidade explicada sem jargão.
function abrirCompatibilidade() {
    const antigo = document.getElementById('modal-compat');
    if (antigo) antigo.remove();
    const m = document.createElement('div');
    m.id = 'modal-compat';
    m.className = 'modal-overlay';
    m.innerHTML = `
    <div class="modal-content glass-card" style="max-width:520px;max-height:88vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
            <h4 style="margin:0;color:var(--accent);">🚗 Funciona no meu carro?</h4>
            <button onclick="document.getElementById('modal-compat').remove()" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer;">×</button>
        </div>
        <div style="font-size:13px;line-height:1.6;color:#cbd5e1;margin-top:12px;">
            <p><strong style="color:#4ade80;">✅ Funciona:</strong> carro a gasolina ou flex vendido no Brasil de <strong>2010 para cá</strong>. Por lei, todos falam a mesma língua do scanner (OBD2). É só plugar o ELM327 na tomada de diagnóstico (geralmente embaixo do painel, perto da direção) e conectar pelo Bluetooth.</p>
            <p><strong style="color:#facc15;">⚠️ Funciona com limites:</strong></p>
            <ul style="margin:4px 0 10px 18px;padding:0;">
                <li><strong>Diesel:</strong> modelos mais novos conectam; diesel antigo (antes de ~2012) pode não responder.</li>
                <li><strong>Híbrido e elétrico:</strong> conecta e lê o básico, mas a bateria de tração e sistemas próprios não aparecem num scanner comum.</li>
                <li><strong>ABS, airbag e câmbio:</strong> nenhum scanner genérico lê esses módulos — só o motor e emissões. Isso é limite do aparelho, não do app.</li>
            </ul>
            <p><strong style="color:#f87171;">❌ Não funciona:</strong> carro anterior a 2010 sem OBD2, ou scanner ELM327 falsificado de má qualidade que nem conecta. Se o seu scanner não conectar em nenhum carro, o problema é ele.</p>
            <p style="background:rgba(255,255,255,0.05);border-radius:8px;padding:10px;">💡 <strong>Dica:</strong> prefira ELM327 <strong>Bluetooth 4.0 (BLE)</strong> para Android e iPhone. Os modelos só Bluetooth clássico não funcionam no iPhone.</p>
            <p>Sem scanner ainda? No catálogo de Peças você encontra a indicação com link de compra.</p>
        </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m) m.remove(); });
}

function fecharBannerScanner() {
    localStorage.setItem('banner_scanner_oculto', '1');
    const b = document.getElementById('banner-scanner');
    if (b) b.remove();
}
function irParaScannerPecas() {
    if (typeof nav === 'function') nav('shop');
}
document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('banner_scanner_oculto')) {
        const b = document.getElementById('banner-scanner');
        if (b) b.remove();
    }
});

// ===== Importar histórico de outro app/planilha/papel (CSV ou texto colado) =====
let _importPendentes = [];
function _normCab(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');}
function _parseDataImp(s){
    s=String(s||'').trim(); if(!s) return null;
    let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
    m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if(m){let a=m[3].length===2?'20'+m[3]:m[3];return `${a}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;}
    return null;
}
function _parseNumImp(s){
    if(s==null) return 0;
    s=String(s).replace(/[R$\s]/g,'');
    if(/,\d{1,2}$/.test(s)) s=s.replace(/\./g,'').replace(',','.');
    else s=s.replace(/,/g,'');
    const n=parseFloat(s); return isNaN(n)?0:n;
}
function _dividirLinhaCSV(linha,sep){
    const out=[];let cur='',aspas=false;
    for(let i=0;i<linha.length;i++){const c=linha[i];
        if(c==='"'){if(aspas&&linha[i+1]==='"'){cur+='"';i++;}else aspas=!aspas;}
        else if(c===sep&&!aspas){out.push(cur.trim());cur='';}
        else cur+=c;}
    out.push(cur.trim());return out;
}
function analisarImportacao(texto){
    const linhas=String(texto||'').split(/\r?\n/).filter(l=>l.trim());
    if(linhas.length<2) return {erro:'Arquivo vazio ou sem linhas de dados.'};
    const sep=(linhas.join('').split(';').length>=linhas.join('').split(',').length)?';':',';
    const regs=[]; let mapa=null;
    for(const linha of linhas){
        if(/^\s*#/.test(linha)){ mapa=null; continue; } // secao Fuelio
        const c=_dividirLinhaCSV(linha,sep);
        const cab=c.map(_normCab);
        const achar=(nomes)=>cab.findIndex(x=>nomes.some(n=>x===n||x.includes(n)));
        const iData=achar(['data','date','dia']);
        const iItem=achar(['servico','descricao','item','manutencao','peca','service','description','titulo','nome','tipo','categoria','category','name']);
        if(iData>=0&&iItem>=0){ // linha de cabecalho (pode haver varias secoes)
            mapa={iData,iItem,
                iKm:achar(['odometro','quilometragem','odometer','odo','km','mileage','hodometro']),
                iValor:achar(['totalcost','valor','custo','preco','total','amount','cost','price']),
                iNotas:achar(['nota','observacao','obs','notes','comentario'])};
            continue;
        }
        if(!mapa) continue;
        const data=_parseDataImp(c[mapa.iData]); const item=(c[mapa.iItem]||'').trim();
        if(!data||!item) continue;
        regs.push({sistema:'Importado',item,catalogoId:null,marca:'',oficina:'',data,
            km:mapa.iKm>=0?Math.round(_parseNumImp(c[mapa.iKm])):0,
            custoPeca:mapa.iValor>=0?_parseNumImp(c[mapa.iValor]):0,custoMao:0,
            notas:mapa.iNotas>=0?(c[mapa.iNotas]||''):'',criadoEm:new Date().toISOString()});
    }
    if(!regs.length) return {erro:'Não reconheci registros. Exporte o CSV do outro app ou use o modelo: Data;KM;Serviço;Valor;Notas'};
    return {regs};
}
function abrirImportarHistorico(){
    document.getElementById('modal-importar-historico')?.remove();
    const m=document.createElement('div');m.id='modal-importar-historico';
    m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:15000;display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML=`<div style="background:#0f172a;border:1px solid rgba(255,255,255,.12);border-radius:14px;max-width:520px;width:100%;max-height:88vh;overflow:auto;padding:18px;">
      <div style="font-weight:800;font-size:15px;margin-bottom:6px;">Trazer histórico de outro app ou planilha</div>
      <p style="font-size:12px;color:#94a3b8;">Exporte o CSV do outro app (Drivvo, Fuelio etc.) ou salve sua planilha como CSV e selecione aqui. Também pode colar o texto. Nada é salvo sem você conferir.</p>
      <input type="file" id="imp-arquivo" accept=".csv,.txt,text/csv" style="width:100%;margin:10px 0;font-size:12px;">
      <textarea id="imp-texto" rows="5" placeholder="...ou cole aqui: Data;KM;Serviço;Valor" style="width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#fff;padding:8px;font-size:12px;"></textarea>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button onclick="baixarModeloImportacao()" style="flex:1;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:9px;font-size:12px;cursor:pointer;">Baixar modelo</button>
        <button onclick="previsualizarImportacao()" style="flex:1;background:var(--accent,#00f2ff);border:none;color:#002;border-radius:8px;padding:9px;font-size:12px;font-weight:800;cursor:pointer;">Analisar</button>
        <button onclick="document.getElementById('modal-importar-historico').remove()" style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:9px 14px;font-size:12px;cursor:pointer;">Fechar</button>
      </div>
      <div id="imp-previa" style="margin-top:12px;font-size:12px;"></div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m)m.remove();});
}
function baixarModeloImportacao(){
    const csv='Data;KM;Serviço;Valor;Notas\n15/01/2026;150000;Óleo do Motor com Filtro;280,00;oficina do bairro\n20/03/2026;155000;Pastilha de Freio Dianteira;350,00;\n';
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    a.download='modelo-historico-autogestaox.csv';a.click();URL.revokeObjectURL(a.href);
}
async function previsualizarImportacao(){
    const arq=document.getElementById('imp-arquivo').files[0];
    const texto=arq?await arq.text():document.getElementById('imp-texto').value;
    const r=analisarImportacao(texto);
    const box=document.getElementById('imp-previa');
    if(r.erro){box.innerHTML=`<span style="color:#f87171;">${r.erro}</span>`;return;}
    _importPendentes=r.regs;
    const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    box.innerHTML=`<b>${r.regs.length} registro(s) reconhecido(s):</b><div style="max-height:180px;overflow:auto;margin:8px 0;">`+
      r.regs.slice(0,50).map(x=>`<div style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);">${x.data.split('-').reverse().join('/')} · ${x.km?x.km.toLocaleString('pt-BR')+' km · ':''}${esc(x.item)}${x.custoPeca?' · R$ '+x.custoPeca.toFixed(2).replace('.',','):''}</div>`).join('')+
      `</div><button onclick="confirmarImportacao()" style="width:100%;background:#22c55e;border:none;color:#021;border-radius:8px;padding:10px;font-weight:800;cursor:pointer;">Importar ${r.regs.length} registro(s)</button>`;
}
function confirmarImportacao(){
    if(typeof carregarRegistrosManutencao==='function') carregarRegistrosManutencao();
    const existentes=new Set((typeof registrosManutencao!=='undefined'?registrosManutencao:[]).map(r=>`${r.data}|${r.km}|${String(r.item).toLowerCase()}`));
    let novos=0;
    _importPendentes.forEach(r=>{
        const k=`${r.data}|${r.km}|${r.item.toLowerCase()}`;
        if(!existentes.has(k)){registrosManutencao.push(r);existentes.add(k);novos++;}
    });
    if(typeof salvarRegistrosManutencao==='function') salvarRegistrosManutencao();
    if(typeof renderizarHistoricoManutencao==='function') renderizarHistoricoManutencao();
    document.getElementById('modal-importar-historico')?.remove();
    showToast(`${novos} registro(s) importado(s)${novos<_importPendentes.length?` (${_importPendentes.length-novos} duplicado(s) ignorado(s))`:''}.`,'success',6000);
    _importPendentes=[];
}

// ===== Despesas e receitas (pedágio, estacionamento, ganhos Uber/99 etc.) =====
const CATEGORIAS_LANCAMENTO = ['Uber','99','Outro ganho','Pedágio','Estacionamento','Lavagem','Multa','Seguro','IPVA/Licenciamento','Outro gasto'];
function renderizarLancamentos(){
    const el=document.getElementById('perfil-lancamentos'); if(!el) return;
    const lanc=_lerExtras('lancamentos',[]).slice().sort((a,b)=>b.data.localeCompare(a.data));
    const mes=new Date().toISOString().slice(0,7);
    const doMes=lanc.filter(l=>l.data.startsWith(mes));
    const rec=doMes.filter(l=>l.tipo==='receita').reduce((s,l)=>s+l.valor,0);
    const des=doMes.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+l.valor,0);
    const fmtR=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
    const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    el.innerHTML=`<div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;"><i class="fas fa-money-bill-wave"></i> Despesas e receitas do mês</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;">
        <div><div style="font-size:1rem;font-weight:800;color:#4ade80;">${fmtR(rec)}</div><div style="font-size:11px;color:#94a3b8;">ganhos</div></div>
        <div><div style="font-size:1rem;font-weight:800;color:#f87171;">${fmtR(des)}</div><div style="font-size:11px;color:#94a3b8;">despesas</div></div>
        <div><div style="font-size:1rem;font-weight:800;color:${rec-des>=0?'#4ade80':'#f87171'};">${fmtR(rec-des)}</div><div style="font-size:11px;color:#94a3b8;">saldo do mês</div></div>
      </div>
      <div style="font-size:10px;color:#94a3b8;margin-top:6px;">Combustível e manutenção ficam nos registros próprios; aqui entram pedágio, estacionamento, multa, seguro e os ganhos (Uber, 99...).</div>
      ${lanc.slice(0,8).map(l=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.04);font-size:12px;">
        <span style="color:#e2e8f0;">${l.data.split('-').reverse().join('/')} · ${esc(l.categoria)}${l.notas?' · '+esc(l.notas):''}</span>
        <span style="color:${l.tipo==='receita'?'#4ade80':'#f87171'};font-weight:700;">${l.tipo==='receita'?'+':'-'} ${fmtR(l.valor)}
        <button onclick="excluirLancamento('${l.id}')" style="background:none;border:none;color:#94a3b8;cursor:pointer;margin-left:6px;"><i class="fas fa-trash-alt"></i></button></span></div>`).join('')}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
        <button onclick="abrirLancamento('receita')" style="background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.4);color:#4ade80;border-radius:8px;padding:9px;font-weight:800;cursor:pointer;">+ Ganho</button>
        <button onclick="abrirLancamento('despesa')" style="background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.4);color:#f87171;border-radius:8px;padding:9px;font-weight:800;cursor:pointer;">+ Despesa</button>
      </div>`;
}
function abrirLancamento(tipo){
    document.getElementById('modal-lancamento')?.remove();
    const m=document.createElement('div');m.id='modal-lancamento';
    m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:15000;display:flex;align-items:center;justify-content:center;padding:16px;';
    const hoje=new Date().toISOString().slice(0,10);
    m.innerHTML=`<div style="background:#0f172a;border:1px solid rgba(255,255,255,.12);border-radius:14px;max-width:420px;width:100%;padding:18px;">
      <div style="font-weight:800;font-size:15px;margin-bottom:12px;">${tipo==='receita'?'Novo ganho':'Nova despesa'}</div>
      <label style="font-size:11px;color:#94a3b8;">Categoria</label>
      <select id="lanc-cat" style="width:100%;padding:10px;border-radius:8px;margin:4px 0 10px;">${CATEGORIAS_LANCAMENTO.map(c=>`<option>${c}</option>`).join('')}</select>
      <label style="font-size:11px;color:#94a3b8;">Valor (R$)</label>
      <input id="lanc-valor" inputmode="decimal" placeholder="0,00" style="width:100%;padding:10px;border-radius:8px;margin:4px 0 10px;">
      <label style="font-size:11px;color:#94a3b8;">Data</label>
      <input id="lanc-data" type="date" value="${hoje}" style="width:100%;padding:10px;border-radius:8px;margin:4px 0 10px;">
      <label style="font-size:11px;color:#94a3b8;">Nota (opcional)</label>
      <input id="lanc-notas" style="width:100%;padding:10px;border-radius:8px;margin:4px 0 14px;">
      <div style="display:flex;gap:8px;">
        <button onclick="salvarLancamento('${tipo}')" style="flex:1;background:var(--accent,#00f2ff);border:none;color:#002;border-radius:8px;padding:11px;font-weight:800;cursor:pointer;">Salvar</button>
        <button onclick="document.getElementById('modal-lancamento').remove()" style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:11px 16px;cursor:pointer;">Cancelar</button>
      </div></div>`;
    document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m)m.remove();});
}
function salvarLancamento(tipo){
    const valor=_parseNumImp(document.getElementById('lanc-valor').value);
    const data=document.getElementById('lanc-data').value;
    if(!(valor>0)||!data){showToast('Informe valor e data.','warning');return;}
    const lanc=_lerExtras('lancamentos',[]);
    lanc.push({id:'l'+Date.now(),tipo,categoria:document.getElementById('lanc-cat').value,valor,data,notas:document.getElementById('lanc-notas').value.trim()});
    _gravarExtras('lancamentos',lanc);
    document.getElementById('modal-lancamento')?.remove();
    renderizarLancamentos();
    showToast(tipo==='receita'?'Ganho registrado.':'Despesa registrada.','success');
}
function excluirLancamento(id){
    _gravarExtras('lancamentos',_lerExtras('lancamentos',[]).filter(l=>l.id!==id));
    renderizarLancamentos();
}
