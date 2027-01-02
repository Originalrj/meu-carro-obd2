// Testes da detecção de abastecimento pelo nível do tanque (obd2.js +
// ui.js, mesma ordem do index.html), sem navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregarApp(veiculo) {
    const armazenamento = new Map();
    if (veiculo) {
        armazenamento.set('car_vehicles', JSON.stringify([veiculo]));
        armazenamento.set('car_active_idx', '0');
    }
    const elemento = () => ({
        style: {}, innerHTML: '', textContent: '', value: '',
        setAttribute() {}, querySelector: () => null,
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        addEventListener() {}
    });
    const ctx = {
        console,
        setTimeout, clearTimeout, setInterval, clearInterval,
        AbortController,
        fetch: async () => ({ ok: true, json: async () => [] }),
        document: {
            getElementById: (id) => (String(id).startsWith('confirmar-abast-') ? elemento() : null),
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {},
            createElement: elemento,
            body: { appendChild() {} },
            visibilityState: 'visible'
        },
        localStorage: {
            getItem: (k) => (armazenamento.has(k) ? armazenamento.get(k) : null),
            setItem: (k, v) => armazenamento.set(k, String(v)),
            removeItem: (k) => armazenamento.delete(k),
            key: (i) => [...armazenamento.keys()][i] ?? null,
            get length() { return armazenamento.size; }
        },
        navigator: {},
        indexedDB: { open() { throw new Error('IndexedDB indisponível no teste'); } },
        AGXLogger: { log() {}, sensorReadings() {}, dtcScan() {}, dtcIncompativel() {}, error() {}, userAction() {} },
        showToast() {},
        __armazenamento: armazenamento
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    for (const arquivo of ['anomaly-db.js', 'obd2.js', 'ui.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'),
            ctx, { filename: arquivo });
    }
    // abastecimentos é `let` do obd2.js: expõe leitura/escrita para o teste.
    vm.runInContext(
        ';globalThis.__getAbastecimentos = () => abastecimentos;' +
        ';globalThis.__setAbastecimentos = (v) => { abastecimentos = v; };',
        ctx);
    return ctx;
}

const GOL = { id: 'v1', marca: 'Volkswagen', modelo: 'Gol 1.6', ano: '2019', km: 155000, tanqueCapacidade: '55' };

test('avaliarSubidaNivel: subida >= 8 dispara, oscilação não', () => {
    const c = carregarApp(GOL);
    const baseline = { nivel: 30, em: Date.now(), km: 155000 };
    assert.equal(c.avaliarSubidaNivel(baseline, 55, null).acao, 'pendencia');
    assert.equal(c.avaliarSubidaNivel(baseline, 38, null).acao, 'pendencia'); // exatamente 8
    assert.equal(c.avaliarSubidaNivel(baseline, 33, null).acao, 'aguardar'); // subida em curso/oscilação
    assert.equal(c.avaliarSubidaNivel(baseline, 31.5, null).acao, 'baseline'); // oscilação pequena
    assert.equal(c.avaliarSubidaNivel(baseline, 28, null).acao, 'baseline'); // consumo
    assert.equal(c.avaliarSubidaNivel(null, 40, null).acao, 'baseline'); // primeira leitura
    assert.equal(c.avaliarSubidaNivel(baseline, 101, null).acao, 'ignorar');
    assert.equal(c.avaliarSubidaNivel(baseline, NaN, null).acao, 'ignorar');
    // Já há pendência: não cria outra.
    assert.equal(c.avaliarSubidaNivel(baseline, 80, { id: 'x' }).acao, 'aguardar');
    // Baseline velho demais: recomeça sem disparar.
    const velho = { nivel: 20, em: Date.now() - 20 * 24 * 3600 * 1000 };
    assert.equal(c.avaliarSubidaNivel(velho, 90, null).acao, 'baseline');
});

test('registrarLeituraNivelCombustivel: baseline persiste e subida gradual acumula', async () => {
    const c = carregarApp(GOL);
    c.registrarLeituraNivelCombustivel(30);
    assert.equal(c.lerBaselineNivel().nivel, 30);
    // Abastecendo com leituras seguidas: +3, +3, +3 acumula contra o
    // baseline (não acompanha a subida) e dispara ao passar de 8.
    c.registrarLeituraNivelCombustivel(33);
    c.registrarLeituraNivelCombustivel(36);
    assert.equal(c.lerPendenciaAbastecimento(), null);
    c.registrarLeituraNivelCombustivel(39);
    // detectarAbastecimento é assíncrono (GPS/posto), mas a pendência é
    // gravada antes de qualquer await.
    const p = c.lerPendenciaAbastecimento();
    assert.ok(p);
    assert.equal(p.nivelAntes, 30);
    assert.equal(p.nivelDepois, 39);
    assert.equal(p.deltaPct, 9);
    assert.equal(p.litrosEstimados, 5); // 9% de 55 L = 4,95 -> 5,0
    assert.equal(p.capacidade, 55);
    assert.equal(p.fonteCapacidade, 'perfil');
    // Anti-repetição: leitura seguinte não cria outra pendência nem mexe
    // no baseline enquanto ele não decide.
    c.registrarLeituraNivelCombustivel(60);
    assert.equal(c.lerPendenciaAbastecimento().id, p.id);
    assert.equal(c.lerBaselineNivel().nivel, 30);
    // Nada foi registrado sem confirmação.
    assert.equal(c.__getAbastecimentos().length, 0);
});

test('descartar atualiza baseline e a mesma subida não dispara de novo', () => {
    const c = carregarApp(GOL);
    c.registrarLeituraNivelCombustivel(30);
    c.registrarLeituraNivelCombustivel(70);
    assert.ok(c.lerPendenciaAbastecimento());
    c.descartarPendenciaAbastecimento();
    assert.equal(c.lerPendenciaAbastecimento(), null);
    assert.equal(c.lerBaselineNivel().nivel, 70);
    c.registrarLeituraNivelCombustivel(71);
    assert.equal(c.lerPendenciaAbastecimento(), null);
    assert.equal(c.__getAbastecimentos().length, 0);
});

test('confirmar registra com valores da tela, limpa pendência e baseline', () => {
    const c = carregarApp(GOL);
    c.__setAbastecimentos([{ data: '2026-12-20T10:00:00.000Z', litros: 30, precoLitro: 5.79, posto: 'Comendador' }]);
    c.registrarLeituraNivelCombustivel(25);
    c.registrarLeituraNivelCombustivel(75); // +50 pontos, ~27,5 L estimados
    const p = c.lerPendenciaAbastecimento();
    assert.equal(p.litrosEstimados, 27.5);
    assert.equal(p.precoSugerido, 5.79); // último preço dele
    assert.match(p.fontePreco, /último preço/);

    // Modal não existe no stub: simula os campos que confirmar lê.
    const campos = {
        'confirmar-abast-litros': { value: '28,4', addEventListener() {} },
        'confirmar-abast-preco': { value: '5,89', addEventListener() {} },
        'confirmar-abast-total': { value: '167,28', addEventListener() {} },
        'confirmar-abast-posto': { value: 'Auto Posto Aviacao de Tatui' },
        'confirmar-abast-km': { value: '155320' },
        'modal-confirmar-abast': { remove() {} }
    };
    c.document.getElementById = (id) => campos[id] || null;
    c.confirmarPendenciaAbastecimento();

    const lista = c.__getAbastecimentos();
    assert.equal(lista.length, 2);
    const novo = lista[1];
    assert.equal(novo.litros, 28.4);
    assert.equal(novo.precoLitro, 5.89);
    assert.equal(novo.custoTotal, 167.28);
    assert.equal(novo.posto, 'Auto Posto Aviacao de Tatui');
    assert.equal(novo.km, 155320);
    assert.equal(novo.origem, 'nivel-tanque');
    assert.equal(novo.litrosEstimadosPeloNivel, undefined); // ele corrigiu os litros
    assert.equal(c.lerPendenciaAbastecimento(), null);
    assert.equal(c.lerBaselineNivel().nivel, 75);
});

test('sem capacidade conhecida: pendência sem litros estimados, só percentual', () => {
    const semTanque = { id: 'v2', marca: 'Marca', modelo: 'Modelo Desconhecido XYZ', km: 10000, tanqueCapacidade: '' };
    const c = carregarApp(semTanque);
    assert.deepEqual({ ...c.capacidadeTanqueParaEstimativa(semTanque) }, { litros: null, fonte: null });
    c.registrarLeituraNivelCombustivel(20);
    c.registrarLeituraNivelCombustivel(80);
    const p = c.lerPendenciaAbastecimento();
    assert.ok(p);
    assert.equal(p.litrosEstimados, null);
    assert.equal(p.capacidade, null);
    assert.equal(p.deltaPct, 60);
});

test('capacidade sugerida pelo modelo quando o perfil está vazio', () => {
    const golSemPerfil = { id: 'v3', marca: 'Volkswagen', modelo: 'Gol 1.6 MSI', tanqueCapacidade: '' };
    const c = carregarApp(golSemPerfil);
    assert.deepEqual({ ...c.capacidadeTanqueParaEstimativa(golSemPerfil) }, { litros: 55, fonte: 'modelo' });
    assert.equal(c.estimarLitrosAbastecimento(40, 55), 22);
    assert.equal(c.estimarLitrosAbastecimento(40, null), null);
});

test('preço sugerido cai para referência ANP sem histórico dele', () => {
    const c = carregarApp(GOL);
    c.__setAbastecimentos([]);
    // Sem preços ANP carregados e sem histórico: nenhum preço inventado.
    assert.deepEqual({ ...c.precoSugeridoAbastecimento() }, { preco: null, fonte: null });
});

test('fatorCalibracaoTanque: média das razões, clamp 0,7–1,3, absurdo ignorado', () => {
    const c = carregarApp(GOL);
    // delta 50 pontos, tanque 55 L -> estimado 27,5; real 30,25 -> razão 1,1
    const ev = (litrosReais) => ({ nivelAntes: 25, nivelDepois: 75, litrosReais, capacidade: 55, tanqueCheio: true });
    assert.equal(c.fatorCalibracaoTanque([]), null);
    let cal = c.fatorCalibracaoTanque([ev(30.25), ev(30.25)]);
    assert.ok(Math.abs(cal.fator - 1.1) < 0.001);
    assert.equal(cal.eventos, 2);
    // Razão 1,5 (dentro do filtro, fora do clamp): fator limitado a 1,3.
    cal = c.fatorCalibracaoTanque([ev(41.25)]);
    assert.equal(cal.fator, 1.3);
    // Razão absurda (digitação errada) não entra.
    assert.equal(c.fatorCalibracaoTanque([ev(90)]), null);
    // Só os últimos 5 eventos contam.
    const muitos = [ev(27.5), ev(27.5), ev(27.5), ev(30.25), ev(30.25), ev(30.25), ev(30.25), ev(30.25)];
    cal = c.fatorCalibracaoTanque(muitos);
    assert.equal(cal.eventos, 5);
    assert.ok(Math.abs(cal.fator - 1.1) < 0.001);
});

test('estimativaLitrosCalibrada: com fator, sem calibração e sem capacidade', () => {
    const c = carregarApp(GOL);
    const eventos = [{ nivelAntes: 25, nivelDepois: 75, litrosReais: 30.25, capacidade: 55, tanqueCheio: true }];
    let est = c.estimativaLitrosCalibrada(50, 55, eventos);
    assert.equal(est.litros, 30.3); // 27,5 x 1,1
    assert.equal(est.calibrado, true);
    est = c.estimativaLitrosCalibrada(50, 55, []);
    assert.equal(est.litros, 27.5);
    assert.equal(est.calibrado, false);
    // Sem capacidade, mas com tanque cheio anterior: capacidade efetiva
    // = 30,25 / 0,5 = 60,5 L -> delta 50 dá os mesmos 30,3 L.
    est = c.estimativaLitrosCalibrada(50, null, eventos);
    assert.equal(est.litros, 30.3);
    assert.equal(est.calibrado, true);
    assert.equal(est.capacidadeEfetiva, 60.5);
    est = c.estimativaLitrosCalibrada(50, null, []);
    assert.equal(est.litros, null);
});

test('tanque cheio confirmado calibra a próxima pendência', () => {
    const c = carregarApp(GOL);
    c.registrarLeituraNivelCombustivel(25);
    c.registrarLeituraNivelCombustivel(75);
    let p = c.lerPendenciaAbastecimento();
    assert.equal(p.litrosEstimados, 27.5);
    assert.equal(p.calibrado, false);

    const campos = {
        'confirmar-abast-litros': { value: '30,25', addEventListener() {} },
        'confirmar-abast-preco': { value: '5,89', addEventListener() {} },
        'confirmar-abast-total': { value: '', addEventListener() {} },
        'confirmar-abast-posto': { value: 'Comendador' },
        'confirmar-abast-km': { value: '155320' },
        'confirmar-abast-tanque-cheio': { checked: true },
        'modal-confirmar-abast': { remove() {} }
    };
    c.document.getElementById = (id) => campos[id] || null;
    c.confirmarPendenciaAbastecimento();
    assert.equal(c.__getAbastecimentos()[0].tanqueCheio, true);
    assert.equal(c.lerCalibracaoTanque().length, 1);

    // Próxima subida igual já vem calibrada (~30,3 L em vez de 27,5).
    c.registrarLeituraNivelCombustivel(25); // consumiu até 25 de novo
    c.registrarLeituraNivelCombustivel(75);
    p = c.lerPendenciaAbastecimento();
    assert.equal(p.calibrado, true);
    assert.equal(p.litrosEstimados, 30.3);
    assert.equal(p.eventosCalibracao, 1);
});

test('consumo histórico e implícito: fora da faixa avisa, dentro não', () => {
    const c = carregarApp(GOL);
    // Histórico: 500 km com 50 L, 500 km com 50 L -> 10 km/L, 2 intervalos.
    const lista = [
        { km: 154000, litros: 40 },
        { km: 154500, litros: 50 },
        { km: 155000, litros: 50 }
    ];
    const dados = c.dadosConsumoHistorico(lista, 155500);
    assert.equal(dados.consumoHistorico, 10);
    assert.equal(dados.intervalos, 2);
    assert.equal(dados.kmDesdeUltimo, 500);
    // 500 km com 50 L = 10 km/L: dentro.
    let av = c.avaliarConsumoImplicito(50, dados.kmDesdeUltimo, dados.consumoHistorico);
    assert.equal(av.foraDaFaixa, false);
    // 500 km com 25 L = 20 km/L: desvio de +100%, fora.
    av = c.avaliarConsumoImplicito(25, dados.kmDesdeUltimo, dados.consumoHistorico);
    assert.equal(av.foraDaFaixa, true);
    assert.equal(av.consumoImplicito, 20);
    assert.equal(av.desvioPct, 100);
    // Histórico insuficiente: não avalia.
    assert.equal(c.dadosConsumoHistorico(lista.slice(0, 2), 155500), null);
    assert.equal(c.avaliarConsumoImplicito(0, 500, 10).avaliavel, false);
});

test('pendência carrega consumo histórico para o aviso do modal', () => {
    const c = carregarApp({ ...GOL, km: 155500 });
    c.__setAbastecimentos([
        { km: 154000, litros: 40, data: '2026-12-01T10:00:00.000Z' },
        { km: 154500, litros: 50, data: '2026-12-10T10:00:00.000Z' },
        { km: 155000, litros: 50, data: '2026-12-20T10:00:00.000Z' }
    ]);
    c.registrarLeituraNivelCombustivel(25);
    c.registrarLeituraNivelCombustivel(75);
    const p = c.lerPendenciaAbastecimento();
    assert.equal(p.consumoHistorico, 10);
    assert.equal(p.kmDesdeUltimo, 500);
});
