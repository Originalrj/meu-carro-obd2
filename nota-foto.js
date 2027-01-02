// ==========================================
// FOTO DA NOTA (manutenção) — OCR 100% no aparelho
// ==========================================
// A foto NUNCA sai do aparelho: sem upload, sem telemetria, sem log do
// texto lido. O Tesseract.js (biblioteca + idioma português) é baixado
// do CDN só na primeira vez que a função é usada — esse download não
// leva a foto; o reconhecimento roda local, num Web Worker.
// A foto comprimida fica no IndexedDB (localStorage estouraria) e só
// entra no backup JSON manual se o usuário confirmar na exportação.
// Na sincronização com o Google Drive as fotos NÃO vão (coletarDados-
// Completos não as inclui), justamente para a foto não sair do aparelho.
//
// A parte de extração (extrairDadosNota e afins) é pura e testável sem
// navegador: recebe o texto do OCR e devolve peça/valor/data/oficina/KM
// para o formulário ser PRÉ-preenchido. Nada é salvo sozinho — quem
// confirma ou corrige é o usuário, no botão Salvar de sempre.

const TESSERACT_JS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js';
// SRI do arquivo acima (sha384), no mesmo padrão dos outros CDNs do app.
const TESSERACT_JS_SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
const TESSERACT_WORKER_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js';
const TESSERACT_CORE_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.0';
// Idioma português "fast" (~1 MB contra ~6,7 MB do completo): pensado
// para o celular na oficina; o preço é um pouco menos de precisão.
const TESSERACT_LANG_URL = 'https://tessdata.projectnaptha.com/4.0.0_fast';

const FOTO_NOTA_MAX_PX = 1280;        // lado maior da foto guardada
const FOTO_NOTA_QUALIDADE = 0.7;      // JPEG da foto guardada
const FOTO_NOTA_OCR_MAX_PX = 2400;    // OCR lê uma cópia maior (texto pequeno)
const FOTO_NOTA_OCR_QUALIDADE = 0.85;

// Sinônimos/abreviações como aparecem em nota/oficina, além dos aliases
// do catálogo (ALIASES_CATALOGO_MANUTENCAO, em ui.js).
const SINONIMOS_NOTA = {
    oleo_motor: ['filtro de oleo', 'filtro oleo', 'oleo sintetico', 'oleo semissintetico', 'oleo mineral', 'lubrificante motor', 'troca de oleo e filtro'],
    correia_dentada: ['correia sincronizadora', 'kit correia', 'correia de comando', 'correia dent'],
    bomba_dagua: ['bomba agua'],
    tensor_correia: ['tensor', 'rolamento tensor', 'esticador da correia', 'tensor correia dentada'],
    filtro_ar_motor: ['filtro ar', 'elemento do filtro de ar', 'filtro de ar motor'],
    filtro_combustivel: ['filtro comb', 'filtro de gasolina', 'filtro diesel'],
    velas: ['vela de ignicao', 'vela ignicao', 'velas ignicao'],
    bobina: ['bobina ignicao'],
    pastilha_dianteira: ['pastilha de freio', 'pastilhas de freio', 'pastilha freio', 'pastilha diant', 'jogo de pastilha', 'jogo pastilha freio'],
    disco_freio: ['disco freio', 'discos de freio', 'disco de freio diant'],
    fluido_freio: ['fluido dot', 'fluido de freio dot'],
    amortecedores: ['amortecedor', 'amortec diant', 'amortec tras', 'kit amortecedor', 'par amortecedor'],
    filtro_cabine: ['filtro ar condicionado', 'filtro ar cond', 'filtro cabine', 'filtro de polen', 'filtro polen'],
    bateria: ['bateria']
};
// Descrições que NÃO são o item do catálogo, mesmo contendo a palavra:
// "pastilha traseira" não é a dianteira do painel de saúde, "óleo do
// câmbio" não é óleo do motor, "coxim do amortecedor" não é amortecedor.
const EXCLUSOES_NOTA = {
    oleo_motor: ['transmissao', 'cambio', 'direcao', 'diferencial'],
    correia_dentada: ['alternador', 'acessorios', 'poly', 'ar condicionado'],
    tensor_correia: ['alternador', 'acessorios'],
    velas: ['aquecedora', 'aquecedoras'],
    pastilha_dianteira: ['traseira', 'traseiras', 'tras'],
    disco_freio: ['embreagem', 'traseiro', 'traseiros'],
    amortecedores: ['coxim', 'batente', 'coifa', 'batedor'],
    bateria: ['cabo', 'terminal', 'suporte', 'bandeja']
};
const MARCAS_PECA_NOTA = ['Bosch', 'Mahle', 'NGK', 'Moura', 'Heliar', 'Castrol', 'Mobil', 'Shell', 'Petronas', 'Ipiranga', 'Texaco', 'Fram', 'Mann', 'Wega', 'Tecfil', 'Cofap', 'Monroe', 'Nakata', 'SKF', 'INA', 'Gates', 'Continental', 'Dayco', 'Valeo', 'Luk', 'Sachs', 'TRW', 'Fras-le', 'Cobreq', 'Magneti Marelli', 'Delphi', 'Denso', 'Motorcraft', 'ACDelco', 'Mopar', 'Total', 'Elf', 'Motul', 'Liqui Moly'];

// ---------- normalização / casamento com o catálogo ----------

function normalizarTextoNota(s) {
    return String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
// Radical simples p/ plural: pastilhas->pastilha, amortecedores->amortecedor.
function _radicalNota(token) {
    let t = token;
    // Confusão comum do OCR dentro de palavra: 0LEO, FREI0, 1GNICAO.
    if (/[a-z]/.test(t) && /[01]/.test(t)) t = t.replace(/0/g, 'o').replace(/1/g, 'i');
    if (t.length > 5 && /ores$/.test(t)) t = t.slice(0, -2);       // amortecedores
    else if (t.length > 4 && /oes$/.test(t)) t = t.slice(0, -3) + 'ao';
    else if (t.length > 3 && /s$/.test(t)) t = t.slice(0, -1);     // velas, filtros
    return t;
}
const _STOP_NOTA = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'a', 'o', 'em', 'no', 'na']);
function _tokensNota(s) {
    return normalizarTextoNota(s).split(' ')
        // Fora: 5w30, 60ah, números puros. Dentro: 0LEO/M0TOR (OCR).
        .filter(t => t && !_STOP_NOTA.has(t) && !/^\d+(w\d+|ah|v|ml|kg)?$/.test(t))
        .map(_radicalNota);
}
function _tokenCasaNota(a, b) {
    if (a === b) return true;
    // Abreviação da nota: "diant", "dent", "amortec", "comb", "ign".
    const menor = a.length <= b.length ? a : b;
    const maior = a.length <= b.length ? b : a;
    return menor.length >= 4 && maior.startsWith(menor);
}
// Casa uma descrição da nota com um item do catálogo (nome + aliases +
// sinônimos). Devolve o item do catálogo ou null (peça livre).
function casarItemCatalogoNota(descricao, catalogo, aliases) {
    const descTokens = _tokensNota(descricao);
    if (!descTokens.length || !Array.isArray(catalogo)) return null;
    const descNorm = ' ' + descTokens.join(' ') + ' ';
    let melhor = null;
    for (const item of catalogo) {
        const excl = EXCLUSOES_NOTA[item.id] || [];
        if (excl.some(e => descTokens.some(t => _tokenCasaNota(t, _radicalNota(e))))) continue;
        const frases = [item.nome]
            .concat((aliases && aliases[item.id]) || [])
            .concat(SINONIMOS_NOTA[item.id] || []);
        let notaItem = 0;
        for (const frase of frases) {
            const ft = _tokensNota(frase);
            if (!ft.length) continue;
            const casados = ft.filter(t => descTokens.some(d => _tokenCasaNota(d, t))).length;
            let nota = casados / ft.length;
            // Frase inteira dentro da descrição vale mais que tokens soltos.
            if (ft.length > 1 && descNorm.includes(' ' + ft.join(' ') + ' ')) nota += 0.25;
            nota += ft.length * 0.02; // desempate: frase mais específica vence ("filtro ar cond" > "filtro ar")
            if (nota > notaItem) notaItem = nota;
        }
        if (notaItem > (melhor ? melhor.nota : 0)) melhor = { item, nota: notaItem };
    }
    // "filtro" sozinho (0,5) e "correia" sozinha (0,5) não casam: ambíguo.
    return melhor && melhor.nota >= 0.6 ? melhor.item : null;
}

// ---------- valores / data / KM / oficina ----------

// "1.234,56" -> 1234.56 ; "180,00" -> 180 ; "R$ 45.90" -> 45.9
function parseValorNota(txt) {
    if (txt === null || txt === undefined) return null;
    let s = String(txt).replace(/[R$\s]/g, '');
    if (!s) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
}
const _RE_VALOR_NOTA = /(?:R\$\s*)?\d{1,3}(?:\.\d{3})+,\d{2}|(?:R\$\s*)?\d+,\d{2}|R\$\s*\d+(?:\.\d{2})?/g;
function _valoresDaLinha(linha) {
    return (String(linha).match(_RE_VALOR_NOTA) || [])
        .map(parseValorNota).filter(v => v !== null && v > 0);
}

const _MESES_NOTA = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
function _dataValidaNota(ano, mes, dia, hojeISO) {
    if (ano < 2000 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    const iso = d.toISOString().slice(0, 10);
    // Data futura em nota é quase sempre OCR trocando o ano: descarta
    // (o formulário fica com hoje e o usuário corrige se for o caso).
    if (hojeISO && iso > hojeISO) return null;
    return iso;
}
function _extrairDataNota(linhas, hojeISO) {
    let melhor = null;
    linhas.forEach((linha, idx) => {
        const norm = normalizarTextoNota(linha);
        let pontos = 0;
        if (/emissao|data/.test(norm)) pontos += 3;
        if (/vencimento|validade|garantia|proxima|revisao/.test(norm)) pontos -= 5;
        const candidatas = [];
        let m;
        const reNum = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/g;
        while ((m = reNum.exec(linha)) !== null) {
            let ano = parseInt(m[3], 10);
            if (ano < 100) ano += 2000;
            candidatas.push(_dataValidaNota(ano, parseInt(m[2], 10), parseInt(m[1], 10), hojeISO));
        }
        const reExt = /(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})/g;
        const linhaNorm = linha.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        while ((m = reExt.exec(linhaNorm)) !== null) {
            const mes = _MESES_NOTA[m[2]];
            if (mes) candidatas.push(_dataValidaNota(parseInt(m[3], 10), mes, parseInt(m[1], 10), hojeISO));
        }
        candidatas.filter(Boolean).forEach(iso => {
            const p = pontos - idx * 0.01;
            if (!melhor || p > melhor.pontos) melhor = { iso, pontos: p };
        });
    });
    return melhor ? melhor.iso : null;
}

function _extrairKmNota(linhas) {
    let melhor = null;
    linhas.forEach((linha, idx) => {
        const norm = normalizarTextoNota(linha);
        // "próxima troca 165.755 km", "a cada 10.000 km", garantia: não é o KM atual.
        if (/proxima|intervalo|a cada|garantia|revisao em|validade/.test(norm)) return;
        if (/km\s*\/\s*l|km por litro/.test(linha.toLowerCase())) return;
        let pontos = 0;
        if (/quilometragem|odometro|hodometro|km atual|km entrada|entrada/.test(norm)) pontos += 3;
        else if (/\bkm\b/.test(norm)) pontos += 1;
        else return;
        const re = /(\d{1,3}(?:\.\d{3})+|\d{3,6})(?!\s*\/)/g;
        let m;
        while ((m = re.exec(linha)) !== null) {
            // Número colado em "km" (antes ou depois) ou após rótulo de KM.
            const antes = linha.slice(Math.max(0, m.index - 22), m.index).toLowerCase();
            const depois = linha.slice(m.index + m[0].length, m.index + m[0].length + 6).toLowerCase();
            // "Gol 2019 KM: 155.755": o KM com dois-pontos é rótulo do
            // número seguinte, não unidade do ano — por isso o (?![a-z:]).
            const colado = /km|quilometragem|odometro|hodometro/.test(antes) || /^\s*km(?![a-z:])/.test(depois);
            if (!colado) continue;
            const km = parseInt(m[1].replace(/\./g, ''), 10);
            if (km < 100 || km > 999999) continue;
            const p = pontos - idx * 0.01;
            if (!melhor || p > melhor.pontos) melhor = { km, pontos: p };
        }
    });
    return melhor ? melhor.km : null;
}

function _tituloNota(s) {
    const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
    return s.toLowerCase().split(' ').map((p, i) =>
        (i > 0 && minusculas.has(p)) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}
function _extrairOficinaNota(linhas) {
    let melhor = null;
    linhas.slice(0, 10).forEach((linha, idx) => {
        const limpa = linha.replace(/\s+/g, ' ').trim();
        const norm = normalizarTextoNota(limpa);
        if (limpa.length < 4 || !/[a-zA-ZÀ-ÿ]{3}/.test(limpa)) return;
        if (/danfe|nota fiscal|documento auxiliar|orcamento|ordem de servico|cupom|recibo|extrato|descricao|quantidade|cliente|veiculo|placa/.test(norm)) return;
        if (/cnpj|cpf|telefone|fone|celular|e mail|email|www|http|cep|inscricao|endereco/.test(norm)) return;
        if (/^(rua|av|avenida|rodovia|estrada|travessa|alameda)\b/.test(norm)) return;
        if (/\d{2}\.\d{3}\.\d{3}/.test(limpa)) return; // CNPJ na mesma linha
        let pontos = 10 - idx;
        if (/oficina|auto center|auto pecas|autopecas|mecanica|centro automotivo|automotivo|pneus|lubrificantes|servicos automotivos|auto eletrica|borracharia|funilaria/.test(norm)) pontos += 20;
        if (limpa === limpa.toUpperCase() && /[A-ZÀ-ÿ]/.test(limpa)) pontos += 2;
        if (!melhor || pontos > melhor.pontos) melhor = { nome: limpa, pontos };
    });
    if (!melhor) return null;
    let nome = melhor.nome
        .replace(/\s*[-–—]\s*(cnpj|cpf).*$/i, '')
        .replace(/[\s,.-]+(ltda|me|mei|eireli|epp|s\.?a\.?)\.?$/i, '')
        .replace(/[\s,.-]+$/, '')
        .trim();
    if (nome.length < 3) return null;
    if (nome === nome.toUpperCase()) nome = _tituloNota(nome);
    return nome.slice(0, 80);
}

// ---------- extração principal (texto do OCR -> dados da nota) ----------

const _LINHA_IGNORAR_NOTA = /subtotal|desconto|troco|forma de pagamento|pagamento|cartao|dinheiro|pix|icms|imposto|tributo|valor total|total a pagar|total geral|total da nota|total nf|total produtos|total servicos|cnpj|cpf|telefone|fone|assinatura|garantia|validade|vencimento|proxima troca|descricao|quantidade|vl unit|valor unit|preco unit/;
function _limparDescricaoNota(linha) {
    let d = String(linha);
    const primeiroValor = d.search(_RE_VALOR_NOTA);
    if (primeiroValor >= 0) d = d.slice(0, primeiroValor);
    d = d.replace(/\s+/g, ' ').trim();
    d = d.replace(/^\d{1,3}\s*[-.)]\s*/, '');            // "1 - PASTILHA"
    d = d.replace(/^(?=[A-Z0-9]*\d)[A-Z0-9]{4,}[-/ ](?=[A-ZÀ-ÿ])/i, ''); // código da peça (tem dígito)
    d = d.replace(/\s+\d+(?:[.,]\d+)?\s*(un|und|unid|pc|pcs|lt|l|kg|par|jogo|x)?$/i, ''); // qtd no fim
    d = d.replace(/\s+\d+(?:[.,]\d+)?$/, '');
    d = d.replace(/[\s:;|.-]+$/, '').trim();
    return d;
}
function _marcaDaDescricaoNota(descricao) {
    const norm = ' ' + normalizarTextoNota(descricao) + ' ';
    for (const marca of MARCAS_PECA_NOTA) {
        if (norm.includes(' ' + normalizarTextoNota(marca) + ' ')) return marca;
    }
    return null;
}

// catalogo/aliases: os de ui.js no app; nos testes, uma cópia/fixture.
// opcoes.hojeISO: injetável p/ teste (descarta data futura).
function extrairDadosNota(texto, catalogo, aliases, opcoes) {
    const hojeISO = (opcoes && opcoes.hojeISO) || new Date().toISOString().slice(0, 10);
    const linhas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const itensBrutos = [];
    let maoDeObra = null;
    let total = null;
    let totalParcial = null;

    linhas.forEach((linha, idx) => {
        const norm = normalizarTextoNota(linha);
        const valores = _valoresDaLinha(linha);
        const ultimoValor = valores.length ? valores[valores.length - 1] : null;

        if (/valor total|total a pagar|total geral|total da nota|total nf|total a receber/.test(norm) ||
            /^total\b/.test(norm)) {
            // Total pode estar na linha seguinte (nota térmica estreita).
            const v = ultimoValor !== null ? ultimoValor
                : (linhas[idx + 1] ? (_valoresDaLinha(linhas[idx + 1])[0] ?? null) : null);
            if (v !== null && !/subtotal|produtos|servicos/.test(norm)) total = v;
            return;
        }
        if (/subtotal|total produtos|total servicos/.test(norm)) {
            if (ultimoValor !== null) totalParcial = ultimoValor;
            return;
        }
        if (/mao de obra|mao obra/.test(norm) ||
            (/^servicos?\b/.test(norm) && ultimoValor !== null && !casarItemCatalogoNota(linha, catalogo, aliases))) {
            if (ultimoValor !== null) maoDeObra = (maoDeObra || 0) + ultimoValor;
            return;
        }
        if (_LINHA_IGNORAR_NOTA.test(norm)) return;
        if (/^(data|cliente|veiculo|placa|km|quilometragem|odometro|endereco|rua|av|avenida)\b/.test(norm)) return;

        const descricao = _limparDescricaoNota(linha);
        if (!/[a-zA-ZÀ-ÿ]{3}/.test(descricao)) return;
        const catalogoItem = casarItemCatalogoNota(descricao, catalogo, aliases);
        if (ultimoValor === null && !catalogoItem) return; // sem valor e sem peça conhecida: ruído
        // Linha só com o nome da oficina/endereço não vira item.
        if (idx < 3 && ultimoValor === null) return;
        itensBrutos.push({
            descricaoOriginal: descricao,
            catalogoId: catalogoItem ? catalogoItem.id : null,
            nome: catalogoItem ? catalogoItem.nome : descricao,
            categoria: catalogoItem ? catalogoItem.categoria : null,
            valor: ultimoValor,
            marca: _marcaDaDescricaoNota(descricao)
        });
    });

    // Mesmo item do catálogo em duas linhas (óleo + filtro de óleo)
    // vira um item só, somando os valores: é um registro de manutenção.
    const itens = [];
    for (const bruto of itensBrutos) {
        const existente = itens.find(i =>
            (bruto.catalogoId && i.catalogoId === bruto.catalogoId) ||
            (!bruto.catalogoId && !i.catalogoId &&
                normalizarTextoNota(i.descricaoOriginal) === normalizarTextoNota(bruto.descricaoOriginal)));
        if (existente) {
            if (bruto.valor !== null) existente.valor = (existente.valor || 0) + bruto.valor;
            if (!existente.descricoes.includes(bruto.descricaoOriginal)) existente.descricoes.push(bruto.descricaoOriginal);
            if (!existente.marca && bruto.marca) existente.marca = bruto.marca;
        } else {
            itens.push({ ...bruto, descricoes: [bruto.descricaoOriginal] });
        }
    }
    // Peça conhecida primeiro (é o que ele foi registrar), maior valor antes.
    itens.sort((a, b) =>
        ((b.catalogoId ? 1 : 0) - (a.catalogoId ? 1 : 0)) ||
        ((b.valor || 0) - (a.valor || 0)));

    const somaItens = itens.reduce((s, i) => s + (i.valor || 0), 0);
    if (total === null && somaItens > 0) total = somaItens + (maoDeObra || 0);
    if (total === null && totalParcial !== null) total = totalParcial;

    return {
        itens,
        total,
        maoDeObra,
        data: _extrairDataNota(linhas, hojeISO),
        oficina: _extrairOficinaNota(linhas),
        km: _extrairKmNota(linhas)
    };
}

// Monta o pré-preenchimento do formulário a partir dos dados extraídos.
// itemEscolhido: índice em dados.itens (o usuário pode trocar tocando
// em outro item detectado). Nada aqui salva: só sugere valores.
function montarPreenchimentoNota(dados, itemEscolhido, kmAtualVeiculo, hojeISO) {
    const itens = (dados && dados.itens) || [];
    const item = itens[itemEscolhido || 0] || null;
    const outros = itens.filter(i => i !== item);
    let custoPeca = null;
    if (item && item.valor !== null && item.valor !== undefined) custoPeca = item.valor;
    else if (dados && dados.total !== null && dados.total !== undefined) {
        custoPeca = Math.max(0, dados.total - (dados.maoDeObra || 0));
    }
    const notasPartes = [];
    if (item && item.descricoes && item.descricoes.length) {
        notasPartes.push('Foto da nota: ' + item.descricoes.join(' + '));
    }
    if (outros.length) {
        notasPartes.push('Outros itens da mesma nota (registrar à parte se quiser): ' +
            outros.map(i => i.nome + (i.valor ? ' (R$ ' + i.valor.toFixed(2).replace('.', ',') + ')' : '')).join('; '));
        if (dados.maoDeObra) notasPartes.push('Mão de obra é o total da nota — ajuste se registrar os outros itens separados.');
    }
    if (dados && dados.total) {
        notasPartes.push('Total da nota: R$ ' + dados.total.toFixed(2).replace('.', ',') + '. Confira os valores antes de salvar.');
    }
    return {
        item: item ? item.nome : '',
        sistema: item && item.categoria ? item.categoria : '',
        marca: item && item.marca ? item.marca : '',
        oficina: (dados && dados.oficina) || '',
        data: (dados && dados.data) || hojeISO || new Date().toISOString().slice(0, 10),
        km: (dados && dados.km) || kmAtualVeiculo || '',
        custoPeca: custoPeca !== null ? Number(custoPeca.toFixed(2)) : '',
        custoMao: dados && dados.maoDeObra ? Number(dados.maoDeObra.toFixed(2)) : '',
        notas: notasPartes.join('\n')
    };
}

// ---------- foto no IndexedDB (nunca no localStorage) ----------

function gerarIdFotoNota() {
    return 'foto_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
function _abrirBancoFotosNota() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB indisponível')); return; }
        const req = indexedDB.open('autogestaox-notas', 1);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains('fotos')) {
                req.result.createObjectStore('fotos', { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Erro ao abrir IndexedDB'));
    });
}
function _operacaoFotoNota(modo, fn) {
    return _abrirBancoFotosNota().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction('fotos', modo);
        const req = fn(tx.objectStore('fotos'));
        tx.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
        tx.onerror = () => { db.close(); reject(tx.error || new Error('Erro no IndexedDB')); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB abortado')); };
    }));
}
function salvarFotoNota(id, blob) {
    return _operacaoFotoNota('readwrite', store =>
        store.put({ id, blob, mime: blob.type || 'image/jpeg', tamanho: blob.size, criadaEm: new Date().toISOString() }));
}
function obterFotoNota(id) {
    if (!id) return Promise.resolve(null);
    return _operacaoFotoNota('readonly', store => store.get(id))
        .then(reg => (reg && reg.blob) ? reg : null);
}
function excluirFotoNota(id) {
    if (!id) return Promise.resolve();
    return _operacaoFotoNota('readwrite', store => store.delete(id));
}
function listarFotosNota() {
    return _operacaoFotoNota('readonly', store => store.getAll())
        .then(regs => (regs || []).filter(r => r && r.id && r.blob));
}
// Apaga fotos que nenhum registro referencia mais (registro excluído,
// backup antigo restaurado, veículo excluído).
function podarFotosNotaOrfas(idsReferenciados) {
    const manter = new Set(idsReferenciados || []);
    return listarFotosNota()
        .then(fotos => Promise.all(fotos.filter(f => !manter.has(f.id)).map(f => excluirFotoNota(f.id))))
        .catch(() => null);
}
function idsFotosReferenciadas() {
    const ids = new Set();
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || !/maint_records$/.test(k)) continue;
            const regs = JSON.parse(localStorage.getItem(k) || '[]');
            if (Array.isArray(regs)) regs.forEach(r => { if (r && r.fotoNotaId) ids.add(r.fotoNotaId); });
        }
    } catch (e) { /* sem localStorage legível: não poda nada */ }
    if (typeof registrosManutencao !== 'undefined' && Array.isArray(registrosManutencao)) {
        registrosManutencao.forEach(r => { if (r && r.fotoNotaId) ids.add(r.fotoNotaId); });
    }
    return [...ids];
}

// ---------- backup manual (fotos só com confirmação; Drive nunca) ----------

const FOTO_NOTA_BACKUP_MAX_BASE64 = 3000000; // ~2,2 MB por foto
function validarFotoNotaBackup(f) {
    if (!f || typeof f !== 'object') return null;
    const id = String(f.id || '');
    if (!/^foto_[A-Za-z0-9_-]{4,60}$/.test(id)) return null;
    if (f.mime !== 'image/jpeg') return null;
    const dados = String(f.dados || '');
    if (!dados || dados.length > FOTO_NOTA_BACKUP_MAX_BASE64) return null;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(dados)) return null;
    return { id, mime: 'image/jpeg', dados };
}
function _blobParaBase64(blob) {
    return blob.arrayBuffer().then(buf => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        return btoa(bin);
    });
}
function _base64ParaBlob(base64, mime) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'image/jpeg' });
}
function coletarFotosParaBackup() {
    return listarFotosNota().then(fotos => Promise.all(fotos.map(f =>
        _blobParaBase64(f.blob).then(dados => ({ id: f.id, mime: 'image/jpeg', dados }))
    ))).catch(() => []);
}
function restaurarFotosDoBackup(fotos) {
    const validas = (Array.isArray(fotos) ? fotos : []).map(validarFotoNotaBackup).filter(Boolean);
    return Promise.all(validas.map(f => salvarFotoNota(f.id, _base64ParaBlob(f.dados, f.mime))))
        .then(() => validas.length);
}

// ---------- compressão e OCR (só no navegador, sob demanda) ----------

async function _decodificarImagemNota(file) {
    if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch (e) { try { return await createImageBitmap(file); } catch (e2) { /* cai p/ <img> */ } }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
        return img;
    } finally {
        // Revogar depois do desenho: quem chama desenha de forma síncrona
        // logo em seguida; o timeout só garante que não vaza a URL.
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
}
function _desenharJpegNota(fonte, maxPx, qualidade) {
    const largura = fonte.naturalWidth || fonte.width;
    const altura = fonte.naturalHeight || fonte.height;
    if (!largura || !altura) return Promise.reject(new Error('Imagem sem dimensões'));
    const escala = Math.min(1, maxPx / Math.max(largura, altura));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(largura * escala));
    canvas.height = Math.max(1, Math.round(altura * escala));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error('Falha ao comprimir a foto')), 'image/jpeg', qualidade);
    });
}
// Devolve { guardada (1280px/0,7), paraOcr (2400px/0,85) }.
async function comprimirFotoNota(file) {
    const fonte = await _decodificarImagemNota(file);
    try {
        const guardada = await _desenharJpegNota(fonte, FOTO_NOTA_MAX_PX, FOTO_NOTA_QUALIDADE);
        const paraOcr = await _desenharJpegNota(fonte, FOTO_NOTA_OCR_MAX_PX, FOTO_NOTA_OCR_QUALIDADE);
        return { guardada, paraOcr };
    } finally {
        if (fonte && typeof fonte.close === 'function') fonte.close();
    }
}

let _tesseractCarregando = null;
function carregarTesseractNota() {
    if (typeof Tesseract !== 'undefined') return Promise.resolve();
    if (_tesseractCarregando) return _tesseractCarregando;
    _tesseractCarregando = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = TESSERACT_JS_URL;
        script.integrity = TESSERACT_JS_SRI;
        script.crossOrigin = 'anonymous';
        const timer = setTimeout(() => reject(new Error('Tempo esgotado ao baixar o leitor de notas')), 30000);
        script.onload = () => { clearTimeout(timer); resolve(); };
        script.onerror = () => {
            clearTimeout(timer);
            _tesseractCarregando = null;
            reject(new Error('Não foi possível baixar o leitor de notas (sem internet?)'));
        };
        document.head.appendChild(script);
    });
    return _tesseractCarregando;
}
// Lê o texto da foto no aparelho. onProgresso(pct) é opcional.
async function lerTextoFotoNota(blob, onProgresso) {
    await carregarTesseractNota();
    let worker = null;
    try {
        worker = await Tesseract.createWorker('por', undefined, {
            workerPath: TESSERACT_WORKER_URL,
            corePath: TESSERACT_CORE_URL,
            langPath: TESSERACT_LANG_URL,
            logger: (m) => {
                if (onProgresso && m && m.status === 'recognizing text' && typeof m.progress === 'number') {
                    onProgresso(Math.round(m.progress * 100));
                }
            }
        });
        const resultado = await Promise.race([
            worker.recognize(blob),
            new Promise((_, reject) => setTimeout(() => reject(new Error('A leitura demorou demais')), 180000))
        ]);
        return (resultado && resultado.data && resultado.data.text) || '';
    } finally {
        if (worker) { try { await worker.terminate(); } catch (e) { /* já encerrado */ } }
    }
}

// ---------- interface (modal de manutenção) ----------

// Foto aguardando o Salvar: { blob, previewUrl, dados } | null.
// fotoExistenteId: foto já salva do registro em edição.
// removerExistente: usuário pediu para tirar a foto salva (só vale no Salvar).
let _fotoNotaPendente = null;
let _fotoNotaExistenteId = null;
let _fotoNotaRemoverExistente = false;
let _fotoNotaItemEscolhido = 0;
let _fotoNotaGeracao = 0; // invalida OCR que termina após salvar/cancelar

function _elNota(id) { return document.getElementById(id); }
function _statusFotoNota(msg) {
    const el = _elNota('maint-foto-status');
    if (el) el.textContent = msg || '';
}
function _mostrarPreviaFotoNota(url) {
    const caixa = _elNota('maint-foto-previa');
    const img = _elNota('maint-foto-img');
    if (!caixa || !img) return;
    if (url) { img.src = url; caixa.classList.remove('hidden'); }
    else { img.removeAttribute('src'); caixa.classList.add('hidden'); }
}
function _limparItensDetectadosNota() {
    const caixa = _elNota('maint-foto-itens');
    if (caixa) caixa.innerHTML = '';
}
function resetarFotoNotaModal() {
    _fotoNotaGeracao++;
    if (_fotoNotaPendente && _fotoNotaPendente.previewUrl) URL.revokeObjectURL(_fotoNotaPendente.previewUrl);
    _fotoNotaPendente = null;
    _fotoNotaExistenteId = null;
    _fotoNotaRemoverExistente = false;
    _fotoNotaItemEscolhido = 0;
    _mostrarPreviaFotoNota(null);
    _limparItensDetectadosNota();
    _statusFotoNota('');
    const input = _elNota('maint-foto-input');
    if (input) input.value = '';
    const inputGaleria = _elNota('maint-foto-input-galeria');
    if (inputGaleria) inputGaleria.value = '';
}
// Ao editar um registro: mostra a foto já guardada (se houver).
function prepararFotoNotaEdicao(registro) {
    resetarFotoNotaModal();
    _fotoNotaExistenteId = (registro && registro.fotoNotaId) || null;
    if (!_fotoNotaExistenteId) return;
    _statusFotoNota('Foto da nota guardada neste aparelho.');
    obterFotoNota(_fotoNotaExistenteId).then(reg => {
        if (!reg || _fotoNotaExistenteId !== registro.fotoNotaId) return;
        const url = URL.createObjectURL(reg.blob);
        _mostrarPreviaFotoNota(url);
        const img = _elNota('maint-foto-img');
        if (img) img.onload = () => setTimeout(() => URL.revokeObjectURL(url), 60000);
    }).catch(() => _statusFotoNota('Foto da nota não encontrada neste aparelho (backup sem fotos?).'));
}
function removerFotoNotaModal() {
    if (_fotoNotaPendente) {
        if (_fotoNotaPendente.previewUrl) URL.revokeObjectURL(_fotoNotaPendente.previewUrl);
        _fotoNotaPendente = null;
    }
    if (_fotoNotaExistenteId) _fotoNotaRemoverExistente = true;
    _mostrarPreviaFotoNota(null);
    _limparItensDetectadosNota();
    _statusFotoNota(_fotoNotaRemoverExistente
        ? 'Foto será removida ao salvar.'
        : 'Foto removida. Você pode tirar outra ou preencher à mão.');
}
// Botão "Foto da nota" do histórico: abre um registro novo já pedindo a foto.
function abrirRegistroComFotoNota() {
    editandoManutencaoIndex = null;
    ['maint-sistema', 'maint-item', 'maint-marca', 'maint-oficina', 'maint-data', 'maint-km',
     'maint-custo-peca', 'maint-custo-mao', 'maint-notas'].forEach(id => {
        const el = _elNota(id);
        if (el) el.value = '';
    });
    const kmAtual = (typeof getKmAtual === 'function') ? getKmAtual() : 0;
    const inpKm = _elNota('maint-km');
    if (inpKm && kmAtual) inpKm.value = kmAtual;
    const inpData = _elNota('maint-data');
    if (inpData) inpData.value = new Date().toISOString().slice(0, 10);
    const ttl = _elNota('maint-modal-titulo');
    if (ttl) ttl.textContent = 'NOVO REGISTRO — FOTO DA NOTA';
    const btn = _elNota('maint-save-btn');
    if (btn) btn.textContent = 'Salvar';
    resetarFotoNotaModal();
    openMaintModal();
    const input = _elNota('maint-foto-input');
    if (input) input.click();
}

function _preencherFormularioNota(dados, forcarItem) {
    const kmAtual = (typeof getKmAtual === 'function') ? getKmAtual() : 0;
    const pre = montarPreenchimentoNota(dados, _fotoNotaItemEscolhido, kmAtual);
    const setSeVazio = (id, valor, forcar) => {
        const el = _elNota(id);
        if (!el || valor === '' || valor === null || valor === undefined) return;
        if (forcar || !String(el.value || '').trim()) el.value = valor;
    };
    // Item/custo: força só quando o usuário toca num item detectado;
    // no preenchimento automático, não pisa no que ele já digitou.
    setSeVazio('maint-item', pre.item, forcarItem);
    setSeVazio('maint-sistema', pre.sistema, forcarItem);
    setSeVazio('maint-custo-peca', pre.custoPeca, forcarItem);
    setSeVazio('maint-marca', pre.marca, false);
    setSeVazio('maint-oficina', pre.oficina, false);
    setSeVazio('maint-data', pre.data, false);
    setSeVazio('maint-km', pre.km, false);
    setSeVazio('maint-custo-mao', pre.custoMao, false);
    const notas = _elNota('maint-notas');
    if (notas && pre.notas) {
        const atual = notas.value.trim();
        if (!atual) notas.value = pre.notas;
        else if (atual.includes('Foto da nota:')) {
            notas.value = atual.replace(/Foto da nota:[\s\S]*$/, pre.notas).trim();
        }
    }
    return pre;
}
function _renderizarItensDetectadosNota(dados) {
    const caixa = _elNota('maint-foto-itens');
    if (!caixa) return;
    caixa.innerHTML = '';
    if (!dados || !dados.itens || dados.itens.length < 2) return;
    const titulo = document.createElement('div');
    titulo.style.cssText = 'font-size:11px; color:#94a3b8; margin:8px 0 6px;';
    titulo.textContent = 'Itens lidos na nota — toque para usar outro neste registro:';
    caixa.appendChild(titulo);
    dados.itens.forEach((item, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tab-btn';
        b.style.cssText = 'display:block; width:100%; text-align:left; margin-bottom:6px;' +
            (idx === _fotoNotaItemEscolhido ? ' border-color:var(--accent); color:var(--accent);' : '');
        b.textContent = item.nome + (item.valor ? ' — R$ ' + item.valor.toFixed(2).replace('.', ',') : '') +
            (item.catalogoId ? '' : ' (não está no catálogo)');
        b.onclick = () => {
            _fotoNotaItemEscolhido = idx;
            _preencherFormularioNota(dados, true);
            _renderizarItensDetectadosNota(dados);
            _statusFotoNota('Item trocado. Confira os campos e toque em Salvar.');
        };
        caixa.appendChild(b);
    });
}

async function aoEscolherFotoNota(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (inputEl) inputEl.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type || '')) {
        showToast('Escolha uma imagem da nota (foto ou print).', 'warning');
        return;
    }
    openMaintModal();
    const geracao = ++_fotoNotaGeracao; // nova foto invalida leitura anterior
    _statusFotoNota('Preparando a foto...');
    let guardada, paraOcr;
    try {
        ({ guardada, paraOcr } = await comprimirFotoNota(file));
    } catch (e) {
        // Formato que o navegador não decodifica (ex.: HEIC em alguns
        // Android): guarda o original se couber e tenta ler assim mesmo.
        if (file.size > 3 * 1024 * 1024) {
            _statusFotoNota('Não consegui abrir essa imagem neste aparelho. Tente fotografar de novo ou preencher à mão.');
            return;
        }
        guardada = file;
        paraOcr = file;
    }
    if (_fotoNotaPendente && _fotoNotaPendente.previewUrl) URL.revokeObjectURL(_fotoNotaPendente.previewUrl);
    const previewUrl = URL.createObjectURL(guardada);
    _fotoNotaPendente = { blob: guardada, previewUrl, dados: null };
    _fotoNotaRemoverExistente = false;
    _fotoNotaItemEscolhido = 0;
    _mostrarPreviaFotoNota(previewUrl);
    _limparItensDetectadosNota();
    _statusFotoNota('Lendo a nota no aparelho... (na primeira vez baixa o leitor, pode demorar)');
    try {
        const texto = await lerTextoFotoNota(paraOcr, pct => {
            if (geracao === _fotoNotaGeracao) _statusFotoNota('Lendo a nota no aparelho... ' + pct + '%');
        });
        if (geracao !== _fotoNotaGeracao || !_fotoNotaPendente) return; // salvou/cancelou durante a leitura
        const catalogo = (typeof CATALOGO_MANUTENCAO !== 'undefined') ? CATALOGO_MANUTENCAO : [];
        const aliases = (typeof ALIASES_CATALOGO_MANUTENCAO !== 'undefined') ? ALIASES_CATALOGO_MANUTENCAO : {};
        const dados = extrairDadosNota(texto, catalogo, aliases);
        _fotoNotaPendente.dados = dados;
        if (!dados.itens.length && !dados.total && !dados.data && !dados.oficina) {
            _statusFotoNota('Não consegui ler os dados dessa foto. A foto fica anexada mesmo assim — preencha os campos à mão e salve.');
            return;
        }
        _preencherFormularioNota(dados, false);
        _renderizarItensDetectadosNota(dados);
        _statusFotoNota('Li a nota e pré-preenchi o formulário. Confira peça, valor, data e KM — nada foi salvo ainda.');
    } catch (e) {
        _statusFotoNota('Leitura automática indisponível agora (' + (e && e.message ? e.message : 'erro') +
            '). A foto continua anexada: preencha à mão e salve.');
    }
}

// Chamado por saveMaintRecord (ui.js) antes de gravar: decide o
// fotoNotaId do registro. Devolve uma função para persistir no
// IndexedDB depois que o registro já estiver salvo.
function aplicarFotoNotaAoRegistro(registro, registroAnterior) {
    const idAnterior = (registroAnterior && registroAnterior.fotoNotaId) || _fotoNotaExistenteId || null;
    if (_fotoNotaPendente) {
        const novoId = gerarIdFotoNota();
        registro.fotoNotaId = novoId;
        const blob = _fotoNotaPendente.blob;
        return () => salvarFotoNota(novoId, blob)
            .then(() => { if (idAnterior && idAnterior !== novoId) return excluirFotoNota(idAnterior); })
            .catch(() => {
                registro.fotoNotaId = null;
                if (typeof salvarRegistrosManutencao === 'function') salvarRegistrosManutencao();
                showToast('Registro salvo, mas a foto da nota não coube no aparelho. Exporte um backup e libere espaço.', 'error', 8000);
            });
    }
    if (_fotoNotaRemoverExistente) {
        registro.fotoNotaId = null;
        return () => excluirFotoNota(idAnterior).catch(() => null);
    }
    registro.fotoNotaId = idAnterior || null;
    return () => Promise.resolve();
}

// Ícone de câmera no histórico: abre a foto guardada.
function verFotoNotaRegistro(index) {
    const r = (typeof registrosManutencao !== 'undefined') ? registrosManutencao[index] : null;
    if (!r || !r.fotoNotaId) return;
    obterFotoNota(r.fotoNotaId).then(reg => {
        if (!reg) {
            showToast('A foto desta nota não está neste aparelho (backup restaurado sem fotos?).', 'warning', 6000);
            return;
        }
        const url = URL.createObjectURL(reg.blob);
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-label', 'Foto da nota');
        const caixa = document.createElement('div');
        caixa.className = 'modal-content glass-card';
        caixa.style.cssText = 'max-width:520px; text-align:center;';
        const titulo = document.createElement('div');
        titulo.style.cssText = 'font-weight:800; color:var(--accent); margin-bottom:10px;';
        titulo.textContent = 'Foto da nota — ' + (r.item || 'manutenção');
        const img = document.createElement('img');
        img.src = url;
        img.alt = 'Foto da nota da manutenção';
        img.style.cssText = 'max-width:100%; max-height:70vh; border-radius:10px;';
        const fechar = document.createElement('button');
        fechar.className = 'btn-main';
        fechar.style.marginTop = '12px';
        fechar.textContent = 'Fechar';
        fechar.onclick = () => { URL.revokeObjectURL(url); overlay.remove(); };
        caixa.appendChild(titulo);
        caixa.appendChild(img);
        caixa.appendChild(fechar);
        overlay.appendChild(caixa);
        document.body.appendChild(overlay);
    }).catch(() => showToast('Não foi possível abrir a foto da nota.', 'error'));
}
