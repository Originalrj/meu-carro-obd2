// Testes do núcleo OBD (obd2.js) sem navegador: o arquivo é carregado num
// contexto vm com stubs mínimos de DOM/localStorage. Rode com `npm test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregarObd2() {
    const elementos = new Map();
    const armazenamento = new Map();
    const elemento = (id) => {
        if (!elementos.has(id)) {
            elementos.set(id, {
                id,
                innerText: '',
                innerHTML: '',
                textContent: '',
                value: '',
                style: {},
                classList: { add() {}, remove() {}, toggle() {}, contains: () => false }
            });
        }
        return elementos.get(id);
    };

    const ctx = {
        console,
        setInterval,
        clearInterval,
        setTimeout,
        clearTimeout,
        // OBDex: responde vazio para o teste não depender de rede.
        fetch: async () => ({ ok: true, json: async () => [] }),
        document: {
            getElementById: elemento,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {}
        },
        localStorage: {
            getItem: (k) => (armazenamento.has(k) ? armazenamento.get(k) : null),
            setItem: (k, v) => armazenamento.set(k, String(v)),
            removeItem: (k) => armazenamento.delete(k)
        },
        navigator: {},
        indexedDB: { open() { throw new Error('IndexedDB indisponível no teste'); } },
        AGXLogger: { log() {}, sensorReadings() {}, dtcScan() {}, dtcIncompativel() {}, error() {} },
        showToast() {},
        __veiculoAtivo: null,
        getVeiculoAtivo() { return ctx.__veiculoAtivo; }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    // Mesma ordem do index.html: anomaly-db.js define detectarAnomalias(),
    // que parseObdResponse() chama ao fim de cada resposta.
    for (const arquivo of ['anomaly-db.js', 'obd2.js']) {
        const codigo = fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8');
        vm.runInContext(codigo, ctx, { filename: arquivo });
    }
    return { ctx, elementos };
}

const { ctx, elementos } = carregarObd2();

test('escapeHtml neutraliza HTML e aspas', () => {
    assert.equal(ctx.escapeHtml('<img src="x" onerror=\'a\'>&'),
        '&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;');
    assert.equal(ctx.escapeHtml(null), '');
    assert.equal(ctx.escapeHtml(undefined), '');
    assert.equal(ctx.escapeHtml(0), '0');
});

test('decodeDTC cobre os prefixos P, C, B e U', () => {
    assert.equal(ctx.decodeDTC('0133'), 'P0133');
    assert.equal(ctx.decodeDTC('4301'), 'C0301');
    assert.equal(ctx.decodeDTC('8123'), 'B0123');
    assert.equal(ctx.decodeDTC('C100'), 'U0100');
});

test('extrairDTCsDaLinha lê resposta sem byte de contagem', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 01 33')], ['P0133']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 03 00')], ['P0300']);
});

test('extrairDTCsDaLinha lê resposta com byte de contagem', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 01 01 33')], ['P0133']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 02 03 01 03 02')], ['P0301', 'P0302']);
});

test('extrairDTCsDaLinha descarta padding, P0000 e duplicados', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 03 00 00 00')], ['P0300']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 00 00')], []);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 01 33 01 33')], ['P0133']);
});

test('extrairDTCsDaLinha ignora frame que não é do modo 03', () => {
    // 41 43 é carga absoluta do motor, não DTC. A versão antiga casava com
    // qualquer "43" e inventava código.
    assert.deepEqual([...ctx.extrairDTCsDaLinha('41 43 01 33')], []);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('NO DATA')], []);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('')], []);
});

test('normalizarCombustivel reconhece os formatos da FIPE e do formulário', () => {
    assert.equal(ctx.normalizarCombustivel('Álcool/Gasolina'), 'Flex');
    assert.equal(ctx.normalizarCombustivel('flex'), 'Flex');
    assert.equal(ctx.normalizarCombustivel('Gasolina'), 'Gasolina');
    assert.equal(ctx.normalizarCombustivel('Etanol'), 'Etanol');
    assert.equal(ctx.normalizarCombustivel('Diesel'), 'Diesel');
    assert.equal(ctx.normalizarCombustivel('Híbrido'), 'Híbrido');
    assert.equal(ctx.normalizarCombustivel('Elétrico'), 'Elétrico');
    assert.equal(ctx.normalizarCombustivel(''), '');
    assert.equal(ctx.normalizarCombustivel(null), '');
});

test('DTC de híbrido é incompatível com carro flex, mas não com híbrido', () => {
    ctx.__veiculoAtivo = { combustivel: 'Flex' };
    assert.equal(ctx.dtcCompativelComVeiculo('P0B43').ok, false);
    assert.equal(ctx.dtcCompativelComVeiculo('P0300').ok, true);

    ctx.__veiculoAtivo = { combustivel: 'Híbrido' };
    assert.equal(ctx.dtcCompativelComVeiculo('P0B43').ok, true);

    // Sem combustível informado, não esconde código (fail-open).
    ctx.__veiculoAtivo = {};
    assert.equal(ctx.dtcCompativelComVeiculo('P0B43').ok, true);
    ctx.__veiculoAtivo = null;
});

test('parseObdResponse entende RPM no formato BLE sem espaços', () => {
    // 0x028C = 652 -> 652/4 = 163? Não: (0x02*256 + 0x8C)/4 = 163.
    // O valor real confirmado no carro foi 410C0A30 -> 652 RPM.
    ctx.parseObdResponse('410C0A30\r\r>', '010C');
    assert.equal(elementos.get('rpm-num').innerText, 652);
});

test('parseObdResponse entende RPM no formato serial com espaços', () => {
    ctx.parseObdResponse('41 0C 0A 30\r\n>', '010C');
    assert.equal(elementos.get('rpm-num').innerText, 652);
});

test('parseObdResponse entende temperatura do motor', () => {
    ctx.parseObdResponse('410559\r\r>', '0105');
    assert.equal(elementos.get('temp-value').innerText, '49.0°C');
});

test('DTC com contagem e padding não inventa código', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 01 01 33 00 00')], ['P0133']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 01 01 33 00')], ['P0133']);
});

test('P1000 é código real e não padding', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 10 00')], ['P1000']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 00 00')], []);
});

test('O2 usa o byte A (tensão), não o B (trim)', () => {
    // A=0x5A -> 90/200 = 0.45V; B=0xFF significaria 1.275V na leitura errada.
    ctx.parseObdResponse('41 14 5A FF\r>', '0114');
    assert.equal(ctx.getSensorValue('o2Sensor1'), 0.45);
});

test('PID 03 lê o byte inteiro do estado do sistema', () => {
    ctx.parseObdResponse('41 03 02 00\r>', '0103');
    assert.equal(ctx.getSensorValue('statusSistemaComb'), 'Closed Loop');
    ctx.parseObdResponse('41 03 01 00\r>', '0103');
    assert.equal(ctx.getSensorValue('statusSistemaComb'), 'Open Loop (cold start)');
});

test('DTC multi-ECU acumula linhas e módulo vazio não apaga código', () => {
    ctx.__veiculoAtivo = { combustivel: 'Flex' };
    ctx.parseObdResponse('43 01 33\r43 00\r>', '03');
    assert.deepEqual([...ctx.__lastDtcCodes], ['P0133']);
});

test('resposta ISO-TP multi-frame é remontada', () => {
    ctx.parseObdResponse('00A\r0:43 02 03 01\r1:03 02 00 00\r>', '03');
    assert.deepEqual([...ctx.__lastDtcCodes].sort(), ['P0301', 'P0302']);
});

test('linha DTC não grava RPM de bytes internos', () => {
    ctx.parseObdResponse('41 0C 0A 30\r>', '010C');
    const antes = elementos.get('rpm-num').innerText;
    ctx.parseObdResponse('43 41 0C\r>', '03');
    assert.equal(elementos.get('rpm-num').innerText, antes);
});

test('parseMoedaBR entende formato brasileiro', () => {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), ctx, { filename: 'ui.js' });
    assert.equal(ctx.parseMoedaBR('1.234,56'), 1234.56);
    assert.equal(ctx.parseMoedaBR('R$ 89,90'), 89.9);
    assert.equal(ctx.parseMoedaBR('1234.56'), 1234.56);
    assert.ok(Number.isNaN(ctx.parseMoedaBR('abc')));
});

test('normalizarBackup rejeita lixo e coage tipos', () => {
    assert.equal(ctx.normalizarBackup(null), null);
    assert.equal(ctx.normalizarBackup({ vehicles: [null] }), null);
    const norm = ctx.normalizarBackup({
        vehicles: [
            { id: 'a', marca: 'VW', modelo: 'Gol', ano: '2020 (3 ver.)', km: '90000' },
            { id: 'a', marca: 'Fiat', modelo: 'Argo', km: 10 }
        ],
        activeIdx: 99,
        dadosPorVeiculo: {
            a: { abastecimentos: [{ litros: '<img src=x onerror=alert(1)>', km: '100', posto: 'Posto X' }] }
        }
    });
    assert.equal(norm.vehicles.length, 2);
    assert.notEqual(norm.vehicles[0].id, norm.vehicles[1].id);
    assert.equal(norm.activeIdx, 1);
    assert.equal(norm.vehicles[0].ano, '2020');
    const abast = norm.dadosPorVeiculo[norm.vehicles[0].id].abastecimentos[0];
    assert.equal(abast.litros, null);
    assert.equal(abast.km, 100);
});

test('scanner completo: pendentes (47) e permanentes (4A)', () => {
    assert.deepEqual([...ctx.extrairDTCsDaLinha('47 01 03 01', '47')], ['P0301']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('4A 04 20', '4A')], ['P0420']);
    assert.deepEqual([...ctx.extrairDTCsDaLinha('47 00 00', '47')], []);
    // frame de outro serviço não vaza para a categoria errada
    assert.deepEqual([...ctx.extrairDTCsDaLinha('43 03 00', '47')], []);
});

test('freeze frame (modo 02) decodifica condições da falha', () => {
    assert.equal(ctx.extrairFreezeFrameDaLinha('42 02 00 03 00').codigoFreeze, 'P0300');
    assert.equal(ctx.extrairFreezeFrameDaLinha('42 0C 00 1A F8').rpm, '1726 rpm');
    assert.equal(ctx.extrairFreezeFrameDaLinha('42 05 00 7B').tempMotor, '83 °C');
    assert.equal(ctx.extrairFreezeFrameDaLinha('42 0D 00 3C').velocidade, '60 km/h');
    assert.equal(ctx.extrairFreezeFrameDaLinha('41 0C 1A F8'), null);
});
