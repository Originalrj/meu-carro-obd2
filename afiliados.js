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
    mercadoLivre: { id: '19253467', palavra: 'welbertyverssimo', rotulo: 'Mercado Livre', cor: '#ffe600', texto: '#111' },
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
    const base = (typeof termoPecaComVariante === 'function') ? termoPecaComVariante(nomePeca) : nomePeca;
    return (base + ' ' + carro).trim();
}
function escolherVarianteEComprar(nomePeca, varianteId, loja) {
    if (typeof salvarVarianteConfirmada === 'function') salvarVarianteConfirmada(nomePeca, varianteId);
    window.open(linkAfiliado(nomePeca, loja), '_blank', 'noopener');
    if (typeof renderizarCatalogoInteligente === 'function') renderizarCatalogoInteligente();
    if (typeof renderizarPlanoNecessidades === 'function') renderizarPlanoNecessidades();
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
                (cfg.id ? `?matt_tool=${encodeURIComponent(cfg.id)}` + (cfg.palavra ? `&matt_word=${encodeURIComponent(cfg.palavra)}` : '') : '');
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
    // Peça com variação não confirmada: NÃO indica direto. Avisa, ensina a
    // diferenciar e só busca depois que o usuário escolhe a variante.
    const certeza = (typeof nivelCertezaPeca === 'function') ? nivelCertezaPeca(nomePeca) : { nivel: 'generica' };
    if (certeza.nivel === 'variacao' && certeza.regra.variantes.length) {
        const nomeEsc = String(nomePeca).replace(/&/g,'&amp;').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        const opcoes = certeza.regra.variantes.map(variante =>
            `<button onclick="escolherVarianteEComprar('${nomeEsc}', '${variante.id}', 'mercadoLivre')"
                style="background:rgba(255,197,66,0.12); color:var(--warning); border:1px solid var(--warning);
                font-size:10px; font-weight:700; padding:8px 10px; border-radius:7px; cursor:pointer;">${variante.rotulo}</button>`
        ).join(' ');
        return `<div style="margin-top:8px; background:rgba(255,197,66,0.06); border:1px solid rgba(255,197,66,0.25); border-radius:8px; padding:10px;">
            <div style="font-size:11px; font-weight:800; color:var(--warning);"><i class="fas fa-exclamation-triangle"></i> ${certeza.regra.titulo}</div>
            <p style="font-size:11px; color:#cbd5e1; margin:6px 0;">${certeza.regra.explicacao}</p>
            <p style="font-size:11px; color:#94a3b8; margin:0 0 8px;">${certeza.regra.pergunta}</p>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">${opcoes}</div>
            <div style="font-size:8px; color:#64748b; margin-top:6px;">Ao escolher, guardamos a variante do seu carro e a busca já vai filtrada. Se não souber, não compre ainda — confira a peça atual ou pergunte ao mecânico.</div>
        </div>`;
    }
    if (certeza.nivel === 'confirmada' && certeza.variante && /^CORRENTE/.test(certeza.variante.rotulo)) {
        return `<div style="margin-top:8px; background:rgba(34,197,94,0.06); border:1px solid rgba(34,197,94,0.25); border-radius:8px; padding:10px; font-size:11px; color:#cbd5e1;">
            <strong style="color:var(--success);"><i class="fas fa-check-circle"></i> Seu carro usa corrente de comando</strong> — não tem correia dentada para trocar. Mantenha o óleo correto e no prazo, é ele que protege a corrente.</div>`;
    }
    const lojas = Object.keys(AFILIADOS_CONFIG);
    const botoes = lojas.map(loja => {
        const cfg = AFILIADOS_CONFIG[loja];
        // Loja sem codigo de afiliado: botao cinza, sem funcao (em breve).
        if (!cfg.id) {
            return `<span title="Em breve" style="background:#1e293b; color:#64748b; font-size:${compacto ? '9px' : '10px'}; font-weight:800;
                padding:${compacto ? '7px 9px' : '9px 12px'}; border-radius:7px; display:inline-block; opacity:0.65; cursor:not-allowed;">
                <i class="fas fa-shopping-cart"></i> ${cfg.rotulo} · em breve</span>`;
        }
        return `<a href="${linkAfiliado(nomePeca, loja)}" target="_blank" rel="sponsored noopener noreferrer"
            style="background:${cfg.cor}; color:${cfg.texto}; font-size:${compacto ? '9px' : '10px'}; font-weight:800;
            padding:${compacto ? '7px 9px' : '9px 12px'}; border-radius:7px; text-decoration:none; display:inline-block;">
            <i class="fas fa-shopping-cart"></i> ${cfg.rotulo}</a>`;
    }).join(' ');
    const selo = (certeza.nivel === 'confirmada' && certeza.variante)
        ? `<div style="font-size:9px; color:var(--success); margin-top:8px;"><i class="fas fa-check-circle"></i> Variante confirmada do seu carro: ${certeza.variante.rotulo}</div>` : '';
    return selo + `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">${botoes}</div>
        <div style="font-size:8px; color:#64748b; margin-top:4px;">Links de afiliado: se você comprar, o app pode ganhar uma comissão — sem custo extra para você. Confira a compatibilidade com seu carro antes de comprar.</div>`;
}
