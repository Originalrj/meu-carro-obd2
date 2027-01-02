// =============================================
// manuais.js — Manual do proprietário e especificações
//
// Não hospedamos o PDF do manual (direito autoral da montadora): linkamos
// a página oficial de manuais de cada marca e guardamos só FATOS técnicos
// (especificação de óleo, intervalos), que não são protegidos.
// A base de especificações cresce modelo a modelo, sempre com fonte.
// =============================================
const PORTAIS_MANUAIS = {
    'volkswagen': 'https://www.vw.com.br/pt/servicos/manuais.html',
    'vw': 'https://www.vw.com.br/pt/servicos/manuais.html',
    'fiat': 'https://www.fiat.com.br/servicos/manual-do-proprietario.html',
    'chevrolet': 'https://www.chevrolet.com.br/proprietario/manual-do-proprietario',
    'gm': 'https://www.chevrolet.com.br/proprietario/manual-do-proprietario',
    'hyundai': 'https://www.hyundai.com.br/servicos/manual-do-proprietario',
    'toyota': 'https://www.toyota.com.br/servicos/manual-do-proprietario',
    'honda': 'https://www.honda.com.br/automoveis/servicos/manual-do-proprietario',
    'renault': 'https://www.renault.com.br/servicos/manual-do-proprietario.html',
    'ford': 'https://www.ford.com.br/servicos/manual-do-proprietario/',
    'jeep': 'https://www.jeep.com.br/servicos/manual-do-proprietario.html',
    'nissan': 'https://www.nissan.com.br/servicos/manual-do-proprietario.html'
};
function linkManualOficial(veiculo) {
    if (!veiculo) return null;
    const marca = String(veiculo.marca || '').toLowerCase().trim();
    return PORTAIS_MANUAIS[marca] || null;
}
// Especificações por modelo (fatos do manual, com fonte e data de conferência).
const ESPECIFICACOES_MODELOS = [
    {
        padrao: /gol|voyage|saveiro/i, marca: /volkswagen|vw/i, anos: [2009, 2023],
        oleoMotor: '5W40 sintético, norma VW 502 00',
        trocaOleo: '10.000 km ou 12 meses (uso severo: metade)',
        fonte: 'Manual do proprietário VW (conferido em fontes públicas, dez/2026)'
    }
];
function especificacaoModelo(veiculo) {
    if (!veiculo) return null;
    const ano = parseInt(veiculo.ano, 10) || 0;
    return ESPECIFICACOES_MODELOS.find(e =>
        e.marca.test(veiculo.marca || '') && e.padrao.test(veiculo.modelo || '') &&
        (!ano || (ano >= e.anos[0] && ano <= e.anos[1]))) || null;
}
function blocoManualHtml(veiculo) {
    const link = linkManualOficial(veiculo);
    const esp = especificacaoModelo(veiculo);
    if (!link && !esp) return '';
    let html = '<div style="background:rgba(0,242,255,0.04); border:1px solid rgba(0,242,255,0.15); border-radius:8px; padding:10px; margin-bottom:12px;">';
    html += '<div style="font-size:11px; font-weight:800; color:var(--accent);"><i class="fas fa-book"></i> Manual do seu carro</div>';
    if (esp) {
        html += `<div style="font-size:11px; color:#cbd5e1; margin-top:6px; line-height:1.5;">
            Óleo do motor: <strong>${esp.oleoMotor}</strong><br>
            Troca de óleo: <strong>${esp.trocaOleo}</strong><br>
            <span style="color:#94a3b8; font-size:9px;">${esp.fonte}</span></div>`;
    }
    if (link) {
        html += `<a href="${link}" target="_blank" rel="noopener noreferrer" style="display:inline-block; margin-top:8px; font-size:11px; font-weight:700; color:var(--accent);">Abrir manual oficial da montadora <i class="fas fa-external-link-alt"></i></a>`;
    }
    html += '</div>';
    return html;
}
