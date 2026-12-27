// =============================================
// afiliados.js — Monetização por links de afiliado
//
// COMO ATIVAR: preencha os IDs abaixo com os seus códigos de afiliado.
// Enquanto um ID estiver vazio, o botão daquela loja abre a busca normal
// (sem comissão) — nada quebra para o usuário.
//
// - Mercado Livre: programa de afiliados gera links com parâmetro de
//   rastreio; se o seu formato for outro, ajuste o template.
// - Shopee: afiliados usam link curto gerado no painel; para busca, o
//   parâmetro abaixo é o formato público de busca.
// - Amazon: tag de associado (ex.: 'autogestaox-20').
//
// Transparência: todo botão leva rel="sponsored" e o app mostra o aviso
// de que pode ganhar comissão sem custo extra para o usuário.
// =============================================
const AFILIADOS_CONFIG = {
    mercadoLivre: { id: '', rotulo: 'Mercado Livre', cor: '#ffe600', texto: '#111' },
    shopee:       { id: '', rotulo: 'Shopee',        cor: '#ee4d2d', texto: '#fff' },
    amazon:       { id: '', rotulo: 'Amazon',        cor: '#ff9900', texto: '#111' }
};

// Links diretos por peça (opcional): quando você tiver um link de afiliado
// específico de um produto, cadastre aqui pelo nome normalizado da peça e
// ele tem prioridade sobre a busca genérica.
// Ex.: 'oleo do motor com filtro': 'https://mercadolivre.com/sec/xxxx'
const AFILIADOS_LINKS_DIRETOS = {
};

function _normAfiliado(s) {
    return String(s || '').toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').trim();
}
function termoBuscaPeca(nomePeca) {
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    const carro = v ? [v.marca, v.modelo, v.ano].filter(Boolean).join(' ') : '';
    return (nomePeca + ' ' + carro).trim();
}
function linkAfiliado(nomePeca, loja) {
    const direto = AFILIADOS_LINKS_DIRETOS[_normAfiliado(nomePeca)];
    if (direto && loja === 'mercadoLivre') return direto;
    const termo = termoBuscaPeca(nomePeca);
    const q = encodeURIComponent(termo);
    const cfg = AFILIADOS_CONFIG[loja] || {};
    switch (loja) {
        case 'mercadoLivre':
            return `https://lista.mercadolivre.com.br/${encodeURIComponent(termo.replace(/\s+/g, '-'))}` +
                (cfg.id ? `?matt_tool=${encodeURIComponent(cfg.id)}` : '');
        case 'shopee':
            return `https://shopee.com.br/search?keyword=${q}` +
                (cfg.id ? `&af_id=${encodeURIComponent(cfg.id)}` : '');
        case 'amazon':
            return `https://www.amazon.com.br/s?k=${q}` +
                (cfg.id ? `&tag=${encodeURIComponent(cfg.id)}` : '');
        default:
            return '#';
    }
}
function botoesAfiliadosHtml(nomePeca, compacto) {
    const lojas = Object.keys(AFILIADOS_CONFIG);
    const botoes = lojas.map(loja => {
        const cfg = AFILIADOS_CONFIG[loja];
        return `<a href="${linkAfiliado(nomePeca, loja)}" target="_blank" rel="sponsored noopener noreferrer"
            style="background:${cfg.cor}; color:${cfg.texto}; font-size:${compacto ? '9px' : '10px'}; font-weight:800;
            padding:${compacto ? '7px 9px' : '9px 12px'}; border-radius:7px; text-decoration:none; display:inline-block;">
            <i class="fas fa-shopping-cart"></i> ${cfg.rotulo}</a>`;
    }).join(' ');
    return `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">${botoes}</div>
        <div style="font-size:8px; color:#64748b; margin-top:4px;">Links de afiliado: se você comprar, o app pode ganhar uma comissão — sem custo extra para você. Confira a compatibilidade com seu carro antes de comprar.</div>`;
}
