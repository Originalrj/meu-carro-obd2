// Testes do cruzamento OSM x registro ANP e da confirmação de posto do
// abastecimento (ui.js), sem navegador: stubs mínimos de DOM/storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregarUI(opcoes) {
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
        chaveV: (nome) => 'car_' + nome,
        escapeHtml: (s) => String(s ?? ''),
        abastecimentos: [],
        fetch: (opcoes && opcoes.fetch) || (async () => { throw new Error('sem rede'); }),
        __armazenamento: armazenamento
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8');
    vm.runInContext(codigo +
        '\n;globalThis.__setPostosProximos = (v) => { postosProximos = v; };' +
        '\n;globalThis.__UF_POR_ESTADO = UF_POR_ESTADO;',
        ctx, { filename: 'ui.js' });
    return ctx;
}

// Origem: centro de Tatuí/SP. ~111 m por 0,001 de latitude.
const ORIGEM = { lat: -23.3497, lng: -47.8561 };
function postoOSM(extra) {
    return {
        id: 'node/1', lat: ORIGEM.lat, lng: ORIGEM.lng, nome: 'Posto Central',
        marca: '', bandeira: '', endereco: '', horario: '', telefone: '', site: '',
        dist: 0, ...extra
    };
}
function postoANP(extra) {
    return {
        nome: 'Auto Posto Central de Tatui', bandeira: 'VIBRA',
        endereco: 'Rua Sao Bento, 287 — Centro',
        lat: ORIGEM.lat + 0.001, lng: ORIGEM.lng, // ~111 m do OSM
        produtos: ['Gasolina', 'Etanol'], ...extra
    };
}

test('cruzarPostosANP: match por distância ganha selo e completa bandeira/endereço', () => {
    const c = carregarUI();
    const r = c.cruzarPostosANP([postoOSM()], [postoANP()], ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r.length, 1);
    assert.equal(r[0].anpConfirmado, true);
    assert.equal(r[0].marca, 'Petrobras/BR'); // VIBRA -> bandeira da testeira
    assert.equal(r[0].endereco, 'Rua Sao Bento, 287 — Centro');
    assert.deepEqual([...r[0].produtos], ['Gasolina', 'Etanol']);
    assert.match(c.seloANPHtml(r[0], false), /✓ ANP/);
});

test('cruzarPostosANP: match por nome quando a ANP não tem coordenadas', () => {
    const c = carregarUI();
    const osm = postoOSM({ nome: 'Posto Comendador', lat: ORIGEM.lat + 0.05 }); // longe
    const anp = postoANP({ nome: 'Auto Posto Comendador - Mercado', bandeira: 'BANDEIRA BRANCA', lat: null, lng: null });
    const r = c.cruzarPostosANP([osm], [anp], ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r.length, 1);
    assert.equal(r[0].anpConfirmado, true);
    assert.equal(r[0].marca, ''); // bandeira branca = sem bandeira
});

test('cruzarPostosANP: match por endereço (mesma rua e número)', () => {
    const c = carregarUI();
    const osm = postoOSM({ nome: 'Posto do Zé', endereco: 'Rua São Bento, 287 — Centro', lat: ORIGEM.lat + 0.05 });
    const anp = postoANP({ nome: 'Tres Irmaos Comercio de Combustiveis', lat: null, lng: null });
    const r = c.cruzarPostosANP([osm], [anp], ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r[0].anpConfirmado, true);
});

test('cruzarPostosANP: bandeira sozinha não confirma', () => {
    const c = carregarUI();
    const osm = postoOSM({ nome: 'Posto Ipiranga', marca: 'Ipiranga', lat: ORIGEM.lat + 0.05 });
    const anp = postoANP({ nome: 'Auto Posto Avenida', bandeira: 'IPIRANGA', lat: null, lng: null, endereco: 'Avenida Outra, 900' });
    const r = c.cruzarPostosANP([osm], [anp], ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r[0].anpConfirmado, false);
});

test('cruzarPostosANP: genérico sem nome/marca/endereço e sem ANP não aparece', () => {
    const c = carregarUI();
    const generico = postoOSM({ nome: 'Posto', lat: ORIGEM.lat + 0.02 });
    const comNome = postoOSM({ id: 'node/2', nome: 'Posto Avenida', lat: ORIGEM.lat + 0.03, dist: 3000 });
    const r = c.cruzarPostosANP([generico, comNome], [postoANP()], ORIGEM.lat, ORIGEM.lng, 5000);
    // O genérico some; o com nome fica no fim, não confirmado; o ANP com
    // coordenadas que não estava no OSM entra confirmado.
    assert.equal(r.length, 2);
    assert.equal(r[0].fonte, 'anp');
    assert.equal(r[0].anpConfirmado, true);
    assert.equal(r[1].nome, 'Posto Avenida');
    assert.equal(r[1].anpConfirmado, false);
    assert.match(c.seloANPHtml(r[1], false), /não confirmado na ANP/);
});

test('cruzarPostosANP: genérico confirmado por distância aparece com nome da ANP', () => {
    const c = carregarUI();
    const generico = postoOSM({ nome: 'Posto' });
    const r = c.cruzarPostosANP([generico], [postoANP()], ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r.length, 1);
    assert.equal(r[0].nome, 'Auto Posto Central de Tatui');
    assert.equal(r[0].anpConfirmado, true);
});

test('cruzarPostosANP: posto ANP fora do raio não entra; dentro entra', () => {
    const c = carregarUI();
    const longe = postoANP({ lat: ORIGEM.lat + 0.2 }); // ~22 km
    assert.equal(c.cruzarPostosANP([], [longe], ORIGEM.lat, ORIGEM.lng, 5000).length, 0);
    assert.equal(c.cruzarPostosANP([], [longe], ORIGEM.lat, ORIGEM.lng, 30000).length, 1);
});

test('cruzarPostosANP: falha da ANP (null) mantém a lista sem selos e sem esconder', () => {
    const c = carregarUI();
    const lista = [postoOSM({ nome: 'Posto' }), postoOSM({ id: 'node/2', nome: 'Posto Avenida' })];
    const r = c.cruzarPostosANP(lista, null, ORIGEM.lat, ORIGEM.lng, 5000);
    assert.equal(r.length, 2);
    assert.equal(r[0].anpConfirmado, undefined);
    assert.equal(c.seloANPHtml(r[0], false), '');
});

test('buscarPostosANP: normaliza, usa cache e falha vira null (não [])', async () => {
    let chamadas = 0;
    const c = carregarUI({
        fetch: async (url) => {
            chamadas++;
            assert.match(url, /postos-anp\?municipio=TATUI&uf=SP/);
            return {
                ok: true,
                json: async () => ({
                    postos: [
                        { nome: 'Auto Posto Aviacao de Tatui', bandeira: 'BANDEIRA BRANCA', endereco: 'Rua Ayrton Senna, 41', lat: -23.3310485, lng: -47.85, produtos: ['Gasolina'] },
                        { nome: 'Sem Coordenada', bandeira: 'IPIRANGA', endereco: '', lat: null, lng: null, produtos: [] }
                    ]
                })
            };
        }
    });
    const lista = await c.buscarPostosANP('TATUI', 'SP');
    assert.equal(lista.length, 2);
    assert.equal(lista[1].lat, null);
    const deNovo = await c.buscarPostosANP('TATUI', 'SP');
    assert.equal(deNovo.length, 2);
    assert.equal(chamadas, 1); // segunda veio do cache local

    const c2 = carregarUI({ fetch: async () => ({ ok: false, status: 502 }) });
    assert.equal(await c2.buscarPostosANP('TATUI', 'SP'), null);
    const c3 = carregarUI();
    assert.equal(await c3.buscarPostosANP('TATUI', 'SP'), null); // offline
});

test('nomePostoConfirmadoPerto: só confirmado a até 300 m nomeia o abastecimento', () => {
    const c = carregarUI();
    c.__setPostosProximos([
        { nome: 'Posto Confirmado', lat: ORIGEM.lat + 0.001, lng: ORIGEM.lng, anpConfirmado: true },
        { nome: 'Posto Sem Confirmacao', lat: ORIGEM.lat, lng: ORIGEM.lng, anpConfirmado: false }
    ]);
    assert.equal(c.nomePostoConfirmadoPerto(ORIGEM.lat, ORIGEM.lng), 'Posto Confirmado');
    assert.equal(c.nomePostoConfirmadoPerto(ORIGEM.lat + 0.05, ORIGEM.lng), '');
});

test('abastecimentoPrecisaConfirmarPosto: sem nome, longe, revisado e outra área', () => {
    const c = carregarUI();
    const confirmados = [{ nome: 'Auto Posto Aviacao', lat: ORIGEM.lat, lng: ORIGEM.lng, anpConfirmado: true }];
    // Com geo e sem nome: confirma.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto({ posto: '', geo: { ...ORIGEM } }, confirmados), true);
    // Com nome e ponto a ~1,1 km do confirmado mais perto: confirma.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto(
        { posto: 'Aviação', geo: { lat: ORIGEM.lat + 0.01, lng: ORIGEM.lng } }, confirmados), true);
    // Com nome e ponto junto do posto: não.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto(
        { posto: 'Aviação', geo: { lat: ORIGEM.lat + 0.001, lng: ORIGEM.lng } }, confirmados), false);
    // Já revisado/ignorado por ele: não volta a avisar.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto(
        { posto: '', geo: { ...ORIGEM }, postoConfirmadoIgnorado: true }, confirmados), false);
    assert.equal(c.abastecimentoPrecisaConfirmarPosto(
        { posto: 'Aviação', geo: { lat: ORIGEM.lat + 0.01, lng: ORIGEM.lng }, postoConfirmado: true }, confirmados), false);
    // Confirmados de outra área (>15 km): não julga registro com nome.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto(
        { posto: 'Aviação', geo: { lat: ORIGEM.lat + 0.5, lng: ORIGEM.lng } }, confirmados), false);
    // Sem geo: nada a confirmar.
    assert.equal(c.abastecimentoPrecisaConfirmarPosto({ posto: '', geo: null }, confirmados), false);
});

test('montarEdicaoAbastecimento: posto escolhido, manter, remover — sem perder campos', () => {
    const c = carregarUI();
    const registro = {
        data: '2027-01-01T10:00:00.000Z', litros: 30, km: 155000, posto: '',
        precoLitro: 5.89, custoTotal: 176.7, geo: { lat: -23.36, lng: -47.87 },
        snapshot: { fuelTrimLTFT: 2.1 }
    };
    const escolhido = { nome: 'Auto Posto Aviacao de Tatui', lat: -23.3310485, lng: -47.8501234 };
    const comPosto = c.montarEdicaoAbastecimento(registro, { posto: escolhido.nome, geoOpcao: 'posto', postoEscolhido: escolhido });
    assert.equal(comPosto.posto, escolhido.nome);
    assert.deepEqual({ ...comPosto.geo }, { lat: -23.331049, lng: -47.850123 });
    assert.equal(comPosto.litros, 30);
    assert.equal(comPosto.snapshot.fuelTrimLTFT, 2.1);
    assert.equal(comPosto.postoConfirmado, true);
    assert.equal(registro.posto, ''); // original intacto

    const manter = c.montarEdicaoAbastecimento(registro, { posto: 'Comendador', geoOpcao: 'manter' });
    assert.deepEqual({ ...manter.geo }, { lat: -23.36, lng: -47.87 });

    const remover = c.montarEdicaoAbastecimento(registro, { posto: 'Comendador', geoOpcao: 'remover' });
    assert.equal(remover.geo, null);

    // 'posto' sem coordenadas válidas mantém a atual em vez de inventar.
    const semCoord = c.montarEdicaoAbastecimento(registro, { posto: 'X', geoOpcao: 'posto', postoEscolhido: { nome: 'X', lat: null, lng: null } });
    assert.deepEqual({ ...semCoord.geo }, { lat: -23.36, lng: -47.87 });
});

test('avaliarLocalAbastecimento: longe pergunta, perto não, ANP fora usa OSM', () => {
    const c = carregarUI();
    const cruzados = [
        { nome: 'Confirmado Perto', lat: ORIGEM.lat + 0.001, lng: ORIGEM.lng, anpConfirmado: true },
        { nome: 'Confirmado Longe', lat: ORIGEM.lat + 0.05, lng: ORIGEM.lng, anpConfirmado: true }
    ];
    assert.equal(c.avaliarLocalAbastecimento(ORIGEM, cruzados, true).longe, false);
    assert.equal(c.avaliarLocalAbastecimento({ lat: ORIGEM.lat + 0.02, lng: ORIGEM.lng }, cruzados, true).longe, true);
    // ANP fora, mas posto do OSM a ~111 m: não pergunta.
    const soOSM = [{ nome: 'Posto OSM', lat: ORIGEM.lat + 0.001, lng: ORIGEM.lng }];
    assert.equal(c.avaliarLocalAbastecimento(ORIGEM, soOSM, false).longe, false);
    // ANP fora e nenhum posto por perto: pergunta.
    assert.equal(c.avaliarLocalAbastecimento({ lat: ORIGEM.lat + 0.02, lng: ORIGEM.lng }, soOSM, false).longe, true);
    // Sem GPS: não pergunta (não há o que julgar).
    assert.equal(c.avaliarLocalAbastecimento(null, cruzados, true).longe, false);
});

test('bandeiraANPExibicao e UF_POR_ESTADO', () => {
    const c = carregarUI();
    assert.equal(c.bandeiraANPExibicao('VIBRA'), 'Petrobras/BR');
    assert.equal(c.bandeiraANPExibicao('RAIZEN'), 'Shell');
    assert.equal(c.bandeiraANPExibicao('BANDEIRA BRANCA'), '');
    assert.equal(c.bandeiraANPExibicao('IPIRANGA'), 'Ipiranga');
    assert.equal(c.__UF_POR_ESTADO['SAO PAULO'], 'SP');
    assert.equal(Object.keys(c.__UF_POR_ESTADO).length, 27);
});
