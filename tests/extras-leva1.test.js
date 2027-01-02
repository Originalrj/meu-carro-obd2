// Testes da LEVA 1 (extras.js) sem navegador: stubs mínimos de DOM/storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregarExtras() {
    const armazenamento = new Map();
    const toasts = [];
    const ctx = {
        console,
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {}
        },
        localStorage: {
            getItem: (k) => (armazenamento.has(k) ? armazenamento.get(k) : null),
            setItem: (k, v) => {
                if (ctx.__quotaCheia) throw new Error('QuotaExceededError');
                armazenamento.set(k, String(v));
            },
            removeItem: (k) => armazenamento.delete(k)
        },
        navigator: {},
        window: {},
        setTimeout, clearTimeout, setInterval, clearInterval,
        showToast: (msg, tipo) => toasts.push({ msg, tipo }),
        getVeiculoAtivo: () => ctx.__veiculo,
        confirm: () => ctx.__confirmar,
        chaveV: (nome) => 'car_vv1_' + nome,
        marcarDadosAlterados() {},
        __quotaCheia: false,
        __confirmar: true,
        __veiculo: { id: 'v1', placa: 'ABC1D23' },
        __toasts: toasts,
        __armazenamento: armazenamento
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'extras.js'), 'utf8');
    // CALENDARIOS_UF é const (não vira propriedade do contexto): expõe p/ teste.
    vm.runInContext(codigo + '\n;globalThis.__CALENDARIOS_UF = CALENDARIOS_UF; globalThis.__UFS_BRASIL = UFS_BRASIL;', ctx, { filename: 'extras.js' });
    return ctx;
}

test('_parseNumImp trata milhar e decimal BR/EN', () => {
    const c = carregarExtras();
    assert.equal(c._parseNumImp('155.000'), 155000);
    assert.equal(c._parseNumImp('1.500'), 1500);
    assert.equal(c._parseNumImp('280,00'), 280);
    assert.equal(c._parseNumImp('1.500,00'), 1500);
    assert.equal(c._parseNumImp('R$ 1.234,56'), 1234.56);
    assert.equal(c._parseNumImp('5.79'), 5.79);
});

test('_parseDataImp rejeita data inexistente', () => {
    const c = carregarExtras();
    assert.equal(c._parseDataImp('31/02/2026'), null);
    assert.equal(c._parseDataImp('2026-02-31'), null);
    assert.equal(c._parseDataImp('29/02/2024'), '2024-02-29');
    assert.equal(c._parseDataImp('15/01/2026'), '2026-01-15');
});

test('analisarImportacao: title, total antes de preço/litro, TSV', () => {
    const c = carregarExtras();
    const csv = 'Date;Price per liter;Title;Odometer;Total cost\n2026-01-15;5,79;Óleo do Motor;155.000;280,00';
    const r = c.analisarImportacao(csv);
    assert.equal(r.regs.length, 1);
    assert.equal(r.regs[0].item, 'Óleo do Motor');
    assert.equal(r.regs[0].km, 155000);
    assert.equal(r.regs[0].custoPeca, 280);

    const tsv = 'Data\tKM\tServiço\tValor\n15/01/2026\t150.000\tPastilha de Freio\t350,00';
    const r2 = c.analisarImportacao(tsv);
    assert.equal(r2.regs.length, 1);
    assert.equal(r2.regs[0].km, 150000);
    assert.equal(r2.regs[0].custoPeca, 350);
});

test('analisarImportacao: seção sem cabeçalho não reusa o mapa anterior', () => {
    const c = carregarExtras();
    const txt = [
        'Data;KM;Serviço;Valor',
        '15/01/2026;150000;Óleo;280,00',
        '',
        '20/03/2026;155000;Pastilha;350,00' // sem cabeçalho: não deve importar
    ].join('\n');
    const r = c.analisarImportacao(txt);
    assert.equal(r.regs.length, 1);
    assert.equal(r.regs[0].item, 'Óleo');
});

test('ufDaPlaca: SAV dividida por número', () => {
    const c = carregarExtras();
    assert.equal(c.ufDaPlaca('SAV0500'), 'SP');
    assert.equal(c.ufDaPlaca('SAV1000'), 'SP');
    assert.equal(c.ufDaPlaca('SAV1001'), 'CE');
    assert.equal(c.ufDaPlaca('SAV1A00'), 'SP'); // Mercosul de SAV·1000 (A=0)
    assert.equal(c.ufDaPlaca('SAV1B01'), 'CE'); // Mercosul de SAV·1101 (B=1)
});

test('_gravarExtras avisa e retorna false com quota cheia', () => {
    const c = carregarExtras();
    assert.equal(c._gravarExtras('documentos', []), true);
    c.__quotaCheia = true;
    assert.equal(c._gravarExtras('documentos', [{ id: 'x' }]), false);
    assert.ok(c.__toasts.some(t => t.tipo === 'error'));
});

test('UF de licenciamento: normalização e padrão pela placa', () => {
    const c = carregarExtras();
    assert.equal(c.__UFS_BRASIL.length, 27);
    assert.equal(new Set(c.__UFS_BRASIL).size, 27);
    assert.equal(c.normalizarUfLicenciamento('rj'), 'RJ');
    assert.equal(c.normalizarUfLicenciamento(' PB '), 'PB');
    assert.equal(c.normalizarUfLicenciamento('XX'), null);
    assert.equal(c.normalizarUfLicenciamento(''), null);
    assert.equal(c.normalizarUfLicenciamento(null), null);
    // Placa MMN é faixa da PB; licenciado no RJ manda o campo salvo.
    assert.equal(c.ufDaPlaca('MMN1A23'), 'PB');
    assert.equal(c.ufLicenciamentoDoVeiculo({ placa: 'MMN1A23', ufLicenciamento: 'RJ' }), 'RJ');
    assert.equal(c.ufLicenciamentoDoVeiculo({ placa: 'MMN1A23' }), 'PB');
    assert.equal(c.ufLicenciamentoDoVeiculo({ placa: 'MMN1A23', ufLicenciamento: null }), 'PB');
    // Valor salvo inválido não vira chute: volta ao padrão da placa.
    assert.equal(c.ufLicenciamentoDoVeiculo({ placa: 'MMN1A23', ufLicenciamento: 'XX' }), 'PB');
    // Sem UF salva e placa desconhecida: null (nunca SP).
    assert.equal(c.ufLicenciamentoDoVeiculo({ placa: 'ZZZ1A23' }), null);
    assert.equal(c.ufLicenciamentoDoVeiculo(null), null);
});

test('adicionarPrazosPelaPlaca usa a UF de licenciamento salva (RJ), não a da placa (PB)', () => {
    const c = carregarExtras();
    c.__veiculo = { id: 'v1', placa: 'MMN1A23', ufLicenciamento: 'RJ' };
    c.adicionarPrazosPelaPlaca();
    const docs = JSON.parse(c.__armazenamento.get('agx_documentos_v1'));
    // Final 3 no RJ: IPVA 26/01, licenciamento 31/08 (ano corrente ou seguinte).
    assert.ok(docs.find(d => d.tipo === 'IPVA').vencimento.endsWith('-01-26'));
    assert.ok(docs.find(d => d.tipo === 'Licenciamento').vencimento.endsWith('-08-31'));
    assert.ok(c.__toasts.some(t => t.msg.includes('Prazos do RJ adicionados')));
});

test('adicionarPrazosPelaPlaca sem UF salva usa a UF da faixa da placa', () => {
    const c = carregarExtras();
    c.__veiculo = { id: 'v1', placa: 'MMN1A23' };
    c.adicionarPrazosPelaPlaca();
    const docs = JSON.parse(c.__armazenamento.get('agx_documentos_v1'));
    // Final 3 na PB: IPVA 31/03, licenciamento 31/05.
    assert.ok(docs.find(d => d.tipo === 'IPVA').vencimento.endsWith('-03-31'));
    assert.ok(docs.find(d => d.tipo === 'Licenciamento').vencimento.endsWith('-05-31'));
    assert.ok(c.__toasts.some(t => t.msg.includes('Prazos do PB adicionados')));
});

test('adicionarPrazosPelaPlaca com UF desconhecida avisa e não grava nada', () => {
    const c = carregarExtras();
    c.__veiculo = { id: 'v1', placa: 'ZZZ1A23' };
    c.adicionarPrazosPelaPlaca();
    assert.equal(c.__armazenamento.has('agx_documentos_v1'), false);
    assert.ok(c.__toasts.some(t => t.tipo === 'warning' && t.msg.includes('UF de licenciamento')));
});

test('adicionarPrazosPelaPlaca não sobrescreve prazo manual sem confirmar', () => {
    const c = carregarExtras();
    c.__veiculo = { id: 'v1', placa: 'MMN1A23', ufLicenciamento: 'RJ' };
    c.__armazenamento.set('agx_documentos_v1', JSON.stringify([
        { id: 'manual1', tipo: 'IPVA', vencimento: '2030-06-15' }
    ]));
    c.__confirmar = false;
    c.adicionarPrazosPelaPlaca();
    const docs = JSON.parse(c.__armazenamento.get('agx_documentos_v1'));
    assert.equal(docs.length, 1);
    assert.equal(docs[0].vencimento, '2030-06-15');
});

test('CALENDARIOS_UF: 27 UFs, 10 finais cada, datas válidas', () => {
    const c = carregarExtras();
    const cal = c.__CALENDARIOS_UF;
    assert.deepEqual(Object.keys(cal).sort(), [...c.__UFS_BRASIL].sort());
    const diasMes = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    for (const [uf, tipos] of Object.entries(cal)) {
        for (const tipo of ['ipva', 'lic']) {
            assert.equal(tipos[tipo].length, 10, `${uf}.${tipo} deve ter os finais 1..9,0`);
            for (const [mes, dia] of tipos[tipo]) {
                assert.ok(mes >= 1 && mes <= 12, `${uf}.${tipo} mês ${mes}`);
                assert.ok(dia >= 1 && dia <= diasMes[mes - 1], `${uf}.${tipo} data ${dia}/${mes}`);
            }
        }
    }
});

test('backup: _sanitizarVeiculo preserva UF de licenciamento válida e zera inválida', () => {
    const c = carregarExtras();
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), c, { filename: 'ui.js' });
    const norm = c.normalizarBackup({
        vehicles: [
            { id: 'a', placa: 'MMN1A23', ufLicenciamento: 'RJ' },
            { id: 'b', placa: 'MMN1A23', ufLicenciamento: 'XX' },
            { id: 'c', placa: 'MMN1A23' }
        ],
        activeIdx: 0
    });
    assert.equal(norm.vehicles[0].ufLicenciamento, 'RJ');
    assert.equal(norm.vehicles[1].ufLicenciamento, null);
    assert.equal(norm.vehicles[2].ufLicenciamento, null);
});
