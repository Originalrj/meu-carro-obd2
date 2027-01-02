// Testes da foto da nota (nota-foto.js): extração do texto do OCR e
// casamento com o catálogo real de manutenção (ui.js), sem navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregar() {
    const armazenamento = new Map();
    const ctx = {
        console,
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {},
            createElement: () => ({ style: {}, setAttribute() {}, querySelector: () => null })
        },
        localStorage: {
            getItem: (k) => (armazenamento.has(k) ? armazenamento.get(k) : null),
            setItem: (k, v) => armazenamento.set(k, String(v)),
            removeItem: (k) => armazenamento.delete(k),
            key: () => null,
            length: 0
        },
        navigator: {},
        setTimeout, clearTimeout, setInterval, clearInterval,
        AbortController,
        showToast() {},
        escapeHtml: (s) => String(s ?? ''),
        abastecimentos: [],
        fetch: async () => { throw new Error('sem rede'); }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    const ui = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8');
    const nota = fs.readFileSync(path.join(__dirname, '..', 'nota-foto.js'), 'utf8');
    vm.runInContext(ui + '\n' + nota +
        '\n;globalThis.__CATALOGO = CATALOGO_MANUTENCAO;' +
        '\n;globalThis.__ALIASES = ALIASES_CATALOGO_MANUTENCAO;',
        ctx, { filename: 'ui+nota-foto.js' });
    return ctx;
}
const c = carregar();
const HOJE = { hojeISO: '2027-01-02' };
const extrair = (texto) => c.extrairDadosNota(texto, c.__CATALOGO, c.__ALIASES, HOJE);
const ids = (dados) => [...dados.itens.map(i => i.catalogoId)];

test('nota de oficina completa: peças, valores, mão de obra, total, data, oficina e KM', () => {
    const d = extrair([
        'OFICINA DO ZÉ AUTO CENTER LTDA',
        'CNPJ 12.345.678/0001-90',
        'Rua das Flores, 123 - Tatui/SP',
        'ORDEM DE SERVIÇO Nº 456',
        'Data: 28/12/2026',
        'Cliente: Welberty',
        'Veículo: Gol 2019 Placa ABC1D23 KM: 155.755',
        'DESCRIÇÃO QTD VL UNIT VL TOTAL',
        'PASTILHA FREIO DIANT 1 180,00 180,00',
        'DISCO FREIO DIANTEIRO (PAR) 1 320,00 320,00',
        'FLUIDO FREIO DOT4 1 45,90 45,90',
        'MÃO DE OBRA 150,00',
        'SUBTOTAL 695,90',
        'DESCONTO 0,00',
        'VALOR TOTAL R$ 695,90',
        'Forma de pagamento: Pix',
        'Próxima troca: 165.755 km'
    ].join('\n'));
    assert.deepEqual(ids(d).sort(), ['disco_freio', 'fluido_freio', 'pastilha_dianteira']);
    const pastilha = d.itens.find(i => i.catalogoId === 'pastilha_dianteira');
    assert.equal(pastilha.nome, 'Pastilha de Freio Dianteira');
    assert.equal(pastilha.categoria, 'Freios');
    assert.equal(pastilha.valor, 180);
    assert.equal(d.maoDeObra, 150);
    assert.equal(d.total, 695.9);
    assert.equal(d.data, '2026-12-28');
    assert.equal(d.oficina, 'Oficina do Zé Auto Center');
    assert.equal(d.km, 155755); // não o da próxima troca
});

test('óleo + filtro de óleo viram um item só, somando os valores', () => {
    const d = extrair([
        'AUTO PEÇAS CENTRAL',
        'Data de emissão: 02/01/2027',
        'OLEO MOTOR 5W30 SINTETICO 4 32,50 130,00',
        'FILTRO DE OLEO 1 28,00 28,00',
        'TOTAL A PAGAR 158,00'
    ].join('\n'));
    assert.equal(d.itens.length, 1);
    assert.equal(d.itens[0].catalogoId, 'oleo_motor');
    assert.equal(d.itens[0].valor, 158);
    assert.equal(d.total, 158);
    assert.equal(d.data, '2027-01-02');
    assert.equal(d.oficina, 'Auto Peças Central');
    const pre = c.montarPreenchimentoNota(d, 0, 155755, '2027-01-02');
    assert.equal(pre.item, 'Óleo do Motor com Filtro');
    assert.equal(pre.sistema, 'Motor & Transmissão');
    assert.equal(pre.custoPeca, 158);
    assert.equal(pre.km, 155755); // sem KM na nota: KM atual do veículo
    assert.equal(pre.data, '2027-01-02');
});

test('peça fora do catálogo vira texto livre; bateria casa e acha a marca; milhar com ponto', () => {
    const d = extrair([
        'CENTRO AUTOMOTIVO BOA PRAÇA',
        '15/12/2026',
        'SENSOR DE ESTACIONAMENTO 1 250,00 250,00',
        'BATERIA 60AH MOURA 1 549,90 549,90',
        'KIT EMBREAGEM COMPLETO 1 1.250,00 1.250,00',
        'TOTAL 2.049,90'
    ].join('\n'));
    const sensor = d.itens.find(i => i.descricaoOriginal.includes('SENSOR'));
    assert.equal(sensor.catalogoId, null);
    assert.equal(sensor.nome, 'SENSOR DE ESTACIONAMENTO');
    assert.equal(sensor.valor, 250);
    const bateria = d.itens.find(i => i.catalogoId === 'bateria');
    assert.equal(bateria.marca, 'Moura');
    assert.equal(bateria.valor, 549.9);
    assert.equal(d.total, 2049.9);
});

test('exclusões: traseira, câmbio, coxim e alternador não casam com o catálogo errado', () => {
    const casa = (desc) => c.casarItemCatalogoNota(desc, c.__CATALOGO, c.__ALIASES);
    assert.equal(casa('PASTILHA DE FREIO TRASEIRA'), null);
    assert.equal(casa('OLEO DO CAMBIO AUTOMATICO'), null);
    assert.equal(casa('COXIM DO AMORTECEDOR DIANTEIRO'), null);
    assert.equal(casa('CORREIA DO ALTERNADOR'), null);
    assert.equal(casa('CABO DE BATERIA'), null);
    assert.equal(casa('FILTRO'), null);   // ambíguo
    assert.equal(casa('CORREIA'), null);  // ambíguo
});

test('abreviações e sinônimos de nota casam com o item certo', () => {
    const casa = (desc) => {
        const r = c.casarItemCatalogoNota(desc, c.__CATALOGO, c.__ALIASES);
        return r ? r.id : null;
    };
    assert.equal(casa('AMORTECEDOR DIANT'), 'amortecedores');
    assert.equal(casa('FILTRO AR COND'), 'filtro_cabine');
    assert.equal(casa('FILTRO DE AR'), 'filtro_ar_motor');
    assert.equal(casa('FILTRO COMB'), 'filtro_combustivel');
    assert.equal(casa('TENSOR CORREIA'), 'tensor_correia');
    assert.equal(casa('KIT CORREIA DENTADA'), 'correia_dentada');
    assert.equal(casa('VELAS NGK'), 'velas');
    assert.equal(casa('BOBINA IGNICAO'), 'bobina');
    assert.equal(casa('BOMBA DAGUA'), 'bomba_dagua');
    assert.equal(casa('0LEO M0TOR 5W30'), 'oleo_motor'); // confusão do OCR
});

test('data: vencimento e futura são descartadas; por extenso funciona', () => {
    const d = extrair([
        'OFICINA EXEMPLO',
        'Data: 10 de dezembro de 2026',
        'Vencimento: 10/01/2027',
        'BATERIA 400,00'
    ].join('\n'));
    assert.equal(d.data, '2026-12-10');
    const futura = extrair('OFICINA EXEMPLO\nData: 28/12/2027\nBATERIA 400,00');
    assert.equal(futura.data, null);
    const invalida = extrair('OFICINA EXEMPLO\nData: 31/02/2026\nBATERIA 400,00');
    assert.equal(invalida.data, null);
});

test('KM: ignora km/l e intervalo; sem KM na nota devolve null', () => {
    const d = extrair([
        'OFICINA EXEMPLO',
        'Consumo medio 12,5 km/l',
        'Troca a cada 10.000 km',
        'BATERIA 400,00'
    ].join('\n'));
    assert.equal(d.km, null);
    const comKm = extrair('OFICINA EXEMPLO\nQuilometragem: 98.432\nBATERIA 400,00');
    assert.equal(comKm.km, 98432);
    // Ano do carro na mesma linha não vira KM.
    const anoEKm = extrair('OFICINA EXEMPLO\nVeiculo: Gol 2019 KM: 155.755\nBATERIA 400,00');
    assert.equal(anoEKm.km, 155755);
});

test('total na linha seguinte e subtotal não vira total', () => {
    const d = extrair([
        'OFICINA EXEMPLO',
        'PASTILHA FREIO DIANT 180,00',
        'SUBTOTAL 180,00',
        'VALOR TOTAL',
        'R$ 180,00'
    ].join('\n'));
    assert.equal(d.total, 180);
    assert.equal(d.itens.length, 1);
});

test('pré-preenchimento com vários itens: outros vão para as notas, nada some', () => {
    const d = extrair([
        'OFICINA EXEMPLO',
        'Data: 20/12/2026',
        'PASTILHA FREIO DIANT 180,00',
        'DISCO FREIO 320,00',
        'MÃO DE OBRA 150,00',
        'VALOR TOTAL 650,00'
    ].join('\n'));
    const pre = c.montarPreenchimentoNota(d, 0, 100000, '2027-01-02');
    assert.equal(pre.custoMao, 150);
    assert.match(pre.notas, /Outros itens da mesma nota/);
    assert.match(pre.notas, /Total da nota: R\$ 650,00/);
    // Tocar no outro item troca peça e custo do formulário.
    const outro = d.itens.findIndex(i => i.catalogoId !== d.itens[0].catalogoId);
    const pre2 = c.montarPreenchimentoNota(d, outro, 100000, '2027-01-02');
    assert.notEqual(pre2.item, pre.item);
    assert.equal(pre2.custoPeca, d.itens[outro].valor);
});

test('texto vazio ou ruído não inventa item, valor nem data', () => {
    const d = extrair('*** obrigado pela preferencia ***\nvolte sempre');
    assert.equal(d.itens.length, 0);
    assert.equal(d.total, null);
    assert.equal(d.data, null);
    assert.equal(c.extrairDadosNota('', c.__CATALOGO, c.__ALIASES, HOJE).itens.length, 0);
});

test('parseValorNota nos formatos da nota brasileira', () => {
    assert.equal(c.parseValorNota('1.234,56'), 1234.56);
    assert.equal(c.parseValorNota('180,00'), 180);
    assert.equal(c.parseValorNota('R$ 45,90'), 45.9);
    assert.equal(c.parseValorNota('45.90'), 45.9);
    assert.equal(c.parseValorNota('abc'), null);
    assert.equal(c.parseValorNota(''), null);
});

test('backup: foto válida passa, inválida é descartada; backup antigo sem fotos não quebra', () => {
    const boa = { id: 'foto_abc12345', mime: 'image/jpeg', dados: 'aGVsbG8=' };
    assert.deepEqual({ ...c.validarFotoNotaBackup(boa) }, boa);
    assert.equal(c.validarFotoNotaBackup({ id: '../etc', mime: 'image/jpeg', dados: 'aGVsbG8=' }), null);
    assert.equal(c.validarFotoNotaBackup({ id: 'foto_abc12345', mime: 'text/html', dados: 'aGVsbG8=' }), null);
    assert.equal(c.validarFotoNotaBackup({ id: 'foto_abc12345', mime: 'image/jpeg', dados: 'não é base64!' }), null);
    assert.equal(c.validarFotoNotaBackup(null), null);

    const base = {
        vehicles: [{ id: 'v1', marca: 'Volkswagen', modelo: 'Gol', ano: '2019' }],
        activeIdx: 0,
        registrosManutencao: [{ item: 'Bateria', data: '2026-12-01', km: 150000, fotoNotaId: 'foto_abc12345' }]
    };
    const antigo = c.normalizarBackup(base);
    assert.equal(antigo.fotosNota, null); // sem fotos: restaura como antes
    assert.equal(antigo.registrosManutencao[0].fotoNotaId, 'foto_abc12345');

    const comFotos = c.normalizarBackup({ ...base, fotosNota: [boa, { id: 'x', mime: 'image/jpeg', dados: 'aGVsbG8=' }] });
    assert.equal(comFotos.fotosNota.length, 1);
    assert.equal(comFotos.fotosNota[0].id, 'foto_abc12345');
});
