// Testes da LEVA 2 (diagnóstico): O2 persistente, guards diesel/turbo,
// pressão com contexto, anomalia com persistência/frescor, PID 7F/erros
// ELM/revalidação, scan parcial, consumo/qualidade e manutenção/aplicações.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregar() {
    const elementos = new Map();
    const armazenamento = new Map();
    const elemento = (id) => {
        if (!elementos.has(id)) {
            elementos.set(id, {
                id, innerText: '', innerHTML: '', textContent: '', value: '',
                style: {}, dataset: {}, children: [],
                appendChild(filho) { this.children.push(filho); return filho; },
                remove() {}, setAttribute() {}, addEventListener() {},
                classList: { add() {}, remove() {}, toggle() {}, contains: () => false }
            });
        }
        return elementos.get(id);
    };
    const ctx = {
        console, setInterval, clearInterval, setTimeout, clearTimeout,
        fetch: async () => ({ ok: true, json: async () => [] }),
        document: {
            getElementById: elemento,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {},
            body: elemento('body'),
            createElement: () => elemento('criado-' + Math.random())
        },
        localStorage: {
            getItem: (k) => (armazenamento.has(k) ? armazenamento.get(k) : null),
            setItem: (k, v) => armazenamento.set(k, String(v)),
            removeItem: (k) => armazenamento.delete(k)
        },
        navigator: {},
        indexedDB: { open() { throw new Error('IndexedDB indisponível no teste'); } },
        AGXLogger: { log() {}, sensorReadings() {}, dtcScan() {}, dtcIncompativel() {}, error() {}, userAction() {} },
        showToast() {},
        __veiculoAtivo: null,
        getVeiculoAtivo() { return ctx.__veiculoAtivo; }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    for (const arquivo of ['compatibilidade.js', 'aplicacoes.js', 'testes-guiados.js', 'anomaly-db.js', 'obd2.js', 'ui.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'), ctx, { filename: arquivo });
    }
    // ui.js define getVeiculoAtivo via localStorage; nos testes manda o stub.
    ctx.getVeiculoAtivo = () => ctx.__veiculoAtivo;
    const run = (codigo) => vm.runInContext(codigo, ctx);
    return { ctx, elementos, run };
}

const { ctx, elementos, run } = carregar();

test('item 9: O2 só confirma mistura por tendência persistente (>=8, média)', () => {
    run(`sensorHistory.nivelO2.length = 0; for (let i = 0; i < 7; i++) sensorHistory.nivelO2.push(0.9);`);
    assert.equal(ctx.tendenciaO2Persistente(), null);
    run(`sensorHistory.nivelO2.push(0.9);`);
    assert.equal(ctx.tendenciaO2Persistente().rica, true);
    // Oscilação normal narrowband 0,1-0,9: média neutra, nem rica nem pobre.
    run(`sensorHistory.nivelO2.length = 0; for (let i = 0; i < 10; i++) sensorHistory.nivelO2.push(i % 2 ? 0.9 : 0.1);`);
    const t = ctx.tendenciaO2Persistente();
    assert.equal(t.rica, false);
    assert.equal(t.pobre, false);
});

test('item 10: MAP alto em diesel/boost é explicável; em lenta gasolina não', () => {
    ctx.__veiculoAtivo = { id: 'v1', marca: 'Fiat', modelo: 'Toro', motor: '2.0 Diesel', combustivel: 'Diesel' };
    assert.equal(ctx.contextoVeiculoDiagnostico().diesel, true);
    assert.equal(ctx.mapAltoExplicavel(100, 10), true);
    ctx.__veiculoAtivo = { id: 'v1', marca: 'VW', modelo: 'Polo', motor: '1.0 TSI Turbo', combustivel: 'Flex' };
    assert.equal(ctx.mapAltoExplicavel(140, 10), false); // lenta turbo ainda tem vácuo
    assert.equal(ctx.mapAltoExplicavel(140, 60), true);  // boost sob carga
    ctx.__veiculoAtivo = { id: 'v1', marca: 'VW', modelo: 'Gol', motor: '1.6', combustivel: 'Flex' };
    run(`marcarSensorSuportado('pressaoBarometrica', 101, '0133');`);
    assert.equal(ctx.mapAltoExplicavel(120, 60), true);  // boost inferido
    assert.equal(ctx.mapAltoExplicavel(120, 10), false);
    ctx.__veiculoAtivo = null;
});

test('item 10: teste guiado de MAP não reprova diesel', () => {
    const veredito = run(`TESTES_GUIADOS.map.veredito`);
    const diesel = veredito({ desligado: 101, lenta: 99, acelerado: 100 }, { diesel: true });
    assert.equal(diesel.some(a => a[0] === 'alerta'), false);
    const gasolina = veredito({ desligado: 101, lenta: 95, acelerado: 100 }, { diesel: false, turbo: false });
    assert.equal(gasolina.some(a => a[0] === 'alerta'), true);
});

test('item 11: pressão de combustível exige contexto e persistência p/ crítico', () => {
    assert.equal(ctx.avaliarPressaoCombustivel(100, { rpm: 0 }).nivel, 'info');
    assert.equal(ctx.avaliarPressaoCombustivel(180, { rpm: 900, amostras: 1 }).nivel, 'alerta');
    assert.equal(ctx.avaliarPressaoCombustivel(180, { rpm: 900, carga: 60, media: 180, amostras: 5 }).nivel, 'critico');
    assert.equal(ctx.avaliarPressaoCombustivel(270, { rpm: 800, carga: 10, trimMedio: 0 }).nivel, 'info');
    assert.equal(ctx.avaliarPressaoCombustivel(270, { rpm: 2500, carga: 60 }).nivel, 'alerta');
    assert.equal(ctx.avaliarPressaoCombustivel(380, { rpm: 900 }).nivel, 'ok');
});

test('item 12: anomalia exige 3 amostras novas e dado fresco', () => {
    run(`
        limparEstadoAnomalias();
        marcarSensorSuportado('rpm', 900, '010C');
        marcarSensorSuportado('tempMotor', 110, '0105');
        sensorLastSeen.tempMotor = Date.now();
        detectarAnomalias();
    `);
    assert.equal(run(`(estadoAnomalias.tempMotor || {}).sev`), 'normal'); // 1 sample não dispara
    run(`sensorLastSeen.tempMotor += 1000; detectarAnomalias();`);
    assert.equal(run(`estadoAnomalias.tempMotor.sev`), 'normal');
    run(`sensorLastSeen.tempMotor += 1000; detectarAnomalias();`);
    assert.equal(run(`estadoAnomalias.tempMotor.sev`), 'critico');
    // Dado velho não gera anomalia nova.
    run(`limparEstadoAnomalias(); sensorLastSeen.tempMotor = Date.now() - 60000; detectarAnomalias();`);
    assert.equal(run(`estadoAnomalias.tempMotor`), undefined);
});

test('item 12/15: limpar sessão zera histórico, viagem e readiness', () => {
    run(`
        sensorHistory.rpm.push(900); sensorHistory.timestamps.push(Date.now());
        _viagemKm = 42; _viagemLitros = 4;
        window.__readiness = { total: 3, incompletos: 1, itens: [] };
        limparHistoricoSessaoDiagnostico();
    `);
    assert.equal(run(`sensorHistory.rpm.length`), 0);
    assert.equal(run(`_viagemKm`), 0);
    assert.equal(ctx.__readiness, undefined);
});

test('item 13: 7F aposenta PID e revalidação periódica reabre', () => {
    ctx.parseObdResponse('7F 01 12\r>', '0114');
    assert.equal(run(`!!pidUnsupported['0114']`), true);
    assert.equal(run(`sensorStatus['o2Sensor1']`), 'unsupported');
    assert.equal(ctx._pidDeveConsultar('0114'), false);
    run(`pidUnsupportedDesde['0114'] = Date.now() - 61000;`);
    assert.equal(ctx._pidDeveConsultar('0114'), true);
});

test('item 13: erro ELM de barramento não aposenta PID nem contamina', () => {
    ctx.parseObdResponse('CAN ERROR\r>', '010B');
    assert.equal(run(`!!pidUnsupported['010B']`), false);
    ctx.parseObdResponse('UNABLE TO CONNECT\r>', '010B');
    assert.equal(run(`!!pidUnsupported['010B']`), false);
    // NO DATA repetido aposenta (e só o PID dele).
    for (let i = 0; i < 3; i++) ctx.parseObdResponse('NO DATA\r>', '0110');
    assert.equal(run(`!!pidUnsupported['0110']`), true);
});

test('item 14: scan parcial não vira limpo; P0A em flex é exibido', () => {
    ctx.__veiculoAtivo = { id: 'v1', marca: 'VW', modelo: 'Gol', combustivel: 'Flex' };
    run(`_scanResultados = { confirmados: [], pendentes: [], permanentes: [], freeze: {}, respondeu03: false, respondeu07: false, respondeu0A: false, falhas: {} }; _scanDtcEmAndamento = true;`);
    ctx.parseObdResponse('43 00\r>', '03');
    ctx.parseObdResponse('NO DATA\r>', '07');
    ctx.parseObdResponse('4A 00\r>', '0A');
    ctx.renderizarResultadoScan();
    const html = elementos.get('scan-result-content').innerHTML;
    assert.match(html, /parcial/i);
    assert.doesNotMatch(html, /limpos/);
    // P0A43 retornado pela ECU em flex: exibido, não ocultado.
    ctx.parseObdResponse('43 0A 43\r>', '03');
    assert.deepEqual([...ctx.__lastDtcCodes], ['P0A43']);
    assert.match(elementos.get('scan-result-content').innerHTML, /P0A43/);
    ctx.__veiculoAtivo = null;
});

test('item 15: média descarta intervalo absurdo; 1 snapshot não penaliza posto', () => {
    run(`
        abastecimentos = [
            { km: 0, litros: 40, posto: 'Posto X', snapshot: { fuelTrimLTFT: 20 } },
            { km: 400, litros: 40, posto: 'Posto X', snapshot: { fuelTrimLTFT: 20 } },
            { km: 440, litros: 40, posto: 'Posto Y', snapshot: { fuelTrimLTFT: 20 } },
            { km: 840, litros: 40, posto: 'Posto Y', snapshot: { fuelTrimLTFT: 20 } }
        ];
        distanciaAcumulada = 0; combustivelAcumulado = 0;
    `);
    assert.equal(ctx.calcularKmPorLitro(), 10);
    const perfil = ctx.calcularPerfilPostos();
    assert.notEqual(perfil['Posto X'].qualidade, null); // 2 abastecimentos: avalia
    run(`abastecimentos = [{ km: 0, litros: 40, posto: 'Solo', snapshot: { fuelTrimLTFT: 25 } }];`);
    assert.equal(ctx.calcularPerfilPostos()['Solo'].qualidade, null); // 1 snapshot: não penaliza
});

test('item 16: aplicações — Onix Plus, motor sem match, incerteza', () => {
    const plus = ctx.opcoesDiscoVeiculo({ marca: 'Chevrolet', modelo: 'Onix Plus', ano: 2019, motor: '1.0' });
    assert.equal(plus.length, 1);
    assert.match(plus[0].rotulo, /256mm/);
    const onix = ctx.opcoesDiscoVeiculo({ marca: 'Chevrolet', modelo: 'Onix', ano: 2019, motor: '1.0' });
    assert.match(onix[0].rotulo, /240mm/);
    // Motor que não casa nenhuma opção: não indicar peça de outro motor.
    assert.equal(ctx.opcoesDiscoVeiculo({ marca: 'VW', modelo: 'Amarok', ano: 2016, motor: '3.0 V6' }), null);
    // Motor não informado com variação: mantém opções p/ confirmar.
    assert.equal(ctx.opcoesDiscoVeiculo({ marca: 'Hyundai', modelo: 'HB20', ano: 2022, motor: '' }).length, 2);
    // Uma opção provável sem motor informado: incerteza sinalizada.
    const kicks = ctx.opcoesDiscoVeiculo({ marca: 'Nissan', modelo: 'Kicks', ano: 2026, motor: '' });
    assert.equal(kicks.length, 1);
    assert.ok(kicks.incerto);
    // Sem motor e sem discriminador no modelo: variação, não confirma.
    assert.equal(ctx.opcoesDiscoVeiculo({ marca: 'VW', modelo: 'Tiguan', ano: 2020, motor: '' }).length, 2);
    // Toro sem motor: variação (não confirma a comum nem some).
    assert.equal(ctx.opcoesDiscoVeiculo({ marca: 'Fiat', modelo: 'Toro', ano: 2025, motor: '' }).length, 2);
});

test('item 16: óleo casa nome real; só-meses vence por tempo; freio traseiro', () => {
    const catalogoOleo = run(`CATALOGO_MANUTENCAO.find(c => c.id === 'oleo_motor')`);
    assert.equal(ctx.registroDoCatalogo({ item: 'Óleo do motor' }, catalogoOleo), true);
    assert.equal(ctx.registroDoCatalogo({ item: 'Troca de óleo' }, catalogoOleo), true);
    assert.equal(ctx.registroDoCatalogo({ item: 'Filtro de Óleo' }, catalogoOleo), false);
    assert.equal(ctx.registroDoCatalogo({ item: 'Óleo de transmissão' }, catalogoOleo), false);

    const bateria = { nome: 'Bateria Automotiva', vidaUtilKm: 0, vidaUtilMeses: 48 };
    const vencida = ctx.calcularStatusPeca(bateria, 100000, {}, { 'Bateria Automotiva': '2020-01-01' }, '2027-01-02');
    assert.equal(vencida.vencida, true);
    const semHist = ctx.calcularStatusPeca(bateria, 100000, {}, {}, '2027-01-02');
    assert.equal(semHist.semHistorico, true);

    ctx.__veiculoAtivo = { id: 'v1', marca: 'Fiat', modelo: 'Toro', motor: '2.0 Diesel' };
    assert.equal(ctx.sistemaFreioTraseiro(), 'disco');
    ctx.__veiculoAtivo = { id: 'v2', marca: 'Renault', modelo: 'Duster 4x4', motor: '2.0' };
    assert.equal(ctx.sistemaFreioTraseiro(), 'disco');
    ctx.__veiculoAtivo = { id: 'v3', marca: 'Renault', modelo: 'Duster', motor: '1.6' };
    assert.equal(ctx.sistemaFreioTraseiro(), 'tambor');
    ctx.__veiculoAtivo = { id: 'v4', marca: 'Chevrolet', modelo: 'Tracker', motor: '1.2 Turbo' };
    assert.equal(ctx.sistemaFreioTraseiro(), 'disco');
    ctx.__veiculoAtivo = { id: 'v5', marca: 'Chevrolet', modelo: 'Montana', motor: '1.2 Turbo' };
    assert.equal(ctx.sistemaFreioTraseiro(), 'disco');
    ctx.__veiculoAtivo = null;
});
