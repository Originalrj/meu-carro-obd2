// =============================================
// compatibilidade.js — Certeza de aplicação da peça
//
// Regra de ouro: nunca indicar peça errada. Três níveis:
//  1. CONFIRMADA: variante conhecida (usuário confirmou ou regra resolve
//     pelo veículo) → busca refinada com a variante.
//  2. VARIAÇÃO: a peça tem versões diferentes para o mesmo carro → o app
//     AVISA, mostra como diferenciar e só busca depois da escolha.
//  3. GENÉRICA: sem variação conhecida → busca por peça + carro, com aviso
//     para conferir compatibilidade.
//
// O chassi (VIN) ajuda a identificar ano/modelo/motor, mas NÃO resolve
// sozinho variações de fornecedor (ex.: disco sólido x ventilado no mesmo
// Gol) — isso só catálogo oficial da montadora ou medição da peça atual.
// Por isso a confirmação do usuário fica salva por veículo.
// =============================================

const VARIACOES_PECAS = [
    {
        padrao: /disco de freio/i,
        titulo: 'Disco de freio tem variação neste carro',
        explicacao: 'Existem discos sólidos e ventilados (e diâmetros diferentes) para o mesmo modelo. O errado não encaixa na pinça.',
        pergunta: 'Olhando o disco atual pela roda: ele é uma peça única (sólido) ou tem duas faces com canais de ar no meio (ventilado)? Em VW, a etiqueta de dados no porta-malas/manual traz códigos PR de 3 caracteres (ex.: 1ZA) que identificam o freio de fábrica — fotografe e compare com o anúncio.',
        variantes: [
            { id: 'ventilado-256', rotulo: 'Ventilado 256 mm', termo: 'disco freio dianteiro ventilado 256mm' },
            { id: 'solido-256', rotulo: 'Sólido 256 mm', termo: 'disco freio dianteiro solido 256mm' },
            { id: 'ventilado-239', rotulo: 'Ventilado 239 mm', termo: 'disco freio dianteiro ventilado 239mm' }
        ]
    },
    {
        padrao: /pastilha/i,
        titulo: 'Pastilha depende do sistema de freio',
        explicacao: 'O formato da pastilha muda conforme a pinça (ex.: Teves, TRW/Lucas, Varga). Pastilha errada não encaixa.',
        pergunta: 'Confira a marca gravada na pinça de freio ou compare o desenho da pastilha atual com a do anúncio antes de comprar.',
        variantes: [
            { id: 'teves', rotulo: 'Sistema Teves', termo: 'pastilha freio dianteira teves' },
            { id: 'trw', rotulo: 'Sistema TRW/Lucas', termo: 'pastilha freio dianteira trw lucas' },
            { id: 'varga', rotulo: 'Sistema Varga', termo: 'pastilha freio dianteira varga' }
        ]
    },
    {
        padrao: /amortecedor/i,
        titulo: 'Amortecedor varia por versão e lado',
        explicacao: 'Amortecedor muda com motorização, altura da suspensão e lado (direito/esquerdo em alguns modelos).',
        pergunta: 'Confirme motorização e se o seu carro tem suspensão normal ou elevada (ex.: versões aventureiras).',
        variantes: [
            { id: 'dianteiro', rotulo: 'Dianteiro', termo: 'amortecedor dianteiro' },
            { id: 'traseiro', rotulo: 'Traseiro', termo: 'amortecedor traseiro' }
        ]
    },
    {
        padrao: /bateria/i,
        titulo: 'Bateria varia por amperagem e lado do polo',
        explicacao: 'A mesma linha de carro usa baterias de 45Ah a 70Ah e polos em lados diferentes conforme a versão.',
        pergunta: 'Veja na bateria atual: quantos Ah e de que lado fica o polo positivo?',
        variantes: [
            { id: '60ah', rotulo: '60Ah', termo: 'bateria 60ah' },
            { id: '70ah', rotulo: '70Ah', termo: 'bateria 70ah' },
            { id: '45ah', rotulo: '45Ah', termo: 'bateria 45ah' }
        ]
    },
    {
        padrao: /correia dentada|kit correia/i,
        titulo: 'Correia varia por motor',
        explicacao: 'Número de dentes e largura mudam entre motores 8v e 16v do mesmo carro. Correia errada pode travar o motor.',
        pergunta: 'Confirme se o motor é 8v ou 16v e, se possível, o código da correia atual.',
        variantes: [
            { id: '8v', rotulo: 'Motor 8v', termo: 'kit correia dentada 8v' },
            { id: '16v', rotulo: 'Motor 16v', termo: 'kit correia dentada 16v' }
        ]
    },
    {
        padrao: /vela/i,
        titulo: 'Vela varia por motor e combustível',
        explicacao: 'Grau térmico e tipo (cobre, platina, irídio) mudam por motorização. Vela errada causa falha de ignição.',
        pergunta: 'Confirme a motorização exata (ex.: 1.0 12v, 1.6 8v, 1.6 16v) antes de comprar.',
        variantes: []
    }
];

function regraVariacaoPeca(nomePeca) {
    return VARIACOES_PECAS.find(r => r.padrao.test(nomePeca || '')) || null;
}
function varianteConfirmada(nomePeca) {
    try {
        const chave = (typeof chaveV === 'function') ? chaveV('variante_' + _normAfiliado(nomePeca)) : null;
        return chave ? localStorage.getItem(chave) : null;
    } catch (e) { return null; }
}
function salvarVarianteConfirmada(nomePeca, varianteId) {
    try {
        const chave = (typeof chaveV === 'function') ? chaveV('variante_' + _normAfiliado(nomePeca)) : null;
        if (chave) localStorage.setItem(chave, varianteId);
    } catch (e) {}
}
// Nível de certeza para exibir ao usuário.
function nivelCertezaPeca(nomePeca) {
    // Disco de freio: consulta a base de aplicações do veículo.
    const _ehDisco = /disco de freio/i.test(nomePeca || '');
    const _ehPastilha = /pastilha/i.test(nomePeca || '');
    const _ehBateria = /bateria/i.test(nomePeca || '');
    const _ehCorreia = /correia dentada/i.test(nomePeca || '');
    if ((_ehDisco || _ehPastilha || _ehBateria || _ehCorreia) && typeof opcoesDiscoVeiculo === 'function') {
        const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
        const opcoes = _ehDisco ? opcoesDiscoVeiculo(v) : _ehPastilha ? opcoesPastilhaVeiculo(v) : _ehBateria ? opcoesBateriaVeiculo(v) : opcoesCorreiaVeiculo(v);
        if (opcoes && opcoes.length === 1 && opcoes.incerto) {
            // Uma opção provável, mas ano/motor não informados: avisar a
            // variação em vez de confirmar a peça.
            return { nivel: 'variacao', regra: Object.assign({}, regraVariacaoPeca(nomePeca), {
                titulo: 'Confirme antes de comprar (' + opcoes.incerto + ')',
                explicacao: 'Pela base de aplicações, a opção provável é ' + opcoes[0].rotulo + ', mas sem ' + opcoes.incerto + ' não dá para confirmar a variante exata.',
                variantes: [{ id: 'base-0', rotulo: opcoes[0].rotulo, termo: opcoes[0].termo }]
            }) };
        }
        if (opcoes && opcoes.length === 1) {
            return { nivel: 'confirmada', regra: regraVariacaoPeca(nomePeca),
                     variante: { id: 'base', rotulo: opcoes[0].rotulo + ' (base de aplicações)', termo: opcoes[0].termo } };
        }
        if (opcoes && opcoes.length > 1) {
            const regraBase = regraVariacaoPeca(nomePeca);
            const confirmada = varianteConfirmada(nomePeca);
            const escolhida = opcoes.find((o, i) => confirmada === 'base-' + i);
            if (escolhida) return { nivel: 'confirmada', regra: regraBase,
                variante: { id: confirmada, rotulo: escolhida.rotulo, termo: escolhida.termo } };
            return { nivel: 'variacao', regra: Object.assign({}, regraBase, {
                titulo: 'Seu carro tem ' + opcoes.length + ' opções possíveis desta peça',
                explicacao: 'Para o seu modelo/ano existem: ' + opcoes.map(o => o.rotulo).join(' ou ') + '. Comprar o outro não encaixa.',
                variantes: opcoes.map((o, i) => ({ id: 'base-' + i, rotulo: o.rotulo, termo: o.termo }))
            }) };
        }
    }
    // Amortecedor: o proprio item ja diz dianteiro/traseiro e a busca ja
    // vai filtrada pelo veiculo cadastrado (marca/modelo/ano/motor).
    // Avisar "varia" aqui era ruido: nao ha escolha restante.
    if (/amortecedor/i.test(nomePeca || '')) return { nivel: 'generica', regra: null };
    const regra = regraVariacaoPeca(nomePeca);
    if (!regra) return { nivel: 'generica', regra: null };
    const confirmada = varianteConfirmada(nomePeca);
    if (confirmada) {
        const variante = regra.variantes.find(v => v.id === confirmada) || null;
        return { nivel: 'confirmada', regra, variante };
    }
    return { nivel: 'variacao', regra };
}
// Termo de busca refinado quando a variante é conhecida.
function termoPecaComVariante(nomePeca) {
    const certeza = nivelCertezaPeca(nomePeca);
    if (certeza.nivel === 'confirmada' && certeza.variante) return certeza.variante.termo;
    return nomePeca;
}
// Decodifica o básico do VIN/chassi: fabricante, ano-modelo e planta.
// Não resolve variação de fornecedor — serve para confirmar ano/modelo.
function decodificarVin(vin) {
    const v = String(vin || '').toUpperCase().trim();
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v)) return null;
    const anos = { A:2010,B:2011,C:2012,D:2013,E:2014,F:2015,G:2016,H:2017,J:2018,K:2019,L:2020,M:2021,N:2022,P:2023,R:2024,S:2025,T:2026,V:2027,W:2028,X:2029,Y:2030,1:2031,2:2032,3:2033,4:2034,5:2035,6:2036,7:2037,8:2038,9:2039 };
    return {
        wmi: v.substring(0, 3),
        anoModelo: anos[v[9]] || null,
        planta: v[10],
        sequencial: v.substring(11)
    };
}
