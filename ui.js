// =============================================
// ui.js — Navegação, dados do veículo (FIPE), manutenção, loja de peças e onboarding
// =============================================

const API_FIPE_V2 = "https://fipe.parallelum.com.br/api/v2/cars/brands";
const API_FIPE_V1 = "https://parallelum.com.br/fipe/api/v1/carros/marcas";
let marcasCache = [];
let modelosCache = {};
let anosPorModeloCache = {};
let listaNecessidades = [];
try { listaNecessidades = JSON.parse(localStorage.getItem(chaveV("lista_necessidades")) || "[]") || []; } catch (e) { listaNecessidades = []; }
let categoriaAtualCatalogo = "filtros";
let editandoVeiculoId = null;
// Combustível: vem automático da FIPE, mas o usuário pode corrigir no
// formulário. `_combustivelManual` evita que trocar o modelo depois
// apague a escolha manual dele.
let _combustivelManual = false;
// UF de licenciamento: padrão é a UF da faixa da placa, mas o usuário pode
// trocar (placa de uma UF, licenciamento em outra). `_ufLicenciamentoManual`
// evita que editar a placa depois apague a escolha manual dele.
let _ufLicenciamentoManual = false;

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // FIPE/modelos: 30 dias
function cacheGet(key, ttlMs) {
    try {
        const raw = JSON.parse(localStorage.getItem(key));
        if (raw && typeof raw === 'object' && 't' in raw && 'v' in raw) {
            if (Date.now() - raw.t > (ttlMs || CACHE_TTL_MS)) { localStorage.removeItem(key); return null; }
            return raw.v;
        }
        // Formato antigo sem carimbo de data: trata como expirado para nao
        // servir preco FIPE congelado para sempre.
        if (raw !== null) localStorage.removeItem(key);
        return null;
    } catch { return null; }
}
function cacheSet(key, val) { try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: val })); } catch {} }
async function fetchComTimeout(url, opcoes, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
    try {
        return await fetch(url, Object.assign({}, opcoes || {}, { signal: ctrl.signal }));
    } finally { clearTimeout(timer); }
}
function parseMoedaBR(texto) {
    if (typeof texto === 'number') return Number.isFinite(texto) ? texto : NaN;
    const s = String(texto || '').trim().replace(/[^0-9.,-]/g, '');
    if (!s) return NaN;
    // pt-BR: 1.234,56 -> 1234.56 ; 1234.56 (sem virgula) continua 1234.56
    const normalizado = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
    const n = parseFloat(normalizado);
    return Number.isFinite(n) ? n : NaN;
}

const TANQUE_POR_MODELO = {
    'gol': 55, 'voyage': 55, 'polo': 52, 'virtus': 52, 't-cross': 52, 'nivus': 52,
    'saveiro': 52, 'up!': 40, 'taos': 52, 'terracan': 52,
    'fox': 50, 'spacefox': 52, 'crossfox': 50, 'fusca': 52,
    'onix': 48, 'tracker': 48, 's10': 76, 'montana': 49, 'spin': 54,
    'argo': 48, 'pulse': 47, 'fastback': 52, 'strada': 58, 'toro': 60, 'mobi': 47,
    'cronos': 48, 'doblo': 60, 'fiorino': 58,
    'hb20': 50, 'creta': 55, 'tucson': 60, 'sportage': 62,
    'corolla': 50, 'corolla cross': 55, 'yaris': 42, 'hilux': 80, 'sw4': 80, 'rav4': 55,
    'renegade': 60, 'compass': 60, 'commander': 70,
    'duster': 50, 'captur': 50, 'kicks': 41,
    'territory': 62, 'ecosport': 52, 'kuga': 58,
    'sandero': 50, 'logan': 50, 'kwid': 38,
    'c3': 50, 'c4': 60, 'aircross': 50,
    'maverick': 62, 'frontier': 80
};

// ==========================================
// BANCO DE FICHAS TÉCNICAS (veiculos_db.json)
// ==========================================
let _veiculosDB = null;
let _veiculosDBLoading = false;

function normalizarChave(str) {
    return str.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
}

async function loadVeiculosDB() {
    if (_veiculosDB || _veiculosDBLoading) return _veiculosDB;
    _veiculosDBLoading = true;
    try {
        const resp = await fetchComTimeout('veiculos_db.json', null, 10000);
        if (!resp.ok) return null;
        _veiculosDB = await resp.json();
    } catch { _veiculosDB = null; }
    _veiculosDBLoading = false;
    return _veiculosDB;
}

function buscarSpecs(marca, modelo, ano) {
    if (!_veiculosDB) return null;
    const anoNum = parseInt(ano);
    const mk = normalizarChave(marca);
    const md = normalizarChave(modelo);

    let bestMatch = null;
    let bestScore = 0;

    for (const [chave, specs] of Object.entries(_veiculosDB)) {
        const parts = chave.split('_');
        const specsAno = specs.ano || parseInt(parts[parts.length - 1]);
        if (specsAno !== anoNum) continue;
        const chaveLower = chave.toLowerCase();
        let score = 0;
        if (chaveLower.includes(mk)) score += 10;
        if (chaveLower.includes(md)) score += 10;
        if (score > bestScore) { bestScore = score; bestMatch = specs; }
    }
    return bestMatch;
}

function renderizarSpecs(specs, container) {
    if (!specs || !container) return;
    container.innerHTML = '';
    container.classList.add('hidden');
    if (!specs.motor && !specs.cambio) return;

    const m = specs.motor || {};
    const c = specs.cambio || {};
    const d = specs.dimensoes || {};
    const f = specs.freios || {};
    const co = specs.consumo || {};

    const rows = [];
    if (m.codigo) rows.push({ label: 'Motor', value: m.codigo });
    if (m.cilindrada) rows.push({ label: 'Cilindrada', value: `${m.cilindrada}cc` });
    if (m.cilindros) rows.push({ label: 'Cilindros', value: m.cilindros });
    if (m.potenciaCv) {
        let p = `${m.potenciaCv}cv`;
        if (m.potenciaRpm) p += ` @ ${m.potenciaRpm}rpm`;
        rows.push({ label: 'Potência', value: p });
    }
    if (m.torqueKgfm) {
        let t = `${m.torqueKgfm}kgfm`;
        if (m.torqueRpm) t += ` @ ${m.torqueRpm}rpm`;
        rows.push({ label: 'Torque', value: t });
    }
    if (m.aspiracao) rows.push({ label: 'Aspiração', value: m.aspiracao });
    if (specs.alimentacao) rows.push({ label: 'Alimentação', value: specs.alimentacao });
    if (c.tipo) {
        let camb = c.tipo;
        if (c.marchas) camb += ` ${c.marchas}v`;
        rows.push({ label: 'Câmbio', value: camb });
    }
    if (specs.tracao) rows.push({ label: 'Tração', value: specs.tracao });
    if (specs.direcao) rows.push({ label: 'Direção', value: specs.direcao });
    if (f.dianteiros) rows.push({ label: 'Freios Dianteiros', value: f.dianteiros });
    if (f.traseiros) rows.push({ label: 'Freios Traseiros', value: f.traseiros });
    if (d.comprimento) rows.push({ label: 'Comprimento', value: `${d.comprimento}mm` });
    if (d.peso) rows.push({ label: 'Peso', value: `${d.peso}kg` });
    if (specs.tanque) rows.push({ label: 'Tanque', value: `${specs.tanque}L` });
    if (d.portaMalas) rows.push({ label: 'Porta-malas', value: `${d.portaMalas}L` });
    if (co.urbano) rows.push({ label: 'Consumo Urbano', value: `${co.urbano} km/L` });
    if (co.rodoviario) rows.push({ label: 'Consumo Rodoviário', value: `${co.rodoviario} km/L` });
    if (co.misto) rows.push({ label: 'Consumo Misto', value: `${co.misto} km/L` });

    if (rows.length === 0) return;

    let html = `<div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; letter-spacing:1px; margin-bottom:6px;"><i class="fas fa-cogs"></i> Ficha Técnica</div>`;
    html += `<div class="specs-grid">`;
    for (const r of rows) {
        html += `<div class="spec-item"><span class="spec-label">${escapeHtml(r.label)}</span><span class="spec-value">${escapeHtml(r.value)}</span></div>`;
    }
    html += `</div>`;
    container.innerHTML = html;
    container.classList.remove('hidden');
}

// ==========================================
// VEÍCULOS RECENTES — Acesso Rápido
// ==========================================

function renderizarRecentes() {
    const container = document.getElementById('recentes-container');
    const list = document.getElementById('recentes-list');
    if (!container || !list) return;

    const vehicles = getVeiculos();
    if (vehicles.length < 2) { container.classList.add('hidden'); return; }

    list.innerHTML = '';
    const recentes = vehicles.slice(0, 5);
    recentes.forEach((v, idx) => {
        const isActive = idx === getIdxAtivo();
        const div = document.createElement('div');
        div.style.cssText = `display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:8px; cursor:pointer; transition:all 0.2s; ${isActive ? 'background:rgba(0,242,255,0.08); border:1px solid rgba(0,242,255,0.2);' : 'background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05);'}`;
        const displayName = (v.marca || v.modelo) ? `${v.marca || '?'} ${v.modelo || ''}` : (v.placa ? v.placa : `Veículo ${idx + 1}`);
        const displayAno = v.ano || '--';
        const displayPlaca = (v.marca && v.placa) ? `| ${v.placa}` : '';
        div.innerHTML = `
            <div style="width:32px;height:32px;border-radius:50%;background:${isActive?'rgba(0,242,255,0.15)':'rgba(255,255,255,0.05)'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <i class="fas fa-car" style="color:${isActive?'var(--accent)':'#94a3b8'};font-size:12px;"></i>
            </div>
            <div style="flex:1;min-width:0;">
                <div style="font-size:11px;font-weight:700;color:${isActive?'var(--accent)':'var(--text)'};text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(displayName)}</div>
                <div style="font-size:11px;color:#94a3b8;">${escapeHtml(displayAno)} ${escapeHtml(displayPlaca)}${!v.marca ? ' · <span style="color:var(--accent);">incompleto</span>' : ''}</div>
            </div>
            ${isActive ? '<div style="font-size:10px;color:var(--accent);font-weight:700;">ATIVO</div>' : ''}
            <button class="icon-btn" onclick="event.stopPropagation(); excluirVeiculoRecente(${idx})" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:4px;border-radius:4px;font-size:12px;transition:all 0.2s;" title="Excluir ${escapeHtml(displayName)}" aria-label="Excluir ${escapeHtml(displayName)}" onmouseenter="this.style.color='var(--danger)';this.style.opacity='1'" onmouseleave="this.style.color='#94a3b8';this.style.opacity='1'">
                <i class="fas fa-times"></i>
            </button>
        `;
        div.onclick = () => {
            setIdxAtivo(idx);
            recarregarDadosVeiculoAtivo();
            renderizarDadosGlobais();
            renderizarSaudeVeiculo();
            renderizarHistoricoManutencao();
            renderizarPlanoNecessidades();
            renderizarRecentes();
            if (!v.marca) {
                setTimeout(() => editarVeiculoAtivo(), 200);
            }
        };
        div.onmouseenter = () => { if (!isActive) div.style.background = 'rgba(255,255,255,0.05)'; };
        div.onmouseleave = () => { if (!isActive) div.style.background = 'rgba(255,255,255,0.02)'; };
        list.appendChild(div);
    });
    container.classList.remove('hidden');
}

function excluirVeiculoRecente(idx) {
    const vehicles = getVeiculos();
    const v = vehicles[idx];
    if (!v) return;
    const nome = `${v.marca || ''} ${v.modelo || ''}`.trim() || 'este veículo';
    if (!confirm(`Excluir "${nome}"?\n\nTodos os dados locais deste veículo serão removidos.`)) return;

    if (v.id) {
        // Fotos das notas deste veículo saem do IndexedDB junto.
        try {
            const regs = JSON.parse(localStorage.getItem("car_v" + v.id + "_maint_records") || "[]");
            if (Array.isArray(regs) && typeof excluirFotoNota === 'function') {
                regs.forEach(r => { if (r && r.fotoNotaId) excluirFotoNota(r.fotoNotaId).catch(() => null); });
            }
        } catch (e) {}
        removerChavesVeiculo(v.id);
    }
    vehicles.splice(idx, 1);
    if (vehicles.length === 0) {
        localStorage.removeItem("car_vehicles");
        invalidarCacheVeiculos();
        localStorage.removeItem("car_active_idx");
        limparEspelhoLegadoVeiculo();
        registrosManutencao = [];
        listaNecessidades = [];
        if (typeof abastecimentos !== 'undefined') abastecimentos = [];
    } else {
        setIdxAtivo(Math.min(idx, vehicles.length - 1));
        salvarVeiculos(vehicles);
        recarregarDadosVeiculoAtivo();
    }

    renderizarDadosGlobais();
    sincronizarLegado();
    renderizarSaudeVeiculo();
    renderizarHistoricoManutencao();
    renderizarPlanoNecessidades();
    showToast(`"${nome}" excluído.`, "info");
}

function preenchimentoInteligente() {
    const marcaInput = document.getElementById('inp-prof-marca');
    const modeloSelect = document.getElementById('inp-prof-modelo');
    const anoSelect = document.getElementById('inp-prof-ano');
    const tanqueInput = document.getElementById('inp-prof-tanque');
    const kmInput = document.getElementById('inp-prof-km');
    const kmDiaInput = document.getElementById('inp-prof-km-dia');

    if (marcaInput && !marcaInput.value) {
        const vehicles = getVeiculos();
        const last = vehicles[getIdxAtivo()];
        if (last && last.marca) {
            showToast(`Dica: Seu último veículo era ${last.marca} ${last.modelo || ''}`, 'info', 3000);
        }
    }

    if (tanqueInput && !tanqueInput.value) {
        tanqueInput.placeholder = 'Auto-preenchido ao selecionar modelo';
    }

    if (kmInput && !kmInput.value) {
        kmInput.focus();
    }
}

// ==========================================
// MULTI-VEÍCULO — Camada de dados
// ==========================================
// Formato antigo (legado): chaves individuais car_km, car_marca_nome, etc.
// Formato novo: array em "car_vehicles" + índice ativo em "car_active_idx"

// Cache em memória: getVeiculos() era chamado a cada amostra OBD e
// refazia JSON.parse + migrações. Invalida apenas quando os dados mudam.
// var (não let): precisa estar disponível já em ui.js:10, que roda durante a
// avaliação do topo do script — com let ocorria TDZ e chaveV() caía na chave
// legada, carregando o checklist vazio e sobrescrevendo os dados por veículo.
var _veiculosCache = null;
function invalidarCacheVeiculos() { _veiculosCache = null; }

const CHAVES_LEGADO_VEICULO = ["car_km","car_marca_nome","car_modelo_nome","car_ano","car_ano_codigo","car_placa","car_vin","car_tanque_capacidade","car_media_diaria","car_motor","car_combustivel","car_maint_records","car_lista_necessidades","car_abastecimentos","car_diag_comparativo","car_sensor_profile"];
function limparEspelhoLegadoVeiculo() {
    CHAVES_LEGADO_VEICULO.forEach(k => localStorage.removeItem(k));
    // Impede que resíduo legado recrie um veículo excluído na próxima abertura.
    localStorage.setItem("car_migracao_legado_concluida", "1");
}

function migrarDadosLegadoSeNecessario() {
    try {
        const raw = localStorage.getItem("car_vehicles");
        const vehicles = JSON.parse(raw || "null");
        if (vehicles && Array.isArray(vehicles) && vehicles.length > 0) {
                localStorage.setItem("car_migracao_legado_concluida", "1");
                return;
        }
    } catch (e) {
        localStorage.removeItem("car_vehicles");
    }

    if (localStorage.getItem("car_migracao_legado_concluida") === "1") {
        localStorage.setItem("car_vehicles", JSON.stringify([]));
        localStorage.setItem("car_active_idx", "0");
        return;
    }
    const km = localStorage.getItem("car_km");
    if (!km || parseInt(km) <= 0) {
        localStorage.setItem("car_migracao_legado_concluida", "1");
        localStorage.setItem("car_vehicles", JSON.stringify([]));
        localStorage.setItem("car_active_idx", "0");
        return;
    }

    const novoVeiculo = {
        id: Date.now().toString(36),
        km: parseInt(km) || 0,
        marca: localStorage.getItem("car_marca_nome") || "",
        modelo: localStorage.getItem("car_modelo_nome") || "",
        ano: localStorage.getItem("car_ano") || "",
        anoCodigo: localStorage.getItem("car_ano_codigo") || "",
        placa: localStorage.getItem("car_placa") || "",
        ufLicenciamento: null,
        vin: localStorage.getItem("car_vin") || "",
        tanqueCapacidade: localStorage.getItem("car_tanque_capacidade") || "",
        motor: localStorage.getItem("car_motor") || "",
        combustivel: localStorage.getItem("car_combustivel") || "",
        mediaDiaria: localStorage.getItem("car_media_diaria") || "40"
    };

    localStorage.setItem("car_vehicles", JSON.stringify([novoVeiculo]));
    localStorage.setItem("car_active_idx", "0");
    localStorage.setItem("car_migracao_legado_concluida", "1");
}

function getVeiculos() {
    if (_veiculosCache) return _veiculosCache;
    migrarDadosLegadoSeNecessario();
    let arr = JSON.parse(localStorage.getItem("car_vehicles") || "[]");
    if (!Array.isArray(arr)) arr = [];
    arr = arr.filter(v => v && typeof v === 'object' && !Array.isArray(v));
    let mudou = false;
    const idsVistos = new Set();
    arr.forEach((v, i) => {
        if (!v.id || idsVistos.has(String(v.id))) {
            v.id = (i + 1) + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
            mudou = true;
        }
        idsVistos.add(String(v.id));
        // Ano salvo antigo vinha como "2020 (3 ver.)"
        if (typeof v.ano === 'string' && /^\d{4}\b/.test(v.ano) && v.ano.length > 4) { v.ano = v.ano.slice(0, 4); mudou = true; }
    });
    if (mudou) localStorage.setItem("car_vehicles", JSON.stringify(arr));
    migrarChavesIsolamento();
    _veiculosCache = arr;
    return arr;
}

function getIdxAtivo() {
    const idx = parseInt(localStorage.getItem("car_active_idx") || "0") || 0;
    try {
        const arr = JSON.parse(localStorage.getItem("car_vehicles") || "[]");
        if (Array.isArray(arr) && arr.length > 0) return Math.min(Math.max(idx, 0), arr.length - 1);
    } catch (e) {}
    return 0;
}

function getVeiculoAtivo() {
    const v = getVeiculos();
    const idx = getIdxAtivo();
    return v[idx] || null;
}

function marcarDadosAtualizados() {
    try { localStorage.setItem("car_dados_atualizados_em", new Date().toISOString()); } catch (e) {}
}
function marcarDadosAlterados() {
    try { localStorage.setItem("car_dados_atualizados_em", new Date().toISOString()); } catch (e) {}
}
function salvarVeiculos(arr) {
    marcarDadosAlterados();
    try { localStorage.setItem("car_vehicles", JSON.stringify(arr)); }
    catch (e) { if (typeof showToast==='function') showToast('Armazenamento cheio: exporte um backup e limpe o log em Configurações.', 'error'); return; }
    _veiculosCache = arr;
    marcarDadosAtualizados();
}

function setIdxAtivo(idx) {
    const prev = localStorage.getItem("car_active_idx");
    if (prev !== String(idx)) {
        // Salva o perfil de sensores do veículo ANTERIOR antes de trocar o
        // índice, senão ele é gravado por cima do perfil do veículo novo.
        try {
            const anterior = getVeiculoAtivo();
            if (anterior && anterior.id && typeof salvarPerfilSensoresVeiculo === 'function') {
                salvarPerfilSensoresVeiculo(anterior.id);
            }
        } catch (e) { console.warn('sensor profile save', e); }
    }
    localStorage.setItem("car_active_idx", String(idx));
    if (prev !== String(idx) && typeof resetarPerfilSensoresParaVeiculoAtivo === 'function') {
        try { resetarPerfilSensoresParaVeiculoAtivo(); } catch (e) { console.warn('sensor profile reset', e); }
    }
}

// ==========================================
// ISOLAMENTO DE DADOS POR VEÍCULO
// Coleções (manutenção, abastecimentos, checklist) passam a usar
// chaves prefixadas "car_v{id}_..." para não compartilhar dados entre veículos.
// ==========================================

function getVeiculosRaw() {
    return JSON.parse(localStorage.getItem("car_vehicles") || "[]");
}

function chaveV(nome) {
    try {
        const v = getVeiculoAtivo();
        if (v && v.id) return "car_v" + v.id + "_" + nome;
    } catch (e) {}
    return "car_" + nome;
}

function removerChavesVeiculo(id) {
    const prefixo = "car_v" + id + "_";
    const chaves = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        // extras.js usa chaves agx_<nome>_<id> (documentos, lancamentos, saude_mensal)
        if (k && (k.startsWith(prefixo) || (k.startsWith("agx_") && k.endsWith("_" + id)))) chaves.push(k);
    }
    chaves.forEach(k => localStorage.removeItem(k));
}

// Move dados legados (chaves sem prefixo) para o veículo ativo, uma única vez.
function migrarChavesIsolamento() {
    const vehicles = getVeiculosRaw();
    if (vehicles.length === 0) return;
    const v = vehicles[getIdxAtivo()] || vehicles[0];
    if (!v || !v.id) return;
    const pref = "car_v" + v.id + "_";
    ["maint_records", "abastecimentos", "lista_necessidades"].forEach(nome => {
        const legada = "car_" + nome;
        const alvo = pref + nome;
        const valor = localStorage.getItem(legada);
        if (valor !== null && localStorage.getItem(alvo) === null) {
            localStorage.setItem(alvo, valor);
        }
        if (valor !== null) localStorage.removeItem(legada);
    });
}

function recarregarDadosVeiculoAtivo() {
    carregarRegistrosManutencao();
    try { listaNecessidades = JSON.parse(localStorage.getItem(chaveV("lista_necessidades")) || "[]") || []; } catch (e) { listaNecessidades = []; }
    if (typeof carregarAbastecimentos === 'function') carregarAbastecimentos();
    sincronizarLegado();
}

function trocarVeiculo(id) {
    editandoVeiculoId = null;
    const v = getVeiculos();
    const idx = v.findIndex(x => x.id === id);
    if (idx < 0) return;
    setIdxAtivo(idx);
    recarregarDadosVeiculoAtivo();
    renderizarDadosGlobais();
    renderizarSaudeVeiculo();
    renderizarHistoricoManutencao();
    renderizarPlanoNecessidades();
    showToast("Veículo trocado com sucesso.", "info");
}

function toggleFormVeiculo() {
    const form = document.getElementById("card-form-veiculo");
    const txt = document.getElementById("btn-toggle-text");
    const btn = document.getElementById("btn-toggle-form");
    if (!form || !txt || !btn) {
        return;
    }

    const isHidden = form.classList.contains("hidden");

    if (isHidden) {
        editandoVeiculoId = null;
        limparFormularioVeiculo();
        const fipeInfo = document.getElementById("fipe-info-display");
        if (fipeInfo) { fipeInfo.innerHTML = ''; fipeInfo.classList.add('hidden'); }
        const tit = document.getElementById("prof-form-titulo");
        if (tit) tit.textContent = "Dados do Veículo";
        const btnSave = document.getElementById("prof-btn-salvar");
        if (btnSave) btnSave.textContent = "Salvar Veículo";
        form.classList.remove("hidden");
        txt.innerText = "Cancelar";
        btn.querySelector("i").className = "fas fa-times";
        setTimeout(() => preenchimentoInteligente(), 300);
    } else {
        form.classList.add("hidden");
        txt.innerText = "Adicionar novo Veículo";
        btn.querySelector("i").className = "fas fa-plus";
    }
}

function editarVeiculoAtivo() {
    const v = getVeiculoAtivo();
    if (!v) {
        return;
    }
    editandoVeiculoId = v.id;

    document.getElementById("inp-prof-km").value = v.km || "";
    document.getElementById("inp-prof-marca").value = v.marca || "";
    const placaInp = document.getElementById("inp-prof-placa");
    if (placaInp) placaInp.value = v.placa || "";
    const ufLicInp = document.getElementById("inp-prof-uf-licenciamento");
    const ufLicSalva = (typeof normalizarUfLicenciamento === 'function') ? normalizarUfLicenciamento(v.ufLicenciamento) : null;
    // Padrão exibido: UF salva; sem ela, a UF da faixa da placa.
    if (ufLicInp) ufLicInp.value = ufLicSalva || ((typeof ufDaPlaca === 'function') ? (ufDaPlaca(v.placa) || "") : "");
    _ufLicenciamentoManual = !!ufLicSalva;
    const vinInp = document.getElementById("inp-prof-vin");
    if (vinInp) vinInp.value = v.vin || "";
    const tanqueInp = document.getElementById("inp-prof-tanque");
    if (tanqueInp) tanqueInp.value = v.tanqueCapacidade || "";
    const kmDiaInp = document.getElementById("inp-prof-km-dia");
    if (kmDiaInp) kmDiaInp.value = v.mediaDiaria || "40";
    const motorInp = document.getElementById("inp-prof-motor");
    if (motorInp) motorInp.value = v.motor || "";
    const combInp = document.getElementById("inp-prof-combustivel");
    if (combInp) combInp.value = normalizarCombustivel(v.combustivel) || "";
    _combustivelManual = !!normalizarCombustivel(v.combustivel);
    const combHint = document.getElementById("lbl-combustivel-hint");
    if (combHint) combHint.textContent = "";

    const form = document.getElementById("card-form-veiculo");
    const txt = document.getElementById("btn-toggle-text");
    const btn = document.getElementById("btn-toggle-form");
    if (form) form.classList.remove("hidden");
    if (txt) txt.innerText = "Cancelar";
    if (btn) btn.querySelector("i").className = "fas fa-times";

    const tit = document.getElementById("prof-form-titulo");
    if (tit) tit.textContent = "Editar Veículo";
    const btnSave = document.getElementById("prof-btn-salvar");
    if (btnSave) btnSave.textContent = "Atualizar Veículo";

    preencherPerfil(v.marca || "", v.modelo || "", v.ano || "");
}

// Combustível automático pela FIPE (o usuário pode corrigir depois — ver
// confirmarCombustivelManual). Não sobrescreve uma escolha manual.
function aplicarCombustivelFipe(valorFipe) {
    const sel = document.getElementById('inp-prof-combustivel');
    const hint = document.getElementById('lbl-combustivel-hint');
    if (!sel) return;
    const norm = normalizarCombustivel(valorFipe);
    if (!norm) return;
    if (_combustivelManual && sel.value) return;
    sel.value = norm;
    if (hint) hint.textContent = '(auto pela FIPE)';
}

function confirmarCombustivelManual() {
    _combustivelManual = true;
    const hint = document.getElementById('lbl-combustivel-hint');
    if (hint) hint.textContent = '';
}

function confirmarUfLicenciamentoManual() {
    _ufLicenciamentoManual = true;
}

// Ao digitar a placa, a UF de licenciamento acompanha a faixa dela —
// só enquanto o usuário não tiver escolhido uma UF manualmente.
function atualizarUfLicenciamentoPelaPlaca() {
    if (_ufLicenciamentoManual) return;
    const sel = document.getElementById('inp-prof-uf-licenciamento');
    const placaInp = document.getElementById('inp-prof-placa');
    if (!sel || !placaInp || typeof ufDaPlaca !== 'function') return;
    sel.value = ufDaPlaca(placaInp.value) || "";
}

function limparFormularioVeiculo() {
    _combustivelManual = false;
    _ufLicenciamentoManual = false;
    const ufLicSel = document.getElementById('inp-prof-uf-licenciamento');
    if (ufLicSel) ufLicSel.value = "";
    const combSel = document.getElementById('inp-prof-combustivel');
    if (combSel) combSel.value = "";
    const combHint = document.getElementById('lbl-combustivel-hint');
    if (combHint) combHint.textContent = "";
    document.getElementById("inp-prof-km").value = "";
    document.getElementById("inp-prof-marca").value = "";
    const placaInp = document.getElementById("inp-prof-placa");
    if (placaInp) placaInp.value = "";
    const vinInp = document.getElementById("inp-prof-vin");
    if (vinInp) vinInp.value = "";
    const tanqueInp = document.getElementById("inp-prof-tanque");
    if (tanqueInp) tanqueInp.value = "";
    const kmDiaInp = document.getElementById("inp-prof-km-dia");
    if (kmDiaInp) kmDiaInp.value = "40";
    const motorInp = document.getElementById("inp-prof-motor");
    if (motorInp) motorInp.value = "";
    const modSelect = document.getElementById("inp-prof-modelo");
    if (modSelect) modSelect.innerHTML = '<option value="">Modelo...</option>';
    const anoSelect = document.getElementById("inp-prof-ano");
    if (anoSelect) anoSelect.innerHTML = '<option value="">Ano...</option>';
}

function excluirVeiculoAtivo() {
    editandoVeiculoId = null;
    const v = getVeiculoAtivo();
    if (!v) return;
    const nome = `${v.marca} ${v.modelo}`.trim() || "este veículo";
    if (!confirm(`Excluir "${nome}"?\n\nTodos os dados locais deste veículo serão removidos. Esta ação não pode ser desfeita.`)) return;

    const vehicles = getVeiculos();
    const idx = getIdxAtivo();
    if (v.id) removerChavesVeiculo(v.id);
    vehicles.splice(idx, 1);

    if (vehicles.length === 0) {
        localStorage.removeItem("car_vehicles");
        invalidarCacheVeiculos();
        localStorage.removeItem("car_active_idx");
        limparEspelhoLegadoVeiculo();
        registrosManutencao = [];
        listaNecessidades = [];
        if (typeof abastecimentos !== 'undefined') abastecimentos = [];
    } else {
        setIdxAtivo(Math.min(idx, vehicles.length - 1));
        salvarVeiculos(vehicles);
        recarregarDadosVeiculoAtivo();
    }

    renderizarDadosGlobais();
    renderizarSaudeVeiculo();
    renderizarHistoricoManutencao();
    renderizarPlanoNecessidades();
    if (typeof sincronizarLegado === 'function') sincronizarLegado();
    showToast("Veículo excluído.", "info");
}

function popularSelectorVeiculos() {
    const sel = document.getElementById("inp-vehicle-selector");
    if (!sel) return;
    const vehicles = getVeiculos();
    const idx = getIdxAtivo();

    if (vehicles.length === 0) {
        sel.innerHTML = '<option value="">VEÍCULO NÃO CONFIGURADO</option>';
        return;
    }

    sel.innerHTML = vehicles.map((v, i) => {
        const nome = (v.marca || v.modelo)
            ? `${v.marca || ''} ${v.modelo || ''} ${v.ano || ''}`.trim()
            : (v.placa ? v.placa : `Veículo ${i + 1} (incompleto)`);
        return `<option value="${escapeHtml(v.id)}" ${i === idx ? 'selected' : ''}>${escapeHtml(nome)}</option>`;
    }).join('');
}

function sincronizarLegado() {
    const v = getVeiculoAtivo();
    if (!v) { limparEspelhoLegadoVeiculo(); return; }
    localStorage.setItem("car_km", String(parseInt(v.km) || 0));
    localStorage.setItem("car_marca_nome", v.marca || "");
    localStorage.setItem("car_modelo_nome", v.modelo || "");
    localStorage.setItem("car_ano", v.ano || "");
    localStorage.setItem("car_ano_codigo", v.anoCodigo || "");
    localStorage.setItem("car_placa", v.placa || "");
    localStorage.setItem("car_vin", v.vin || "");
    localStorage.setItem("car_tanque_capacidade", v.tanqueCapacidade || "");
    localStorage.setItem("car_media_diaria", v.mediaDiaria || "40");
    // car_ultima_data é a data da última confirmação de KM (estimativa);
    // não pode ser atualizada a cada sincronização/renderização.
    localStorage.setItem("car_motor", v.motor || "");
    localStorage.setItem("car_combustivel", v.combustivel || "");
}

// ==========================================
// CATÁLOGO MESTRE DE MANUTENÇÃO
// Referência genérica (não é dado de nenhum veículo específico).
// Cada item pode vencer por KM, por tempo (meses), ou pelos dois —
// nesse caso vale o que vencer primeiro.
// ==========================================
const CATALOGO_MANUTENCAO = [
    { id: 'oleo_motor', nome: 'Óleo do Motor com Filtro', categoria: 'Motor & Transmissão', intervaloKm: 10000, intervaloMeses: 12, criticidade: 'Alta' },
    { id: 'correia_dentada', nome: 'Correia Dentada', categoria: 'Motor & Transmissão', intervaloKm: 60000, intervaloMeses: 60, criticidade: 'Crítica' },
    { id: 'bomba_dagua', nome: 'Bomba d\'Água', categoria: 'Motor & Transmissão', intervaloKm: 60000, intervaloMeses: 60, criticidade: 'Crítica' },
    { id: 'tensor_correia', nome: 'Tensor da Correia', categoria: 'Motor & Transmissão', intervaloKm: 60000, intervaloMeses: 60, criticidade: 'Crítica' },
    { id: 'filtro_ar_motor', nome: 'Filtro de Ar do Motor', categoria: 'Filtros & Alimentação', intervaloKm: 15000, intervaloMeses: 12, criticidade: 'Média' },
    { id: 'filtro_combustivel', nome: 'Filtro de Combustível', categoria: 'Filtros & Alimentação', intervaloKm: 10000, intervaloMeses: 12, criticidade: 'Alta' },
    { id: 'velas', nome: 'Jogo de Velas de Ignição', categoria: 'Ignição', intervaloKm: 40000, intervaloMeses: null, criticidade: 'Alta' },
    { id: 'bobina', nome: 'Bobina de Ignição', categoria: 'Ignição', intervaloKm: 80000, intervaloMeses: null, criticidade: 'Média' },
    { id: 'pastilha_dianteira', nome: 'Pastilha de Freio Dianteira', categoria: 'Freios', intervaloKm: 30000, intervaloMeses: null, criticidade: 'Crítica' },
    { id: 'disco_freio', nome: 'Disco de Freio (Par)', categoria: 'Freios', intervaloKm: 60000, intervaloMeses: null, criticidade: 'Crítica' },
    { id: 'fluido_freio', nome: 'Fluido de Freio', categoria: 'Freios', intervaloKm: null, intervaloMeses: 24, criticidade: 'Crítica' },
    { id: 'amortecedores', nome: 'Amortecedores', categoria: 'Suspensão & Direção', intervaloKm: 80000, intervaloMeses: null, criticidade: 'Alta' },
    { id: 'filtro_cabine', nome: 'Filtro de Cabine (Ar-Condicionado)', categoria: 'Ar Condicionado', intervaloKm: 15000, intervaloMeses: 12, criticidade: 'Média' },
    { id: 'bateria', nome: 'Bateria', categoria: 'Elétrica', intervaloKm: null, intervaloMeses: 48, criticidade: 'Alta' }
];

// Nomes reais que o usuário/oficina usam para cada item do catálogo.
// Sem isto, "Óleo do motor" não casava com "Óleo do Motor com Filtro"
// e a troca sumia do painel de saúde.
const ALIASES_CATALOGO_MANUTENCAO = {
    oleo_motor: ['oleo do motor', 'oleo de motor', 'oleo motor', 'troca de oleo', 'oleo e filtro', 'oleo + filtro', 'oleo do motor e filtro', 'oleo de motor (viscosidade do manual)'],
    correia_dentada: ['kit correia dentada', 'kit correia dentada e tensor', 'correia dentada e tensor'],
    bomba_dagua: ['bomba de agua', 'bomba dagua', 'bomba de agua / radiador'],
    filtro_ar_motor: ['filtro de ar', 'filtro do ar do motor'],
    filtro_combustivel: ['filtro do combustivel'],
    velas: ['velas', 'velas de ignicao', 'jogo de velas'],
    bobina: ['bobinas de ignicao', 'bobina'],
    pastilha_dianteira: ['pastilhas dianteiras', 'pastilha dianteira', 'pastilhas de freio dianteiras'],
    disco_freio: ['disco de freio dianteiro (par)', 'disco de freio dianteiro', 'discos de freio'],
    fluido_freio: ['fluido de freio dot4', 'fluido de freio dot 4', 'oleo de freio'],
    amortecedores: ['amortecedor dianteiro (par)', 'amortecedor traseiro (par)', 'amortecedor'],
    filtro_cabine: ['filtro de cabine (ar cond.)', 'filtro de cabine', 'filtro do ar-condicionado'],
    bateria: ['bateria automotiva']
};
function _normNomeManutencao(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
function registroDoCatalogo(r, catalogo) {
    if (!r || !catalogo) return false;
    if (r.catalogoId) return r.catalogoId === catalogo.id;
    const item = _normNomeManutencao(r.item);
    if (!item) return false;
    if (item === _normNomeManutencao(catalogo.nome)) return true;
    if ((ALIASES_CATALOGO_MANUTENCAO[catalogo.id] || []).includes(item)) return true;
    // Óleo do motor com qualquer sufixo ("Óleo do motor 5W30"), sem
    // confundir com óleo de transmissão/direção nem filtro sozinho.
    if (catalogo.id === 'oleo_motor' && /oleo/.test(item) && /motor/.test(item) &&
        !/transmissao|cambio|direcao/.test(item) && !item.startsWith('filtro')) return true;
    return false;
}
// Último registro = mais recente por DATA (item só-meses vence por
// tempo; ordenar só por km pegava registro antigo com km maior).
function ultimoRegistroDoItem(registros) {
    return (registros || []).slice().sort((a, b) =>
        (new Date(b.data || 0) - new Date(a.data || 0)) || ((b.km || 0) - (a.km || 0)))[0];
}

// Registros reais de manutenção do usuário — vazio até ele cadastrar algo.
// Persistido no localStorage, como o resto dos dados do veículo.
let registrosManutencao = [];
let editandoManutencaoIndex = null;

function carregarRegistrosManutencao() {
    try {
        registrosManutencao = JSON.parse(localStorage.getItem(chaveV("maint_records"))) || [];
    } catch (e) {
        console.error("Erro ao carregar registros de manutenção:", e);
        registrosManutencao = [];
    }
}

function salvarRegistrosManutencao() {
    try {
        localStorage.setItem(chaveV("maint_records"), JSON.stringify(registrosManutencao));
    } catch (e) {
        // Quota cheia: avisa e sinaliza falha, sem fingir que salvou.
        if (typeof showToast === 'function') showToast('Armazenamento cheio: não foi possível salvar. Exporte um backup e libere espaço.', 'error', 8000);
        return false;
    }
    marcarDadosAlterados();
    marcarDadosAtualizados();
    return true;
}

function formatarDataBR(isoDate) {
    if (!isoDate) return '--';
    const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '--';
    return `${m[3]}/${m[2]}/${m[1]}`;
}

function validarPlaca(placa) {
    if (!placa) return true;
    const p = String(placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
    // Padrao antigo ABC1234 ou Mercosul ABC1D23
    return /^[A-Z]{3}[0-9]{4}$/.test(p) || /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(p);
}

function validarVIN(vin) {
    if (!vin) return true;
    // VIN nao usa I, O nem Q
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(String(vin).toUpperCase());
}

// ==========================================
// DECODIFICADOR VIN (Chassi) — Brasil
// Extrai fabricante (WMI) e ano/modelo (posição 10)
// ==========================================
const WMI_BRASIL = {
    '9BW': { marca: 'Volkswagen', tipo: 'Carro' },
    '9BG': { marca: 'GM (Chevrolet)', tipo: 'Carro' },
    '9BF': { marca: 'Ford', tipo: 'Caminhão' },
    '9BD': { marca: 'Fiat', tipo: 'Carro' },
    '9BS': { marca: 'Peugeot', tipo: 'Carro' },
    '9BM': { marca: 'Citroën', tipo: 'Carro' },
    '9BR': { marca: 'Toyota', tipo: 'Carro' },
    '9BY': { marca: 'Audi', tipo: 'Carro' },
    '93K': { marca: 'Mercedes-Benz', tipo: 'Carro' },
    '93R': { marca: 'Land Rover', tipo: 'Carro' },
    '934': { marca: 'Jeep', tipo: 'Carro' },
    '9DY': { marca: 'Mitsubishi', tipo: 'Carro' },
    '9C2': { marca: 'Honda', tipo: 'Moto' },
    '9C6': { marca: 'Yamaha', tipo: 'Moto' },
    '9C8': { marca: 'Agrale', tipo: 'Caminhão' },
    '932': { marca: 'Harley-Davidson', tipo: 'Moto' },
    '9BV': { marca: 'Volvo', tipo: 'Caminhão' },
    '93M': { marca: 'International', tipo: 'Caminhão' },
    '9DB': { marca: 'Mercedes-Benz', tipo: 'Caminhão' },
    '99L': { marca: 'BYD', tipo: 'Carro' },
    '9C5': { marca: 'Kasinski', tipo: 'Moto' },
    '93X': { marca: 'Trolley', tipo: 'Ônibus' },
    '94M': { marca: 'Busscar', tipo: 'Ônibus' }
};

const ANO_VIN = {
    'A': [1980, 2010], 'B': [1981, 2011], 'C': [1982, 2012],
    'D': [1983, 2013], 'E': [1984, 2014], 'F': [1985, 2015],
    'G': [1986, 2016], 'H': [1987, 2017], 'J': [1988, 2018],
    'K': [1989, 2019], 'L': [1990, 2020], 'M': [1991, 2021],
    'N': [1992, 2022], 'P': [1993, 2023], 'R': [1994, 2024],
    'S': [1995, 2025], 'T': [1996, 2026], 'V': [1997, 2027],
    'W': [1998, 2028], 'X': [1999, 2029], 'Y': [2000, 2030],
    '1': [2001, 2001], '2': [2002, 2002], '3': [2003, 2003],
    '4': [2004, 2004], '5': [2005, 2005], '6': [2006, 2006],
    '7': [2007, 2007], '8': [2008, 2008], '9': [2009, 2009]
};

function decodificarVIN(vin) {
    if (!vin || vin.length !== 17) return null;
    vin = vin.toUpperCase();

    const wmi = vin.substring(0, 3);
    const info = WMI_BRASIL[wmi] || null;

    const codigoAno = vin[9];
    const anos = ANO_VIN[codigoAno];
    let anoModelo = null;
    if (anos) {
        anoModelo = anos[1] >= 2010 ? anos[1] : anos[0];
    }

    const paisCodigo = vin[0];
    const paisMap = { '9': 'Brasil', '1': 'EUA', '2': 'Canadá', '3': 'México', 'J': 'Japão', 'W': 'Alemanha', 'S': 'Inglaterra', 'K': 'Coreia', 'Z': 'Itália' };
    const pais = paisMap[paisCodigo] || 'Desconhecido';

    return {
        wmi: wmi,
        fabricante: info ? info.marca : null,
        tipo: info ? info.tipo : null,
        pais: pais,
        anoModelo: anoModelo,
        codigoAno: codigoAno,
        serial: vin.substring(11, 17)
    };
}

function aplicarDecodificacaoVIN() {
    const inpVin = document.getElementById("inp-prof-vin");
    const vin = inpVin ? inpVin.value.trim().toUpperCase() : "";
    if (!vin || vin.length !== 17) return;

    const dados = decodificarVIN(vin);
    if (!dados) return;


    if (dados.fabricante) {
        const inpMarca = document.getElementById("inp-prof-marca");
        if (inpMarca && !inpMarca.value.trim()) {
            inpMarca.value = dados.fabricante;
            showToast(`VIN detectado: ${dados.fabricante} (${dados.pais})`, "info");
        }
    }

    if (dados.anoModelo) {
        const anoSelect = document.getElementById("inp-prof-ano");
        if (anoSelect) {
            const existeOpcao = Array.from(anoSelect.options).some(o => o.value === String(dados.anoModelo));
            if (!existeOpcao && dados.fabricante) {
                preencherPerfil(dados.fabricante, "", String(dados.anoModelo));
            } else if (existeOpcao) {
                anoSelect.value = String(dados.anoModelo);
                onAnoChange('inp-prof');
            }
        }
    }
}

function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'toastOut 0.3s ease-in forwards';
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ===== Modais: Esc e clique fora consistentes em todos =====
// Todo .modal-overlay fecha com Esc (o de cima, se houver mais de um) e
// clicando no fundo. Modais estáticos só escondem; dinâmicos são removidos.
function fecharModalOverlay(m) {
    if (!m) return;
    if (m.id === 'modal-maint-wrapper') { closeMaintModal(); return; }
    if (m.id === 'modal-boas-vindas') { fecharPrimeiraVez(); return; }
    if (m.id === 'modal-estimativa') { m.classList.add('hidden'); return; }
    m.remove();
}
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const abertos = document.querySelectorAll('.modal-overlay:not(.hidden)');
    if (!abertos.length) return;
    e.preventDefault();
    fecharModalOverlay(abertos[abertos.length - 1]);
});
document.addEventListener('click', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('modal-overlay')) {
        fecharModalOverlay(e.target);
    }
});

// Formulário em modal no lugar do prompt do navegador: campos =
// [{id, rotulo, valor, tipo ('texto'|'numero'), opcoes (array p/ select)}].
// aoSalvar(valores) pode retornar false p/ manter o modal aberto.
function abrirFormularioModal({ titulo, campos, textoSalvar = 'Salvar', aoSalvar }) {
    document.getElementById('modal-formulario')?.remove();
    const m = document.createElement('div');
    m.className = 'modal-overlay';
    m.id = 'modal-formulario';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', titulo);
    const campoHtml = (c) => {
        const id = 'form-modal-' + c.id;
        const controle = c.opcoes
            ? `<select id="${id}">${c.opcoes.map(o => `<option${o === c.valor ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`
            : `<input id="${id}" type="text" ${c.tipo === 'numero' ? 'inputmode="decimal"' : ''} value="${escapeHtml(c.valor ?? '')}" placeholder="${escapeHtml(c.placeholder || '')}">`;
        return `<div style="margin-bottom:12px;"><label for="${id}">${escapeHtml(c.rotulo)}</label>${controle}</div>`;
    };
    m.innerHTML = `<div class="modal-content glass-card" style="max-width:440px;">
        <h4 style="margin:0 0 14px; color:var(--accent);">${escapeHtml(titulo)}</h4>
        ${campos.map(campoHtml).join('')}
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:4px;">
            <button class="btn-main" id="form-modal-salvar">${escapeHtml(textoSalvar)}</button>
            <button class="btn-main" style="background:var(--glass); color:#fff; border:1px solid rgba(255,255,255,0.1)" onclick="document.getElementById('modal-formulario').remove()">Cancelar</button>
        </div>
    </div>`;
    document.body.appendChild(m);
    m.querySelector('#form-modal-salvar').addEventListener('click', () => {
        const valores = {};
        campos.forEach(c => { valores[c.id] = document.getElementById('form-modal-' + c.id).value; });
        if (aoSalvar(valores) !== false) m.remove();
    });
    m.querySelector('input, select')?.focus();
}

function popularDatalistManutencao() {
    const dl = document.getElementById('list-maint-itens');
    if (!dl) return;
    dl.innerHTML = '';
    CATALOGO_MANUTENCAO.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.nome;
        dl.appendChild(opt);
    });
}

// Inicialização do App e Verificação de Dados Dinâmicos
document.addEventListener("DOMContentLoaded", async () => {
    try {
        // App SEMPRE inicia desligado: nenhum dado simulado aparece ate o usuario ligar.
        if (typeof pararSimulacao === 'function') pararSimulacao();
        else if (typeof simulationIntervalId !== 'undefined' && simulationIntervalId) { clearInterval(simulationIntervalId); simulationIntervalId = null; }
        if (typeof atualizarBadgeconexao === 'function') atualizarBadgeconexao();
        if (typeof atualizarBotaoSimulacao === 'function') atualizarBotaoSimulacao();
        carregarRegistrosManutencao();
        if (typeof carregarAbastecimentos === 'function') carregarAbastecimentos();
        popularDatalistManutencao();
        await initStaticSelects();

        const btnToggle = document.getElementById("btn-toggle-form");
        if (btnToggle) {
            btnToggle.addEventListener("click", () => {
                        toggleFormVeiculo();
            });
        }

        const inpVin = document.getElementById("inp-prof-vin");
        if (inpVin) {
            inpVin.addEventListener("input", () => {
                const v = inpVin.value.trim().toUpperCase();
                if (v.length === 17) aplicarDecodificacaoVIN();
            });
        }

        verificarOnboardingESincronizacao();
        if (typeof atualizarLogCount === 'function') atualizarLogCount();
    } catch(e) {
        console.error('Erro na inicialização:', e);
        if (typeof AGXLogger !== 'undefined') AGXLogger.error('init', e.message, { stack: e.stack });
        if (typeof showToast === 'function') showToast('Algo falhou ao iniciar. Se persistir, exporte o log no Perfil.', 'warning', 8000);
    }
});

const MARCAS_FIPE = [
    { codigo: "59", nome: "Volkswagen" },
    { codigo: "60", nome: "GM (Chevrolet)" },
    { codigo: "22", nome: "Fiat" },
    { codigo: "17", nome: "Ford" },
    { codigo: "20", nome: "Honda" },
    { codigo: "56", nome: "Toyota" },
    { codigo: "21", nome: "Hyundai" },
    { codigo: "33", nome: "Kia" },
    { codigo: "35", nome: "Nissan" },
    { codigo: "42", nome: "Renault" },
    { codigo: "38", nome: "Peugeot" },
    { codigo: "12", nome: "Citroën" },
    { codigo: "26", nome: "Jeep" },
    { codigo: "5", nome: "Audi" },
    { codigo: "7", nome: "BMW" },
    { codigo: "34", nome: "Mercedes-Benz" },
    { codigo: "57", nome: "Volvo" },
    { codigo: "36", nome: "Mitsubishi" },
    { codigo: "47", nome: "Suzuki" },
    { codigo: "48", nome: "CAOA Chery" },
    { codigo: "63", nome: "BYD" },
    { codigo: "31", nome: "Land Rover" },
    { codigo: "50", nome: "Chery" },
    { codigo: "58", nome: "Troller" },
    { codigo: "54", nome: "Porsche" },
    { codigo: "29", nome: "Iveco" },
    { codigo: "3", nome: "Agrale" },
    { codigo: "32", nome: "MINI" },
    { codigo: "19", nome: "Alfa Romeo" },
    { codigo: "24", nome: "JAC" },
    { codigo: "62", nome: "RAM" },
    { codigo: "53", nome: "Subaru" },
    { codigo: "61", nome: "Dodge" }
];

const MARCAS_ALIASES = {
    'vw': 'Volkswagen', 'volks': 'Volkswagen', 'volkswagen': 'Volkswagen',
    'gm': 'GM (Chevrolet)', 'chevrolet': 'GM (Chevrolet)', 'chevy': 'GM (Chevrolet)',
    'fiat': 'Fiat', 'ford': 'Ford', 'honda': 'Honda', 'toyota': 'Toyota',
    'hyundai': 'Hyundai', 'kia': 'Kia', 'nissan': 'Nissan', 'renault': 'Renault',
    'peugeot': 'Peugeot', 'citroen': 'Citroën', 'citroën': 'Citroën',
    'jeep': 'Jeep', 'audi': 'Audi', 'bmw': 'BMW',
    'mercedes': 'Mercedes-Benz', 'mercedes-benz': 'Mercedes-Benz',
    'volvo': 'Volvo', 'mitsubishi': 'Mitsubishi', 'suzuki': 'Suzuki',
    'chery': 'Chery', 'caoa chery': 'CAOA Chery', 'caoa': 'CAOA Chery',
    'land rover': 'Land Rover', 'range rover': 'Land Rover',
    'dodge': 'Dodge', 'ram': 'RAM', 'porsche': 'Porsche', 'mini': 'MINI',
    'subaru': 'Subaru', 'byd': 'BYD', 'jac': 'JAC',
    'ssangyong': 'SsangYong', 'lifan': 'Lifan',
    'alfa': 'Alfa Romeo', 'alfa romeo': 'Alfa Romeo',
    'ferrari': 'Ferrari', 'lexus': 'Lexus',
    'gurgel': 'Gurgel', 'buggy': 'Buggy', 'troller': 'Troller'
};

function resolverMarca(texto) {
    const t = texto.toLowerCase().trim();
    if (!t) return null;
    let found = MARCAS_FIPE.find(m => m.nome.toLowerCase() === t);
    if (found) return found;
    const alias = MARCAS_ALIASES[t];
    if (alias) found = MARCAS_FIPE.find(m => m.nome === alias);
    if (found) return found;
    // Prefixo só resolve se for único e tiver pelo menos 3 letras;
    // substring genérica casava marca errada em silêncio.
    if (t.length >= 3) {
        const prefixos = MARCAS_FIPE.filter(m => m.nome.toLowerCase().startsWith(t));
        if (prefixos.length === 1) return prefixos[0];
    }
    return null;
}

async function initStaticSelects() {
    marcasCache = MARCAS_FIPE;
    ['inp-prof'].forEach(prefix => {
        const input = document.getElementById(prefix + '-marca');
        if (!input) return;
        const wrap = document.createElement('div');
        wrap.className = 'combo-wrap';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
        input.removeAttribute('list');
        input.setAttribute('autocomplete', 'off');

        const list = document.createElement('div');
        list.className = 'combo-list';
        list.id = prefix + '-combo-list';
        wrap.appendChild(list);

        marcasCache.forEach(m => {
            const item = document.createElement('div');
            item.className = 'combo-item';
            item.textContent = m.nome;
            item.dataset.value = m.nome;
            list.appendChild(item);
        });

        let highlighted = -1;
        const getVisible = () => [...list.querySelectorAll('.combo-item')].filter(i => i.style.display !== 'none');

        function showAll() {
            list.querySelectorAll('.combo-item').forEach(i => {
                i.style.display = '';
                i.classList.remove('highlighted');
            });
            highlighted = -1;
            list.classList.add('open');
        }

        function showFiltered(text) {
            const t = text.toLowerCase().trim();
            let count = 0;
            list.querySelectorAll('.combo-item').forEach(item => {
                const match = !t || item.dataset.value.toLowerCase().includes(t);
                item.style.display = match ? '' : 'none';
                if (match) count++;
            });
            highlighted = -1;
            list.querySelectorAll('.combo-item').forEach(i => i.classList.remove('highlighted'));
            list.classList.toggle('open', count > 0);
        }

        input.addEventListener('click', (e) => {
            e.stopPropagation();
            showAll();
        });

        input.addEventListener('input', () => {
            showFiltered(input.value);
        });

        input.addEventListener('keydown', (e) => {
            const visible = getVisible();
            if (!visible.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                highlighted = Math.min(highlighted + 1, visible.length - 1);
                visible.forEach((v, i) => v.classList.toggle('highlighted', i === highlighted));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                highlighted = Math.max(highlighted - 1, 0);
                visible.forEach((v, i) => v.classList.toggle('highlighted', i === highlighted));
            } else if (e.key === 'Enter' && highlighted >= 0) {
                e.preventDefault();
                selectItem(visible[highlighted]);
            } else if (e.key === 'Escape') {
                list.classList.remove('open');
            }
        });

        list.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('combo-item')) {
                e.preventDefault();
                selectItem(e.target);
            }
        });

        function selectItem(item) {
            input.value = item.dataset.value;
            list.classList.remove('open');
            executarMarcaChange(prefix);
        }

        document.addEventListener('click', () => {
            list.classList.remove('open');
        });
    });
}

async function executarMarcaChange(prefix) {
    const input = document.getElementById(prefix + '-marca');
    const anoSelect = document.getElementById(prefix + '-ano');
    const modSelect = document.getElementById(prefix + '-modelo');
    const brand = resolverMarca(input.value);

    if (!brand) return;

    input.value = brand.nome;
    anoSelect.innerHTML = '<option value="">Carregando anos...</option>';
    modSelect.innerHTML = '<option value="">Modelo...</option>';

    let anos = cacheGet(`fipe_v2_years_${brand.codigo}`);
    if (!anos) {
        try {
            const resp = await fetchComTimeout(`${API_FIPE_V2}/${brand.codigo}/years`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            anos = await resp.json();
            cacheSet(`fipe_v2_years_${brand.codigo}`, anos);
        } catch (e) {
            console.error("Erro ao carregar anos:", e);
            anoSelect.innerHTML = '<option value="">Erro ao carregar. Toque para tentar</option>';
            anoSelect.onclick = () => executarMarcaChange(prefix);
            return;
        }
    }

    anoSelect.onclick = null;
    const anosUnicos = {};
    (Array.isArray(anos)?anos:[]).forEach(a => {
        const anoNum = a.code.split('-')[0];
        if (!anosUnicos[anoNum]) anosUnicos[anoNum] = [];
        anosUnicos[anoNum].push(a);
    });
    const anosOrdenados = Object.keys(anosUnicos).sort((a, b) => b - a);
    anosPorModeloCache[`${prefix}_years`] = anosUnicos;
    anoSelect.innerHTML = '<option value="">Ano...</option>';
    anosOrdenados.forEach(ano => {
        const opt = document.createElement('option');
        opt.value = ano;
        opt.textContent = `${ano} (${anosUnicos[ano].length} ver.)`;
        anoSelect.appendChild(opt);
    });
}

async function onAnoChange(prefix) {
    const brand = resolverMarca(document.getElementById(prefix + '-marca').value);
    const anoSel = document.getElementById(prefix + '-ano').value;
    const modSelect = document.getElementById(prefix + '-modelo');

    modSelect.innerHTML = '<option value="">Modelo...</option>';
    if (!brand || !anoSel) return;

    const anosUnicos = anosPorModeloCache[`${prefix}_years`] || {};
    const versoesDoAno = anosUnicos[anoSel] || [];
    const yearCodes = versoesDoAno.map(v => v.code);

    const cacheKey = `fipe_v2_mods_${brand.codigo}_${anoSel}`;
    let modelos = cacheGet(cacheKey);

    if (!modelos) {
        try {
            const allModels = {};
            for (const yearId of yearCodes) {
                try {
                    const resp = await fetchComTimeout(`${API_FIPE_V2}/${brand.codigo}/years/${yearId}/models`);
                    if (!resp.ok) continue;
                    const batch = await resp.json();
                    batch.forEach(m => { allModels[m.code] = m; });
                } catch {}
            }
            modelos = Object.values(allModels);
            if (modelos.length > 0) cacheSet(cacheKey, modelos);
        } catch (e) {
            console.error("Erro ao carregar modelos:", e);
            modSelect.innerHTML = '<option value="">Erro ao carregar</option>';
            return;
        }
    }

    modSelect.innerHTML = '<option value="">Modelo...</option>';
    (Array.isArray(modelos)?modelos:[]).forEach(mod => {
        const opt = document.createElement('option');
        opt.value = mod.code;
        opt.textContent = mod.name;
        modSelect.appendChild(opt);
    });
}

async function onModeloChange() {
    const brand = resolverMarca(document.getElementById('inp-prof-marca').value);
    const anoSelect = document.getElementById('inp-prof-ano');
    const modSelect = document.getElementById('inp-prof-modelo');
    const fipeInfo = document.getElementById('fipe-info-display');

    if (!brand || !anoSelect.value || !modSelect.value) {
        if (fipeInfo) fipeInfo.classList.add('hidden');
        return;
    }

    const modeloCode = modSelect.value;
    const modeloNome = modSelect.options[modSelect.selectedIndex].text;
    const anoNum = anoSelect.value;

    const versoesDoAno = anosPorModeloCache['inp_prof_years']?.[anoNum] || [];
    const codigosAno = versoesDoAno.map(v => v.code);

    let dados = null;
    for (const anoCode of codigosAno) {
        const cacheKey = `fipe_v1_price_${brand.codigo}_${modeloCode}_${anoCode}`;
        dados = cacheGet(cacheKey);
        if (dados) break;
        try {
            const resp = await fetchComTimeout(`${API_FIPE_V1}/${brand.codigo}/modelos/${modeloCode}/anos/${anoCode}`);
            if (!resp.ok) continue;
            dados = await resp.json();
            cacheSet(cacheKey, dados);
            break;
        } catch { continue; }
    }

    if (dados && dados.Valor) {
        window.__fipeAtual = {
            valor: dados.Valor, codigo: dados.CodigoFipe || '',
            mesReferencia: dados.MesReferencia || '',
            marcaCodigo: brand.codigo, modeloCodigo: modeloCode,
            anoCodigoFipe: (codigosAno[0] || ''), consultadoEm: new Date().toISOString()
        };
    }
    if (dados && dados.Combustivel) aplicarCombustivelFipe(dados.Combustivel);

    if (fipeInfo && dados && dados.Valor) {
        const combustivel = dados.Combustivel || '';
        const valor = dados.Valor || '';
        const codigoFipe = dados.CodigoFipe || '';
        fipeInfo.innerHTML = `
            <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
                ${valor ? `<span style="font-size:11px; color:var(--success); font-weight:700;"><i class="fas fa-tag"></i> ${escapeHtml(valor)}</span>` : ''}
                ${combustivel ? `<span style="font-size:10px; color:#94a3b8;"><i class="fas fa-gas-pump"></i> ${escapeHtml(combustivel)}</span>` : ''}
                ${codigoFipe ? `<span style="font-size:11px; color:#94a3b8;">FIPE: ${escapeHtml(codigoFipe)}</span>` : ''}
            </div>
        `;
        fipeInfo.classList.remove('hidden');
    } else {
        if (fipeInfo) fipeInfo.classList.add('hidden');
    }

    const tanqueInput = document.getElementById('inp-prof-tanque');
    if (tanqueInput && !tanqueInput.value) {
        const nomeLower = modeloNome.toLowerCase();
        for (const [key, litros] of Object.entries(TANQUE_POR_MODELO).sort((a, b) => b[0].length - a[0].length)) {
            if (nomeLower.includes(key)) {
                tanqueInput.value = litros;
                tanqueInput.placeholder = `${litros}L (auto)`;
                break;
            }
        }
    }

    const specsContainer = document.getElementById('specs-display');
    if (specsContainer) {
        try {
            const db = await loadVeiculosDB();
            if (db) {
                const specs = buscarSpecs(brand.nome, modeloNome, anoNum);
                renderizarSpecs(specs, specsContainer);
            }
        } catch {}
    }
}

function verificarOnboardingESincronizacao() {
    migrarDadosLegadoSeNecessario();
    sincronizarLegado();

    const vehicles = getVeiculos();
    const km = parseInt(localStorage.getItem("car_km")) || 0;

    if (vehicles.length === 0 && km <= 0) {
        // Primeira vez é uma só: o modal de boas-vindas com CTA de cadastro
        // (mostrarPrimeiraVez). Nada de toast competindo com ele.
        renderizarDadosGlobais();
    } else {
        processarEstimativaDeQuilometragem();
        renderizarDadosGlobais();
    }
}

function processarEstimativaDeQuilometragem() {
    let ultimaDataStr = localStorage.getItem("car_ultima_data");
    if (!ultimaDataStr) return;

    let ultimaData = new Date(ultimaDataStr);
    let hoje = new Date();
    
    let diferencaTempo = hoje.getTime() - ultimaData.getTime();
    let diferencaDias = Math.floor(diferencaTempo / (1000 * 3600 * 24));

    if (diferencaDias >= 1) {
        let kmAtual = getKmAtual();
        let v = getVeiculoAtivo();
        let mediaDiaria = v ? (parseInt(v.mediaDiaria) || 40) : 40;
        let kmSugerida = kmAtual + (diferencaDias * mediaDiaria);

        document.getElementById("lbl-estimativa-dias").innerText = `Faz ${diferencaDias} dia(s) desde sua última sincronização.`;
        document.getElementById("txt-km-sugerida").innerText = kmSugerida.toLocaleString() + " KM";
        document.getElementById("inp-km-estimada-editavel").value = kmSugerida;

        document.getElementById("modal-estimativa").classList.remove("hidden");
    }
}

function confirmarEstimativa() {
    let kmFinal = parseInt(document.getElementById("inp-km-estimada-editavel").value);

    if (kmFinal && kmFinal > 0) {
        const vehicles = getVeiculos();
        const idx = getIdxAtivo();
        if (vehicles[idx]) {
            vehicles[idx].km = kmFinal;
            salvarVeiculos(vehicles);
            sincronizarLegado();
        }
        renderizarDadosGlobais();
    }
    localStorage.setItem("car_ultima_data", new Date().toISOString());
    document.getElementById("modal-estimativa").classList.add("hidden");
}

function renderizarDadosGlobais() {
    const v = getVeiculoAtivo();
    const temVeiculo = !!v;

    const km = v ? (parseInt(v.km) || 0) : 0;
    const marcaNome = v ? (v.marca || "") : "";
    const modeloNome = v ? (v.modelo || "") : "";
    const ano = v ? (v.ano || "--") : "--";
    const placa = v ? (v.placa || "") : "";
    const vin = v ? (v.vin || "") : "";

    popularSelectorVeiculos();

    try {
        renderizarOdometro();
        renderizarFipePerfil();
        if (typeof renderizarExtrasPerfil === 'function') renderizarExtrasPerfil();
        document.getElementById("lbl-veiculo-ano").innerText = `Ano: ${ano}`;
    } catch(e) {
    }

    const lblPlaca = document.getElementById("lbl-placa");
    if (lblPlaca) {
        if (placa) {
            lblPlaca.innerText = placa;
            document.getElementById("lbl-placa-container").classList.remove("hidden");
        } else {
            document.getElementById("lbl-placa-container").classList.add("hidden");
        }
    }

    const lblVin = document.getElementById("lbl-vin");
    if (lblVin) {
        if (vin) {
            lblVin.innerText = vin;
            document.getElementById("lbl-vin-container").classList.remove("hidden");
        } else {
            document.getElementById("lbl-vin-container").classList.add("hidden");
        }
    }

    const btnExcluir = document.getElementById("btn-excluir-veiculo");
    if (btnExcluir) btnExcluir.classList.toggle("hidden", !temVeiculo);
    const btnEditar = document.getElementById("btn-editar-veiculo");
    if (btnEditar) btnEditar.classList.toggle("hidden", !temVeiculo);

    // Sem veículo, a seção Documentos e custos só mostraria cards vazios.
    const secaoDocs = document.getElementById("secao-perfil-documentos");
    if (secaoDocs) secaoDocs.classList.toggle("hidden", !temVeiculo);
    if (typeof atualizarBannerScanner === 'function') atualizarBannerScanner();

    const txtToggle = document.getElementById("btn-toggle-text");
    if (txtToggle) txtToggle.innerText = "Adicionar novo Veículo";

    document.getElementById("inp-prof-km").value = km || "";
    const inpPlaca = document.getElementById("inp-prof-placa");
    if (inpPlaca) inpPlaca.value = placa;
    const inpUfLic = document.getElementById("inp-prof-uf-licenciamento");
    if (inpUfLic) {
        const ufLicSalva = (v && typeof normalizarUfLicenciamento === 'function') ? normalizarUfLicenciamento(v.ufLicenciamento) : null;
        inpUfLic.value = ufLicSalva || ((typeof ufDaPlaca === 'function') ? (ufDaPlaca(placa) || "") : "");
        _ufLicenciamentoManual = !!ufLicSalva;
    }
    const inpVin = document.getElementById("inp-prof-vin");
    if (inpVin) inpVin.value = vin;
    const inpTanque = document.getElementById("inp-prof-tanque");
    if (inpTanque) inpTanque.value = v ? (v.tanqueCapacidade || "") : "";
    const inpKmDia = document.getElementById("inp-prof-km-dia");
    if (inpKmDia) inpKmDia.value = v ? (v.mediaDiaria || "40") : "";
    const inpMotor = document.getElementById("inp-prof-motor");
    if (inpMotor) inpMotor.value = v ? (v.motor || "") : "";

    preencherPerfil(marcaNome, modeloNome, ano);

    const kmLitro = calcularKmPorLitro();
    const elConsumoMedio = document.getElementById("val-consumo-medio");
    if (elConsumoMedio) {
        elConsumoMedio.innerHTML = kmLitro ? `${kmLitro} <small style="font-size:10px">km/L</small>` : `-- <small style="font-size:10px">km/L</small>`;
    }

    renderizarAlertasManutencao();
    renderizarRecentes();
}

async function preencherPerfil(marca, modelo, ano) {
    const marcaInput = document.getElementById("inp-prof-marca");
    const anoSelect = document.getElementById("inp-prof-ano");
    const modSelect = document.getElementById("inp-prof-modelo");

    if (!marca) return;
    marcaInput.value = marca;

    const brand = resolverMarca(marca);
    if (!brand) return;

    let anos = cacheGet(`fipe_v2_years_${brand.codigo}`);
    if (!anos) {
        try {
            const resp = await fetchComTimeout(`${API_FIPE_V2}/${brand.codigo}/years`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            anos = await resp.json();
            cacheSet(`fipe_v2_years_${brand.codigo}`, anos);
        } catch (e) { return; }
    }

    const anosUnicos = {};
    (Array.isArray(anos)?anos:[]).forEach(a => {
        const anoNum = a.code.split('-')[0];
        if (!anosUnicos[anoNum]) anosUnicos[anoNum] = [];
        anosUnicos[anoNum].push(a);
    });
    anosPorModeloCache['inp-prof_years'] = anosUnicos;

    const anosOrdenados = Object.keys(anosUnicos).sort((a, b) => b - a);
    anoSelect.innerHTML = '<option value="">Ano...</option>';
    anosOrdenados.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a;
        opt.textContent = `${a} (${anosUnicos[a].length} ver.)`;
        if (a === String(ano).slice(0, 4)) opt.selected = true;
        anoSelect.appendChild(opt);
    });

    ano = String(ano || '').slice(0, 4);
    if (ano && anosUnicos[ano]) {
        anoSelect.value = ano;
        await onAnoChange('inp-prof');
        if (modelo) {
            const modelOpts = Array.from(modSelect.options);
            const match = modelOpts.find(o => o.text.toLowerCase() === modelo.toLowerCase()) || modelOpts.find(o => o.text.toLowerCase().includes(modelo.toLowerCase().split(' ')[0]) && modelo.toLowerCase().includes(o.text.toLowerCase().split(' ')[0]));
            if (match) {
                modSelect.value = match.value;
                onModeloChange();
            }
        }
    }
}

// Quilometragem quase nunca vem automática do OBD2 (poucos carros expõem
// odômetro). Então toda informação manual de KM — manutenção, abastecimento,
// edição do odômetro — atualiza o KM do veículo, e é esse KM que alimenta
// os prazos de todas as outras manutenções.
function atualizarKmVeiculo(kmNovo, fonte) {
    const km = parseInt(kmNovo);
    if (!km || km <= 0) return false;
    const atual = getKmAtual();
    if (km <= atual) return false;
    const veiculos = getVeiculos();
    const idx = getIdxAtivo();
    if (veiculos[idx]) { veiculos[idx].km = km; salvarVeiculos(veiculos); }
    try { localStorage.setItem("car_km", String(km)); localStorage.setItem(chaveV("km_atualizado_em"), String(Date.now())); } catch (e) {}
    marcarDadosAlterados();
    if (typeof AGXLogger !== 'undefined') AGXLogger.log('KM_ATUALIZADO', `${atual} -> ${km} (${fonte || 'manual'})`);
    renderizarOdometro();
    return true;
}
function renderizarOdometro() {
    const odo = document.getElementById('txt-odometro');
    if (!odo) return;
    const km = getKmAtual();
    odo.textContent = km > 0 ? km.toLocaleString('pt-BR') + ' km' : '-- km';
    const quando = document.getElementById('txt-odometro-quando');
    if (quando) {
        let ts = 0;
        try { ts = parseInt(localStorage.getItem(chaveV("km_atualizado_em"))) || 0; } catch (e) {}
        if (!ts) { quando.textContent = km > 0 ? 'Toque em Atualizar KM quando abastecer ou fizer manutenção' : 'Informe o KM do painel para ativar os lembretes'; return; }
        const dias = Math.floor((Date.now() - ts) / 86400000);
        quando.textContent = dias <= 0 ? 'Atualizado hoje' : dias === 1 ? 'Atualizado ontem' : `Atualizado há ${dias} dias` + (dias >= 30 ? ' — os prazos podem estar atrasados' : '');
        quando.style.color = dias >= 30 ? 'var(--warning)' : '#94a3b8';
    }
}
function getKmAtual() {
    const v = getVeiculoAtivo();
    return v ? (parseInt(v.km) || 0) : (parseInt(localStorage.getItem("car_km")) || 0);
}

function getTanqueCapacidade() {
    const v = getVeiculoAtivo();
    return v ? (parseInt(v.tanqueCapacidade) || 50) : (parseInt(localStorage.getItem("car_tanque_capacidade")) || 50);
}

function registrarTrocaItem(nomeItem, categoria) {
    const kmAtual = getKmAtual();
    const hoje = new Date().toISOString().split('T')[0];

    const selSistema = document.getElementById('maint-sistema');
    if (selSistema) {
        for (let i = 0; i < selSistema.options.length; i++) {
            if (selSistema.options[i].value === categoria) {
                selSistema.selectedIndex = i;
                break;
            }
        }
    }

    const inpItem = document.getElementById('maint-item');
    if (inpItem) inpItem.value = nomeItem;

    const inpData = document.getElementById('maint-data');
    if (inpData) inpData.value = hoje;

    const inpKm = document.getElementById('maint-km');
    if (inpKm) inpKm.value = kmAtual || '';

    editandoManutencaoIndex = null;
    if (typeof resetarFotoNotaModal === 'function') resetarFotoNotaModal();
    const tit = document.getElementById('maint-modal-titulo');
    if (tit) tit.textContent = 'NOVO REGISTRO — ' + nomeItem.toUpperCase();
    const btn = document.getElementById('maint-save-btn');
    if (btn) btn.textContent = 'Salvar';

    openMaintModal();
}

function renderizarSaudeVeiculo() {
    const container = document.getElementById('maint-saude');
    if (!container) return;

    const kmAtual = getKmAtual();
    const hoje = new Date();
    container.innerHTML = '<div style="font-size:10px; color:var(--accent); text-transform:uppercase; margin-bottom:10px; font-weight:800; letter-spacing:1px;">Painel de Saúde do Veículo</div>';

    CATALOGO_MANUTENCAO.forEach(catalogo => {
        // Acha o registro mais recente do usuário para esse item
        const registrosDoItem = registrosManutencao.filter(r => registroDoCatalogo(r, catalogo));
        const ultimoRegistro = ultimoRegistroDoItem(registrosDoItem);

        const card = document.createElement('div');
        card.className = 'glass-card';
        card.style = 'margin-bottom: 12px; padding: 14px;';

        if (!ultimoRegistro) {
            card.style.cursor = 'pointer';
            card.onclick = () => registrarTrocaItem(catalogo.nome, catalogo.categoria);
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <strong style="font-size:13px; color:#fff;">${escapeHtml(catalogo.nome)}</strong>
                    <span style="color:#94a3b8; font-weight:700; font-size:10px; text-transform:uppercase;">Sem histórico</span>
                </div>
                <div style="font-size:11px; color:#94a3b8;">Nenhum serviço registrado — não dá para saber o estado. Clique para registrar a última troca.</div>
            `;
            container.appendChild(card);
            return;
        }

        // % restante por KM (se o item tiver intervalo em KM)
        let pctKm = null;
        if (catalogo.intervaloKm) {
            const kmDesdeTroca = kmAtual - ultimoRegistro.km;
            pctKm = Math.min(100, Math.max(0, 100 - (kmDesdeTroca / catalogo.intervaloKm) * 100));
        }

        // % restante por tempo (se o item tiver intervalo em meses)
        let pctTempo = null;
        if (catalogo.intervaloMeses) {
            const dataTroca = new Date(ultimoRegistro.data);
            const mesesDesdeTroca = (hoje - dataTroca) / (1000 * 60 * 60 * 24 * 30.44);
            pctTempo = Math.min(100, Math.max(0, 100 - (mesesDesdeTroca / catalogo.intervaloMeses) * 100));
        }

        // Usa o critério mais restritivo: o que vencer primeiro (KM ou tempo)
        const candidatos = [pctKm, pctTempo].filter(p => p !== null);
        const pct = candidatos.length ? Math.min(...candidatos) : 100;

        let cor = "var(--success)";
        if (pct <= 20) cor = "var(--danger)";
        else if (pct <= 50) cor = "var(--warning)";

        const limiteKm = catalogo.intervaloKm ? (ultimoRegistro.km + catalogo.intervaloKm) : null;
        const infoDireita = limiteKm
            ? `Próxima Troca: <strong style="color:#fff;">${limiteKm.toLocaleString()} KM</strong>`
            : `Último Registro: <strong style="color:#fff;">${formatarDataBR(ultimoRegistro.data)}</strong>`;

        card.style.cursor = 'pointer';
        card.onclick = () => registrarTrocaItem(catalogo.nome, catalogo.categoria);
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <strong style="font-size:13px; color:#fff;">${escapeHtml(catalogo.nome)}</strong>
                <span style="color:${cor}; font-weight:900; font-size:12px;">${pct.toFixed(0)}%</span>
            </div>
            <div style="width:100%; background:rgba(255,255,255,0.05); height:6px; border-radius:3px; overflow:hidden;">
                <div style="width:${pct}%; background:${cor}; height:100%; transition:0.4s; box-shadow: 0 0 10px ${cor}44;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; margin-top:8px; font-size:11px; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">
                <span>${infoDireita}</span>
                <span>Criticidade: <strong style="color:#fff;">${catalogo.criticidade}</strong></span>
            </div>
        `;
        container.appendChild(card);
    });
}

// Navegação entre Telas
function nav(screenId, element) {
    const tela = document.getElementById('scr-' + screenId);
    if (!tela) return;
    if (typeof AGXLogger !== 'undefined') AGXLogger.userAction('Navegou para aba', { screen: screenId });
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.dock-item').forEach(d => { d.classList.remove('active'); d.removeAttribute('aria-current'); });
    tela.classList.add('active');
    const alvo = element || document.querySelector(`.dock-item[data-screen="${screenId}"]`);
    if (alvo) { alvo.classList.add('active'); alvo.setAttribute('aria-current', 'page'); }

    // Atualiza contagem/duração do log ao abrir o Perfil
    if (screenId === 'profile' && typeof atualizarLogCount === 'function') atualizarLogCount();

    // Gatilho inteligente para renderizar os dados ao entrar na aba Peças
    if (screenId === 'shop') {
        const btnSacola = document.getElementById('btn-sub-sacola');
        const abaAlvo = (btnSacola && btnSacola.classList.contains('active')) ? 'sacola' : 'catalogo';
        
        if (typeof alternarSubAbaPecas === 'function') {
            alternarSubAbaPecas(abaAlvo);
        } else if (abaAlvo === 'catalogo' && typeof renderizarCatalogoInteligente === 'function') {
            renderizarCatalogoInteligente();
        }
    }

    // Gatilho para o Painel de Saúde e Histórico
    if (screenId === 'maintenance') {
        renderizarSaudeVeiculo();
        renderizarHistoricoManutencao();
        const btnSaude = document.getElementById('btn-sub-saude');
        const abaAlvo = (btnSaude && btnSaude.classList.contains('active')) ? 'saude' : 'historico';
        alternarSubAbaManutencao(abaAlvo);
    }

    if (screenId === 'mapa') {
        setTimeout(() => {
            if (typeof inicializarMapa === 'function') inicializarMapa();
            if (mapa) { try { mapa.invalidateSize(); } catch(e){} }
            // Garante que o Leaflet carregou (defer pode demorar)
            if (!mapa && typeof L !== 'undefined') {
                try { inicializarMapa(); if (mapa) mapa.invalidateSize(); } catch(e){}
            }
            if (typeof carregarPostosProximos === 'function') carregarPostosProximos(false);
        }, 150);
    }
}

function alternarSubAbaManutencao(aba) {
    const btnHistorico = document.getElementById('btn-sub-historico');
    const btnSaude = document.getElementById('btn-sub-saude');
    const btnGastos = document.getElementById('btn-sub-gastos');
    const btnCombustivel = document.getElementById('btn-sub-combustivel');
    const contHistorico = document.getElementById('maint-historico');
    const contSaude = document.getElementById('maint-saude');
    const contGastos = document.getElementById('maint-gastos');
    const contCombustivel = document.getElementById('maint-combustivel');

    if (btnHistorico) btnHistorico.classList.toggle('active', aba === 'historico');
    if (btnSaude) btnSaude.classList.toggle('active', aba === 'saude');
    if (btnGastos) btnGastos.classList.toggle('active', aba === 'gastos');
    if (btnCombustivel) btnCombustivel.classList.toggle('active', aba === 'combustivel');
    if (contHistorico) contHistorico.classList.toggle('hidden', aba !== 'historico');
    if (contSaude) contSaude.classList.toggle('hidden', aba !== 'saude');
    if (contGastos) contGastos.classList.toggle('hidden', aba !== 'gastos');
    if (contCombustivel) contCombustivel.classList.toggle('hidden', aba !== 'combustivel');

    if (aba === 'saude') renderizarSaudeVeiculo();
    if (aba === 'gastos') renderizarDashboardGastos();
    if (aba === 'combustivel') renderizarAbastecimentos();
}

function renderizarDashboardGastos() {
    const container = document.getElementById('maint-gastos');
    if (!container) return;

    const totalGasto = registrosManutencao.reduce((sum, r) => sum + (r.custoPeca || 0) + (r.custoMao || 0), 0);
    const totalRegistros = registrosManutencao.length;
    const mediaGasto = totalRegistros > 0 ? totalGasto / totalRegistros : 0;

    // Gastos por sistema
    const gastosPorSistema = {};
    registrosManutencao.forEach(r => {
        const sistema = r.sistema || 'Sem categoria';
        if (!gastosPorSistema[sistema]) gastosPorSistema[sistema] = 0;
        gastosPorSistema[sistema] += (r.custoPeca || 0) + (r.custoMao || 0);
    });

    // Gastos por mês (últimos 6 meses)
    const gastosPorMes = {};
    const hoje = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        gastosPorMes[chave] = 0;
    }
    registrosManutencao.forEach(r => {
        if (r.data) {
            const chave = r.data.substring(0, 7);
            if (chave in gastosPorMes) gastosPorMes[chave] += (r.custoPeca || 0) + (r.custoMao || 0);
        }
    });

    const maxGastoMes = Math.max(...Object.values(gastosPorMes), 1);

    let html = `
        <div style="font-size:10px; color:var(--accent); text-transform:uppercase; margin-bottom:10px; font-weight:800; letter-spacing:1px;">Dashboard de Gastos</div>

        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:15px;">
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--success);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total Gasto</span>
                <div style="font-size:1rem; font-weight:800; color:var(--success);">R$ ${totalGasto.toFixed(2)}</div>
            </div>
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--accent);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Média/Registro</span>
                <div style="font-size:1rem; font-weight:800; color:var(--accent);">R$ ${mediaGasto.toFixed(2)}</div>
            </div>
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--warning);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Registros</span>
                <div style="font-size:1rem; font-weight:800; color:var(--warning);">${totalRegistros}</div>
            </div>
        </div>
    `;

    // Gastos por mês (gráfico de barras)
    html += `<div class="glass-card" style="padding:15px;">
        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; margin-bottom:10px; font-weight:700;">Gastos por Mês (últimos 6 meses)</div>`;
    
    Object.entries(gastosPorMes).forEach(([mes, valor]) => {
        const [ano, numMes] = mes.split('-');
        const nomesMes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const nomeMes = nomesMes[parseInt(numMes) - 1];
        const pct = (valor / maxGastoMes) * 100;
        html += `
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                <span style="font-size:11px; color:#94a3b8; width:30px;">${nomeMes}</span>
                <div style="flex:1; background:rgba(255,255,255,0.05); height:12px; border-radius:6px; overflow:hidden;">
                    <div style="width:${pct}%; background:var(--accent); height:100%; transition:0.5s;"></div>
                </div>
                <span style="font-size:11px; color:var(--accent); width:60px; text-align:right;">R$ ${valor.toFixed(2)}</span>
            </div>
        `;
    });
    html += `</div>`;

    // Gastos por sistema
    const sistemas = Object.entries(gastosPorSistema).sort((a, b) => b[1] - a[1]);
    if (sistemas.length > 0 && sistemas[0][1] > 0) {
        html += `<div class="glass-card" style="padding:15px;">
            <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; margin-bottom:10px; font-weight:700;">Gastos por Sistema</div>`;
        sistemas.forEach(([sistema, valor]) => {
            const pct = (valor / totalGasto) * 100;
            html += `
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                    <span style="font-size:11px; color:#94a3b8; width:120px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(sistema)}</span>
                    <div style="flex:1; background:rgba(255,255,255,0.05); height:12px; border-radius:6px; overflow:hidden;">
                        <div style="width:${pct}%; background:var(--warning); height:100%; transition:0.5s;"></div>
                    </div>
                    <span style="font-size:11px; color:var(--warning); width:60px; text-align:right;">R$ ${valor.toFixed(2)}</span>
                </div>
            `;
        });
        html += `</div>`;
    }

    container.innerHTML = html;
}

function renderizarAbastecimentos() {
    const container = document.getElementById('maint-combustivel');
    if (!container) return;

    const tanqueCap = getTanqueCapacidade();
    const kmAtual = getKmAtual();
    const nivelAtual = (typeof getSensorValue === 'function' && !modoSimulacao) ? getSensorValue('nivelCombustivel') : null;
    const litrosRestante = nivelAtual === null ? '--' : ((nivelAtual / 100) * tanqueCap).toFixed(1);
    const totalGasto = abastecimentos.reduce((sum, a) => sum + (a.custoTotal || 0), 0);
    const kmLitro = calcularKmPorLitro();
    const perfil = calcularPerfilPostos();
    const ordenado = [...abastecimentos].sort((a, b) => new Date(b.data) - new Date(a.data));

    let html = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
            <div style="font-size:10px; color:var(--accent); text-transform:uppercase; font-weight:800; letter-spacing:1px;">Monitor de Combustível</div>
            <button class="btn-main" style="font-size:10px; padding:6px 12px;" onclick="registrarAbastecimentoManual()"><i class="fas fa-plus"></i> Registrar Abastecimento</button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:8px; margin-bottom:15px;">
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--warning);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">No Tanque</span>
                <div style="font-size:1.1rem; font-weight:800; color:var(--warning);">${litrosRestante === '--' ? '--' : litrosRestante + 'L'}</div>
                <div style="font-size:10px; color:#94a3b8;">${tanqueCap}L total</div>
            </div>
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--success);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Nível</span>
                <div style="font-size:1.1rem; font-weight:800; color:var(--success);">${nivelAtual === null ? '--' : nivelAtual.toFixed(0) + '%'}</div>
                <div style="width:100%; background:rgba(255,255,255,0.05); height:6px; border-radius:3px; margin-top:4px;">
                    <div style="width:${nivelAtual === null ? 0 : nivelAtual}%; background:${nivelAtual !== null && nivelAtual < 20 ? 'var(--danger)' : nivelAtual !== null && nivelAtual < 40 ? 'var(--warning)' : 'var(--success)'}; height:100%; border-radius:3px;"></div>
                </div>
                ${nivelAtual === null ? '<div style="font-size:10px; color:#94a3b8;">sem leitura do sensor</div>' : ''}
            </div>
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid var(--accent);">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Média Geral</span>
                <div style="font-size:1.1rem; font-weight:800; color:var(--accent);">${kmLitro || '--'} km/L</div>
                <div style="font-size:10px; color:#94a3b8;">${abastecimentos.length} abast.</div>
            </div>
            <div class="glass-card" style="padding:12px; text-align:center; border-bottom:3px solid #f472b6;">
                <span style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total Gasto</span>
                <div style="font-size:1.1rem; font-weight:800; color:#f472b6;">${totalGasto > 0 ? 'R$ ' + totalGasto.toFixed(0) : '--'}</div>
                <div style="font-size:10px; color:#94a3b8;">combustível</div>
            </div>
        </div>
    `;

    if (ordenado.length > 0) {
        html += `<div class="glass-card" style="padding:15px; margin-bottom:12px;">
            <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; margin-bottom:10px; font-weight:700;">Histórico de Abastecimentos</div>
            <div style="max-height:250px; overflow-y:auto;">
                ${ordenado.map((a, i) => {
                    const idx = abastecimentos.indexOf(a);
                    const data = new Date(a.data);
                    const dataFmt = data.toLocaleDateString('pt-BR');
                    const anterior = ordenado[i + 1];
                    const distAbast = (anterior && Number.isFinite(Number(a.km)) && Number.isFinite(Number(anterior.km))) ? Number(a.km) - Number(anterior.km) : null;
                    const kmLitroAbast = (Number(a.litros) > 0 && distAbast !== null && distAbast > 0) ? (distAbast / Number(a.litros)).toFixed(1) : null;
                    return `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; margin-bottom:6px; background:rgba(255,255,255,0.03); border-radius:8px; border-left:3px solid var(--accent);">
                            <div>
                                <div style="font-size:11px; font-weight:700; color:#fff;">${dataFmt} — ${Number.isFinite(Number(a.litros)) ? Number(a.litros) : '?'}L${Number(a.precoLitro) > 0 ? ' — R$ ' + Number(a.precoLitro).toFixed(2).replace('.', ',') + '/L' : ''}${Number(a.custoTotal) > 0 ? ' (R$ ' + Number(a.custoTotal).toFixed(2).replace('.', ',') + ')' : ''}</div>
                                <div style="font-size:11px; color:#94a3b8;">${Number.isFinite(Number(a.km)) ? Number(a.km).toLocaleString('pt-BR') : '--'} KM${a.posto ? ' — ' + escapeHtml(a.posto) : ''}</div>
                                ${kmLitroAbast ? `<div style="font-size:11px; color:var(--success);">${kmLitroAbast} km/L</div>` : ''}
                                ${typeof abastecimentoPrecisaConfirmarPosto === 'function' && abastecimentoPrecisaConfirmarPosto(a) ? `
                                <div style="font-size:11px; color:#fbbf24; margin-top:4px;">
                                    <i class="fas fa-triangle-exclamation"></i> ${a.posto ? 'Localização longe de posto confirmado' : 'Posto não informado neste registro'}
                                    <button onclick="promptEditarAbastecimento(${idx})" style="background:rgba(251,191,36,0.12); border:1px solid rgba(251,191,36,0.45); color:#fbbf24; border-radius:999px; padding:2px 10px; font-size:11px; font-weight:700; cursor:pointer; margin-left:6px;">Confirmar posto</button>
                                    <a href="#" onclick="event.preventDefault(); ignorarConfirmacaoPosto(${idx})" style="color:#94a3b8; font-size:11px; margin-left:6px;">ignorar</a>
                                </div>` : ''}
                            </div>
                            <div style="display:flex; gap:6px;">
                                <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer;" onclick="promptEditarAbastecimento(${idx})" aria-label="Editar abastecimento"><i class="fas fa-pen"></i></button>
                                <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer;" onclick="removerAbastecimento(${idx})" aria-label="Remover abastecimento"><i class="fas fa-trash-alt"></i></button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>`;
    }

    const postos = Object.values(perfil).sort((a, b) => b.qualidade - a.qualidade);
    if (postos.length > 0) {
        html += `<div class="glass-card" style="padding:15px;">
            <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; margin-bottom:10px; font-weight:700;">Qualidade por Posto</div>
            ${postos.map(p => {
                const cor = p.qualidade >= 80 ? 'var(--success)' : p.qualidade >= 60 ? 'var(--warning)' : 'var(--danger)';
                const badge = p.melhorPosto ? '<span style="background:var(--success); color:#000; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:800; margin-left:6px;">MELHOR</span>' : '';
                return `
                    <div style="padding:12px; margin-bottom:8px; background:rgba(255,255,255,0.03); border-radius:8px; border-left:4px solid ${cor};">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-size:12px; font-weight:700; color:#fff;">${escapeHtml(p.nome)}${badge}</div>
                                <div style="font-size:11px; color:#94a3b8;">${p.abastecimentos} abast. — LTFT: ±${p.mediaFuelTrim}% — O₂ osc: ${p.mediaOscilacaoO2 || 0} — MAP: ${p.mediaMAP || 0} kPa</div>
                            </div>
                            <div style="text-align:center;">
                                <div style="font-size:1.2rem; font-weight:900; color:${cor};">${p.qualidade}</div>
                                <div style="font-size:10px; color:#94a3b8;">QUALIDADE</div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>`;
    } else if (abastecimentos.length === 0) {
        html += `<div class="glass-card" style="padding:30px; text-align:center;">
            <i class="fas fa-gas-pump" style="font-size:2rem; color:var(--accent); opacity:0.3; margin-bottom:10px;"></i>
            <p style="color:#94a3b8; font-size:12px;">Nenhum abastecimento registrado ainda.</p>
            <p style="color:#94a3b8; font-size:10px;">Registre um abastecimento ou aguarde a detecção automática.</p>
        </div>`;
    }

    container.innerHTML = html;
}

// Edição do abastecimento com confirmação de posto/localização: nome com
// sugestões (postos ANP/OSM confirmados perto do ponto registrado +
// histórico) e escolha explícita da localização — coordenadas do posto
// escolhido, manter a atual ou remover. Nada muda sem o toque dele.
let _edicaoAbastSugestoes = [];
let _edicaoAbastEscolhido = null;

async function _sugestoesPostoEdicao(a) {
    let base = Array.isArray(postosProximos) ? postosProximos : [];
    const temGeo = a && a.geo && _coordValida(a.geo.lat);
    // Postos carregados são de outra área (ou nenhum carregado): busca
    // OSM + ANP em volta do ponto registrado para sugerir os de lá.
    if (temGeo) {
        const menor = distanciaPostoConfirmadoMaisPerto(a.geo.lat, a.geo.lng, base);
        if (menor === null || menor > ABAST_CONFIRMAR_AREA_M) {
            try {
                const [osm, anp] = await Promise.all([
                    buscarPostosOverpass(Number(a.geo.lat), Number(a.geo.lng), 5000).catch(() => null),
                    obterPostosANPArea(Number(a.geo.lat), Number(a.geo.lng))
                ]);
                if (Array.isArray(osm)) {
                    base = cruzarPostosANP(osm, anp, Number(a.geo.lat), Number(a.geo.lng), 5000);
                }
            } catch (e) { /* sem rede: ficam as sugestões já carregadas */ }
        }
        return postosPertoDoPonto(a.geo.lat, a.geo.lng, base).slice(0, 8);
    }
    return [...base]
        .filter(p => p && p.nome)
        .sort((x, y) => ((y.anpConfirmado === true) - (x.anpConfirmado === true)) || ((x.dist || 0) - (y.dist || 0)))
        .slice(0, 8);
}

function promptEditarAbastecimento(index) {
    const a = abastecimentos[index];
    if (!a) return;
    document.getElementById('modal-editar-abast')?.remove();
    _edicaoAbastSugestoes = [];
    _edicaoAbastEscolhido = null;
    const temGeo = !!(a.geo && _coordValida(a.geo.lat));
    const historico = [...new Set(abastecimentos.filter(x => x.posto).map(x => x.posto))].sort();
    const dataFmt = a.data ? new Date(a.data).toLocaleDateString('pt-BR') : '';

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'modal-editar-abast';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Editar abastecimento');
    modal.innerHTML = `
        <div class="modal-content glass-card" style="max-width:440px; max-height:88vh; overflow-y:auto; padding:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <h4 style="margin:0; color:var(--accent);">Editar abastecimento</h4>
                <button class="icon-btn" onclick="document.getElementById('modal-editar-abast').remove()" style="background:none; border:none; color:#94a3b8; font-size:1.2rem; cursor:pointer;" aria-label="Fechar edição">✕</button>
            </div>
            <div style="font-size:11px; color:#94a3b8; margin-bottom:14px;">${dataFmt}${Number.isFinite(Number(a.km)) ? ' — ' + Number(a.km).toLocaleString('pt-BR') + ' km' : ''}${temGeo && !a.posto ? ' — registrado sem nome de posto' : ''}</div>

            <div style="margin-bottom:12px;">
                <label for="edicao-abast-posto" style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Posto</label>
                <input type="text" id="edicao-abast-posto" placeholder="Nome do posto" value="${escapeHtml(a.posto || '')}"
                    list="edicao-abast-postos-list" autocomplete="off"
                    style="width:100%; padding:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-size:12px; margin-top:4px; box-sizing:border-box;">
                <datalist id="edicao-abast-postos-list">
                    ${historico.map(n => `<option value="${escapeHtml(n)}">`).join('')}
                </datalist>
            </div>

            <div style="margin-bottom:12px;">
                <label style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Postos confirmados ${temGeo ? 'perto do ponto registrado' : 'por perto'}</label>
                <div id="edicao-abast-sugestoes" style="max-height:180px; overflow-y:auto; margin-top:4px;">
                    <div style="font-size:11px; color:#94a3b8; padding:8px;"><i class="fas fa-spinner fa-spin"></i> Buscando postos...</div>
                </div>
            </div>

            <div style="margin-bottom:12px;">
                <label style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Localização deste registro</label>
                <label style="display:flex; gap:8px; align-items:flex-start; font-size:12px; color:#e2e8f0; margin-top:8px; cursor:pointer;">
                    <input type="radio" name="edicao-abast-geo" value="posto" id="edicao-abast-geo-posto" disabled style="margin-top:2px;">
                    <span>Usar a localização do posto escolhido<span id="edicao-abast-geo-posto-nome" style="color:#94a3b8;"> (escolha um posto da lista acima)</span></span>
                </label>
                <label style="display:flex; gap:8px; align-items:flex-start; font-size:12px; color:#e2e8f0; margin-top:8px; cursor:pointer;">
                    <input type="radio" name="edicao-abast-geo" value="manter" checked style="margin-top:2px;">
                    <span>${temGeo ? `Manter a localização atual (${Number(a.geo.lat).toFixed(5)}, ${Number(a.geo.lng).toFixed(5)})` : 'Manter sem localização'}</span>
                </label>
                ${temGeo ? `<label style="display:flex; gap:8px; align-items:flex-start; font-size:12px; color:#e2e8f0; margin-top:8px; cursor:pointer;">
                    <input type="radio" name="edicao-abast-geo" value="remover" style="margin-top:2px;">
                    <span>Remover a localização</span>
                </label>` : ''}
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">
                <div>
                    <label for="edicao-abast-litros" style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Litros</label>
                    <input type="text" inputmode="decimal" id="edicao-abast-litros" value="${escapeHtml(a.litros ?? '')}"
                        style="width:100%; padding:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-size:12px; margin-top:4px; box-sizing:border-box;">
                </div>
                <div>
                    <label for="edicao-abast-preco" style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Preço/L (R$)</label>
                    <input type="text" inputmode="decimal" id="edicao-abast-preco" value="${escapeHtml(a.precoLitro ?? '')}"
                        style="width:100%; padding:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-size:12px; margin-top:4px; box-sizing:border-box;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                <button class="btn-main" onclick="document.getElementById('modal-editar-abast').remove()" style="background:rgba(255,255,255,0.05); color:#94a3b8; border:1px solid rgba(255,255,255,0.1); padding:10px;">Cancelar</button>
                <button class="btn-main" onclick="_salvarEdicaoAbastecimento(${index})" style="padding:10px;">Salvar</button>
            </div>
        </div>`;
    document.body.appendChild(modal);

    const inputPosto = document.getElementById('edicao-abast-posto');
    inputPosto.addEventListener('input', () => {
        // Digitou outro nome: a escolha da lista deixa de valer.
        if (_edicaoAbastEscolhido && inputPosto.value.trim() !== _edicaoAbastEscolhido.nome) {
            _edicaoAbastEscolhido = null;
            const radioPosto = document.getElementById('edicao-abast-geo-posto');
            if (radioPosto) {
                radioPosto.disabled = true;
                if (radioPosto.checked) {
                    const manter = modal.querySelector('input[name="edicao-abast-geo"][value="manter"]');
                    if (manter) manter.checked = true;
                }
            }
            const rotulo = document.getElementById('edicao-abast-geo-posto-nome');
            if (rotulo) rotulo.textContent = ' (escolha um posto da lista acima)';
        }
    });

    _sugestoesPostoEdicao(a).then(sugestoes => {
        _edicaoAbastSugestoes = sugestoes;
        const caixa = document.getElementById('edicao-abast-sugestoes');
        if (!caixa) return; // modal já fechado
        const datalist = document.getElementById('edicao-abast-postos-list');
        if (datalist) {
            const nomes = [...new Set([...historico, ...sugestoes.map(s => s.nome)])];
            datalist.innerHTML = nomes.map(n => `<option value="${escapeHtml(n)}">`).join('');
        }
        if (!sugestoes.length) {
            caixa.innerHTML = '<div style="font-size:11px; color:#94a3b8; padding:8px;">Nenhum posto confirmado encontrado por perto. Você pode digitar o nome acima.</div>';
            return;
        }
        caixa.innerHTML = sugestoes.map((s, i) => `
            <div onclick="_selecionarSugestaoEdicao(${i})" data-sugestao="${i}"
                style="padding:8px; margin-bottom:4px; background:rgba(255,255,255,0.03); border-radius:6px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:8px; border:1px solid rgba(255,255,255,0.05);">
                <div style="min-width:0;">
                    <div style="font-size:11px; font-weight:600; color:#fff;">${escapeHtml(s.nome)}${seloANPHtml(s, false)}</div>
                    ${badgeBandeiraHtml(s, true)}
                    ${s.endereco ? `<div style="font-size:10px; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(s.endereco)}</div>` : ''}
                </div>
                ${Number.isFinite(s.distPonto) ? `<div style="font-size:11px; color:var(--accent); white-space:nowrap;">${formatarDistancia(s.distPonto)}</div>` : ''}
            </div>`).join('');
    }).catch(() => {
        const caixa = document.getElementById('edicao-abast-sugestoes');
        if (caixa) caixa.innerHTML = '<div style="font-size:11px; color:#94a3b8; padding:8px;">Não consegui buscar postos agora. Você pode digitar o nome acima.</div>';
    });
}

function _selecionarSugestaoEdicao(i) {
    const s = _edicaoAbastSugestoes[i];
    if (!s) return;
    _edicaoAbastEscolhido = s;
    const inputPosto = document.getElementById('edicao-abast-posto');
    if (inputPosto) inputPosto.value = s.nome;
    document.querySelectorAll('#edicao-abast-sugestoes [data-sugestao]').forEach(el => {
        el.style.borderColor = Number(el.getAttribute('data-sugestao')) === i
            ? 'rgba(0,242,255,0.6)' : 'rgba(255,255,255,0.05)';
    });
    const radioPosto = document.getElementById('edicao-abast-geo-posto');
    if (radioPosto && _coordValida(s.lat) && _coordValida(s.lng)) {
        radioPosto.disabled = false;
        radioPosto.checked = true;
        const rotulo = document.getElementById('edicao-abast-geo-posto-nome');
        if (rotulo) rotulo.textContent = ` (${s.nome})`;
    }
}

function _salvarEdicaoAbastecimento(index) {
    const a = abastecimentos[index];
    if (!a) return;
    const posto = (document.getElementById('edicao-abast-posto')?.value || '').trim();
    const geoOpcao = document.querySelector('input[name="edicao-abast-geo"]:checked')?.value || 'manter';
    // Escolhido na lista, ou nome digitado que bate com uma sugestão.
    const escolhido = (_edicaoAbastEscolhido && _edicaoAbastEscolhido.nome === posto)
        ? _edicaoAbastEscolhido
        : _edicaoAbastSugestoes.find(s => s.nome === posto) || null;
    const novo = montarEdicaoAbastecimento(a, { posto, geoOpcao, postoEscolhido: escolhido });
    const litros = parseFloat(String(document.getElementById('edicao-abast-litros')?.value || '').replace(',', '.'));
    if (Number.isFinite(litros) && litros > 0) novo.litros = litros;
    const preco = parseMoedaBR(document.getElementById('edicao-abast-preco')?.value);
    if (preco > 0) {
        novo.precoLitro = preco;
        novo.custoTotal = parseFloat((Number(novo.litros || 0) * preco).toFixed(2));
    }
    abastecimentos[index] = novo;
    salvarAbastecimentos();
    document.getElementById('modal-editar-abast')?.remove();
    renderizarAbastecimentos();
    if (typeof mapa !== 'undefined' && mapa) renderizarMapaAbastecimentos(true);
    showToast('Abastecimento atualizado.', 'success');
}

// "Ignorar" do aviso: ele viu e decidiu deixar como está.
function ignorarConfirmacaoPosto(index) {
    const a = abastecimentos[index];
    if (!a) return;
    a.postoConfirmadoIgnorado = true;
    salvarAbastecimentos();
    renderizarAbastecimentos();
    if (typeof mapa !== 'undefined' && mapa) renderizarMapaAbastecimentos(true);
}

function renderizarAlertasManutencao() {
    const container = document.getElementById('dash-alertas');
    if (!container) return;

    const kmAtual = getKmAtual();
    const hoje = new Date();
    const alertas = [];

    CATALOGO_MANUTENCAO.forEach(catalogo => {
        const registrosDoItem = registrosManutencao.filter(r => registroDoCatalogo(r, catalogo));
        const ultimoRegistro = ultimoRegistroDoItem(registrosDoItem);

        if (!ultimoRegistro) return;

        let pct = 100;
        if (catalogo.intervaloKm) {
            const kmDesdeTroca = kmAtual - ultimoRegistro.km;
            const pctKm = 100 - (kmDesdeTroca / catalogo.intervaloKm) * 100;
            pct = Math.min(pct, pctKm);
        }
        if (catalogo.intervaloMeses) {
            const dataTroca = new Date(ultimoRegistro.data);
            const mesesDesdeTroca = (hoje - dataTroca) / (1000 * 60 * 60 * 24 * 30.44);
            const pctTempo = 100 - (mesesDesdeTroca / catalogo.intervaloMeses) * 100;
            pct = Math.min(pct, pctTempo);
        }

        if (pct <= 20) {
            // Abaixo de 20% (ou vencido): entra sozinho no Checklist de Pecas.
            if (!listaNecessidades.some(item => item.nome === catalogo.nome)) {
                listaNecessidades.push({
                    nome: catalogo.nome,
                    motivo: (pct <= 0 ? 'Troca vencida' : `Vida útil em ${pct.toFixed(0)}%`) + ` · última troca aos ${(ultimoRegistro.km || 0).toLocaleString('pt-BR')} km, rodou ${(kmAtual - (ultimoRegistro.km || 0)).toLocaleString('pt-BR')} km`,
                    preco: 0,
                    prioridade: pct <= 0 ? 'Crítica' : 'Alta',
                    vidaUtilPct: Math.max(0, Math.round(pct))
                });
                localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
            }
        }
        if (pct <= 0) {
            alertas.push({ nome: catalogo.nome, tipo: 'critico', msg: 'VENCIDO', cor: 'var(--danger)' });
        } else if (pct <= 20) {
            alertas.push({ nome: catalogo.nome, tipo: 'urgente', msg: `${pct.toFixed(0)}% restante`, cor: 'var(--danger)' });
        } else if (pct <= 30) {
            alertas.push({ nome: catalogo.nome, tipo: 'atencao', msg: `${pct.toFixed(0)}% restante`, cor: 'var(--warning)' });
        }
    });

    if (alertas.length === 0) {
        container.innerHTML = '';
        return;
    }

    let html = '<div style="font-size:10px; color:var(--danger); text-transform:uppercase; margin-bottom:8px; font-weight:800; letter-spacing:1px;"><i class="fas fa-exclamation-triangle"></i> Alertas de Manutenção</div>';
    alertas.forEach(a => {
        html += `
            <div class="glass-card" style="padding:10px 14px; margin-bottom:8px; border-left:4px solid ${a.cor};">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:12px; font-weight:700; color:#fff;">${escapeHtml(a.nome)}</span>
                    <span style="font-size:10px; font-weight:800; color:${a.cor};">${escapeHtml(a.msg)}</span>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Funções do Modal de Manutenção
function openMaintModal() { document.getElementById('modal-maint-wrapper').classList.remove('hidden'); }
function closeMaintModal() {
    document.getElementById('modal-maint-wrapper').classList.add('hidden');
    if (typeof resetarFotoNotaModal === 'function') resetarFotoNotaModal();
    editandoManutencaoIndex = null;
    const btn = document.getElementById('maint-save-btn');
    if (btn) btn.textContent = 'Registrar';
    const ttl = document.getElementById('maint-modal-titulo');
    if (ttl) ttl.textContent = 'NOVO REGISTRO';
}

function saveMaintRecord() {
    const sistema = document.getElementById('maint-sistema').value;
    const item = document.getElementById('maint-item').value.trim();
    const marca = document.getElementById('maint-marca').value.trim();
    const oficina = document.getElementById('maint-oficina').value.trim();
    const data = document.getElementById('maint-data').value;
    const km = parseInt(document.getElementById('maint-km').value);
    const custoPeca = parseMoedaBR(document.getElementById('maint-custo-peca').value) || 0;
    const custoMao = parseMoedaBR(document.getElementById('maint-custo-mao').value) || 0;
    const notas = document.getElementById('maint-notas').value.trim();

    if (!item || !data || !km || km <= 0) {
        showToast("Preencha ao menos Item, Data e KM Atual para salvar o registro.", "warning");
        return;
    }
    if (custoPeca < 0 || custoMao < 0) { showToast("Custos não podem ser negativos.", "warning"); return; }
    if (new Date(data + 'T12:00:00') > new Date(Date.now() + 86400000)) {
        if (!confirm("A data está no futuro. Salvar mesmo assim?")) return;
    }
    const kmVeiculo = (typeof getKmAtual === 'function') ? getKmAtual() : 0;
    if (kmVeiculo > 0 && km > kmVeiculo + 50000 &&
        !confirm(`KM do registro (${km.toLocaleString('pt-BR')}) muito acima do KM atual (${kmVeiculo.toLocaleString('pt-BR')}). Conferiu o odômetro? Salvar mesmo assim?`)) return;

    const catalogoMatch = CATALOGO_MANUTENCAO.find(c => registroDoCatalogo({ item }, c));
    const registro = { sistema, item, catalogoId: catalogoMatch ? catalogoMatch.id : null, marca, oficina, data, km, custoPeca, custoMao, notas, criadoEm: new Date().toISOString() };
    // Foto da nota (nota-foto.js): define fotoNotaId agora e devolve a
    // gravação no IndexedDB para depois do registro salvo.
    const registroAnteriorFoto = editandoManutencaoIndex !== null ? registrosManutencao[editandoManutencaoIndex] : null;
    const persistirFotoNota = (typeof aplicarFotoNotaAoRegistro === 'function')
        ? aplicarFotoNotaAoRegistro(registro, registroAnteriorFoto)
        : (() => Promise.resolve());

    if (editandoManutencaoIndex !== null) {
        registro.criadoEm = registrosManutencao[editandoManutencaoIndex].criadoEm || registro.criadoEm;
        registrosManutencao[editandoManutencaoIndex] = registro;
        showToast("Registro atualizado com sucesso!", "success");
    } else {
        registrosManutencao.push(registro);
        showToast("Manutenção registrada com sucesso!", "success");
    }
    salvarRegistrosManutencao();
    persistirFotoNota();
    if (atualizarKmVeiculo(km, 'manutencao')) {
        showToast(`Odômetro atualizado para ${km.toLocaleString('pt-BR')} km — prazos das outras manutenções recalculados.`, "info", 6000);
    }

    const nomeLower = item.toLowerCase();
    const removidos = [];
    listaNecessidades = listaNecessidades.filter(n => {
        const match = n.nome.toLowerCase().includes(nomeLower) || nomeLower.includes(n.nome.toLowerCase().split(' ')[0]);
        if (match) removidos.push(n.nome);
        return !match;
    });
    if (removidos.length > 0) {
        localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
        showToast(`${removidos.join(', ')} removido(s) da Sacola (já registrado na manutenção).`, "info");
    }

    ['maint-sistema', 'maint-item', 'maint-marca', 'maint-oficina', 'maint-data', 'maint-km', 'maint-custo-peca', 'maint-custo-mao', 'maint-notas'].forEach(id => {
        document.getElementById(id).value = '';
    });

    closeMaintModal();
    renderizarHistoricoManutencao();
    renderizarSaudeVeiculo();
}

function renderizarHistoricoManutencao() {
    const tbody = document.getElementById('maint-tbody');
    if (!tbody) return;

    const filterSelect = document.getElementById('filter-maint');
    if (filterSelect && !filterSelect.dataset.listenerAdded) {
        filterSelect.addEventListener('change', () => renderizarHistoricoManutencao());
        filterSelect.dataset.listenerAdded = 'true';
    }

    if (registrosManutencao.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#94a3b8; padding:20px;">Nenhum registro ainda. Adicione sua primeira manutenção.</td></tr>';
        return;
    }

    const filtro = document.getElementById('filter-maint')?.value || 'todos';
    let lista = registrosManutencao.map((r, indexOriginal) => ({ ...r, indexOriginal }));

    if (filtro === 'categoria') {
        lista.sort((a, b) => (a.sistema || '').localeCompare(b.sistema || ''));
    } else if (filtro === 'vencimento') {
        const kmAtual = parseInt(localStorage.getItem("car_km")) || 0;
        const hoje = new Date();
        lista.sort((a, b) => {
            const catA = CATALOGO_MANUTENCAO.find(c => registroDoCatalogo(a, c));
            const catB = CATALOGO_MANUTENCAO.find(c => registroDoCatalogo(b, c));
            const prioA = catA ? Math.min(
                catA.intervaloKm ? (1 - (kmAtual - a.km) / catA.intervaloKm) : 1,
                catA.intervaloMeses ? (1 - ((hoje - new Date(a.data)) / (1000*60*60*24*30.44)) / catA.intervaloMeses) : 1
            ) : 0.5;
            const prioB = catB ? Math.min(
                catB.intervaloKm ? (1 - (kmAtual - b.km) / catB.intervaloKm) : 1,
                catB.intervaloMeses ? (1 - ((hoje - new Date(b.data)) / (1000*60*60*24*30.44)) / catB.intervaloMeses) : 1
            ) : 0.5;
            return prioA - prioB;
        });
    } else {
        lista.sort((a, b) => new Date(b.data) - new Date(a.data));
    }

    tbody.innerHTML = lista.map(r => {
        const custoPeca = r.custoPeca || 0;
        const custoMao = r.custoMao || 0;
        const total = custoPeca + custoMao;
        return `
        <tr>
            <td>${escapeHtml(r.item) || '--'}</td>
            <td>${Number.isFinite(Number(r.km)) ? Number(r.km).toLocaleString('pt-BR') : '--'} KM</td>
            <td>${formatarDataBR(r.data)}</td>
            <td>${custoPeca > 0 ? 'R$ ' + custoPeca.toFixed(2) : '--'}</td>
            <td>${custoMao > 0 ? 'R$ ' + custoMao.toFixed(2) : '--'}</td>
            <td>${total > 0 ? 'R$ ' + total.toFixed(2) : '--'}</td>
            <td>
                ${r.fotoNotaId ? `<button class="icon-btn" style="background:none; border:none; color:var(--accent); cursor:pointer;" onclick="verFotoNotaRegistro(${r.indexOriginal})" aria-label="Ver foto da nota"><i class="fas fa-camera"></i></button>` : ''}
                <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer;" onclick="editarRegistroManutencao(${r.indexOriginal})" aria-label="Editar registro de manutenção"><i class="fas fa-pen"></i></button>
                <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer;" onclick="removerRegistroManutencao(${r.indexOriginal})" aria-label="Remover registro de manutenção"><i class="fas fa-trash-alt"></i></button>
            </td>
        </tr>
    `}).join('');
}

function removerRegistroManutencao(index) {
    if (!registrosManutencao[index]) return;
    const fotoIdRemover = registrosManutencao[index].fotoNotaId;
    if (!confirm(`Remover o registro "${registrosManutencao[index].item}"${fotoIdRemover ? ' e a foto da nota' : ''}?`)) return;
    registrosManutencao.splice(index, 1);
    if (fotoIdRemover && typeof excluirFotoNota === 'function') excluirFotoNota(fotoIdRemover).catch(() => null);
    salvarRegistrosManutencao();
    renderizarHistoricoManutencao();
    renderizarSaudeVeiculo();
}

function editarRegistroManutencao(index) {
    const r = registrosManutencao[index];
    if (!r) return;

    editandoManutencaoIndex = index;

    document.getElementById('maint-sistema').value = r.sistema || '';
    document.getElementById('maint-item').value = r.item || '';
    document.getElementById('maint-marca').value = r.marca || '';
    document.getElementById('maint-oficina').value = r.oficina || '';
    document.getElementById('maint-data').value = r.data || '';
    document.getElementById('maint-km').value = r.km || '';
    document.getElementById('maint-custo-peca').value = r.custoPeca || '';
    document.getElementById('maint-custo-mao').value = r.custoMao || '';
    document.getElementById('maint-notas').value = r.notas || '';

    if (typeof prepararFotoNotaEdicao === 'function') prepararFotoNotaEdicao(r);
    const btn = document.getElementById('maint-save-btn');
    if (btn) btn.textContent = 'Salvar Alterações';
    const ttl = document.getElementById('maint-modal-titulo');
    if (ttl) ttl.textContent = 'Editar Manutenção';

    openMaintModal();
}

function renderizarFipePerfil() {
    const el = document.getElementById('fipe-perfil-card');
    if (!el) return;
    const v = getVeiculoAtivo();
    if (!v) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const f = v.fipe;
    if (!f || !f.valor) {
        el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div><div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;">Valor FIPE</div>
            <div style="font-size:12px;color:#cbd5e1;">Ainda não consultado para este veículo.</div></div>
            <button onclick="consultarFipeDireto()" style="background:rgba(0,242,255,0.1);border:1px solid var(--accent);color:var(--accent);border-radius:8px;padding:8px 12px;font-size:11px;font-weight:700;cursor:pointer;">Consultar</button></div>`;
        return;
    }
    const quando = f.consultadoEm ? new Date(f.consultadoEm).toLocaleDateString('pt-BR') : '';
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;"><i class="fas fa-tag"></i> Valor FIPE ${f.mesReferencia ? '· ' + escapeHtml(f.mesReferencia) : ''}</div>
            <div style="font-size:1.35rem;font-weight:800;color:var(--success);">${escapeHtml(f.valor)}</div>
            <div style="font-size:11px;color:#94a3b8;">${f.codigo ? 'Código FIPE ' + escapeHtml(f.codigo) + ' · ' : ''}consultado em ${quando}. Valor de referência nacional, não é preço de venda.</div>
        </div>
        <button onclick="atualizarFipePerfil()" style="background:rgba(0,242,255,0.1);border:1px solid var(--accent);color:var(--accent);border-radius:8px;padding:8px 12px;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;"><i class="fas fa-sync-alt"></i> Atualizar</button>
    </div>`;
}
async function consultarFipeDireto() {
    const v = getVeiculoAtivo();
    if (!v) return;
    if (v.fipe && v.fipe.marcaCodigo) { atualizarFipePerfil(); return; }
    const brand = resolverMarca(v.marca || '');
    if (!brand || !v.ano || !v.modelo) { editarVeiculoAtivo(); showToast('Confira marca, ano e modelo para consultar a FIPE.', 'warning'); return; }
    showToast('Consultando FIPE...', 'info');
    try {
        const respAnos = await fetchComTimeout(`${API_FIPE_V2}/${brand.codigo}/years`);
        const anos = await respAnos.json();
        const codigosAno = anos.filter(a => String(a.code).startsWith(String(v.ano) + '-')).map(a => a.code);
        const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const tokens = norm(v.modelo).split(/[^a-z0-9.]+/).filter(x => x.length > 1);
        let melhor = null;
        for (const anoCode of codigosAno) {
            const respMod = await fetchComTimeout(`${API_FIPE_V2}/${brand.codigo}/years/${anoCode}/models`);
            if (!respMod.ok) continue;
            const modelos = await respMod.json();
            modelos.forEach(m => {
                const nome = norm(m.name);
                const pontos = tokens.reduce((s, tok) => s + (nome.includes(tok) ? 1 : 0), 0);
                if (!melhor || pontos > melhor.pontos) melhor = { pontos, modelo: m, anoCode };
            });
        }
        if (!melhor || melhor.pontos < Math.min(2, tokens.length)) throw new Error('modelo nao encontrado');
        const resp = await fetchComTimeout(`${API_FIPE_V1}/${brand.codigo}/modelos/${melhor.modelo.code}/anos/${melhor.anoCode}`);
        const dados = await resp.json();
        if (!dados || !dados.Valor) throw new Error('sem valor');
        const vehicles = getVeiculos();
        const idx = vehicles.findIndex(x => x.id === v.id);
        if (idx >= 0) {
            vehicles[idx].fipe = { valor: dados.Valor, codigo: dados.CodigoFipe || '', mesReferencia: dados.MesReferencia || '',
                marcaCodigo: brand.codigo, modeloCodigo: melhor.modelo.code, anoCodigoFipe: melhor.anoCode,
                modeloFipe: melhor.modelo.name, consultadoEm: new Date().toISOString() };
            salvarVeiculos(vehicles);
        }
        renderizarFipePerfil();
        showToast('FIPE: ' + melhor.modelo.name, 'success');
    } catch (e) {
        showToast('Não achei esse modelo na FIPE. Toque em Editar e escolha na lista.', 'error');
        editarVeiculoAtivo();
    }
}
async function atualizarFipePerfil() {
    const v = getVeiculoAtivo();
    if (!v || !v.fipe || !v.fipe.marcaCodigo) { editarVeiculoAtivo(); return; }
    try {
        const resp = await fetchComTimeout(`${API_FIPE_V1}/${v.fipe.marcaCodigo}/modelos/${v.fipe.modeloCodigo}/anos/${v.fipe.anoCodigoFipe}`);
        if (!resp.ok) throw new Error('fipe');
        const dados = await resp.json();
        if (!dados || !dados.Valor) throw new Error('fipe');
        const vehicles = getVeiculos();
        const idx = vehicles.findIndex(x => x.id === v.id);
        if (idx >= 0) {
            vehicles[idx].fipe = Object.assign({}, v.fipe, {
                valor: dados.Valor, codigo: dados.CodigoFipe || v.fipe.codigo,
                mesReferencia: dados.MesReferencia || '', consultadoEm: new Date().toISOString()
            });
            salvarVeiculos(vehicles);
        }
        renderizarFipePerfil();
        showToast('Valor FIPE atualizado.', 'success');
    } catch (e) {
        showToast('Não consegui atualizar a FIPE agora. Verifique a internet.', 'error');
    }
}
async function salvarPerfil() {
    marcarDadosAlterados();
    if (typeof AGXLogger !== 'undefined') AGXLogger.userAction('Salvou perfil');
    const kmInput = document.getElementById("inp-prof-km").value;
    const mInput = document.getElementById("inp-prof-marca").value;
    const modSelect = document.getElementById("inp-prof-modelo");
    const anoSelect = document.getElementById("inp-prof-ano");
    const placaInput = document.getElementById("inp-prof-placa")?.value.trim() || "";
    const vinInput = document.getElementById("inp-prof-vin")?.value.trim() || "";
    const tanqueInput = document.getElementById("inp-prof-tanque")?.value || "";
    const kmDiaInput = document.getElementById("inp-prof-km-dia")?.value || "40";
    const motorInput = document.getElementById("inp-prof-motor")?.value?.trim() || "";
    const combSelect = document.getElementById("inp-prof-combustivel");
    const combustivelInput = combSelect ? combSelect.value : "";
    const ufLicSelect = document.getElementById("inp-prof-uf-licenciamento");
    const ufLicenciamentoInput = (typeof normalizarUfLicenciamento === 'function')
        ? normalizarUfLicenciamento(ufLicSelect ? ufLicSelect.value : "") : null;

    if (!kmInput || kmInput <= 0) {
        showToast("Insira uma quilometragem válida.", "error");
        return;
    }
    if (placaInput && !validarPlaca(placaInput)) {
        showToast("Placa inválida. Formato correto: ABC1D23 (7 caracteres, letras e números).", "error");
        return;
    }
    if (vinInput && !validarVIN(vinInput)) {
        showToast("Chassi/VIN inválido. Deve conter exatamente 17 caracteres.", "error");
        return;
    }

    const veiculoData = {
        id: Date.now().toString(36),
        km: parseInt(kmInput) || 0,
        marca: mInput || "",
        modelo: modSelect.selectedIndex > 0 ? modSelect.options[modSelect.selectedIndex].text : "",
        ano: anoSelect.value || "",
        anoCodigo: anoSelect.value || "",
        placa: placaInput.toUpperCase(),
        ufLicenciamento: ufLicenciamentoInput,
        vin: vinInput.toUpperCase(),
        tanqueCapacidade: tanqueInput,
        mediaDiaria: kmDiaInput || "40",
        motor: motorInput,
        combustivel: combustivelInput || ""
    };

    const vehicles = getVeiculos();
    const existenteIdx = editandoVeiculoId ? vehicles.findIndex(v => v.id === editandoVeiculoId) : -1;
    const existente = existenteIdx >= 0 ? vehicles[existenteIdx] : null;
    if (!window.__fipeAtual && typeof onModeloChange === 'function') {
        try { await onModeloChange(); } catch (e) {}
    }
    veiculoData.fipe = window.__fipeAtual || (existente ? existente.fipe : null) || null;

    if (existente) {
        veiculoData.id = existente.id;
        vehicles[existenteIdx] = veiculoData;
    } else {
        vehicles.push(veiculoData);
        setIdxAtivo(vehicles.length - 1);
    }

    salvarVeiculos(vehicles);
    sincronizarLegado();
    editandoVeiculoId = null;
    _combustivelManual = false;
    _ufLicenciamentoManual = false;

    document.getElementById("card-form-veiculo").classList.add("hidden");
    const txtToggle = document.getElementById("btn-toggle-text");
    const btnToggle = document.getElementById("btn-toggle-form");
    if (txtToggle) txtToggle.innerText = "Adicionar novo Veículo";
    if (btnToggle) btnToggle.querySelector("i").className = "fas fa-plus";
    renderizarDadosGlobais();
    showToast(existente ? "Veículo atualizado com sucesso!" : "Veículo adicionado com sucesso!", "success");
}

// ==========================================
// BACKUP, TRANSFERÊNCIA E RELATÓRIO (PDF)
// ==========================================

// Reúne tudo que identifica o veículo e seu histórico num único objeto
function coletarDadosCompletos() {
    const vehicles = getVeiculos();
    const dadosPorVeiculo = {};
    vehicles.forEach(v => {
        if (!v || !v.id) return;
        const pref = "car_v" + v.id + "_";
        const lerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || "[]") || []; } catch (e) { return []; } };
        const lerRaw = (k) => { try { const x = JSON.parse(localStorage.getItem(k) || "null"); return x; } catch (e) { return null; } };
        dadosPorVeiculo[v.id] = {
            registrosManutencao: lerJSON(pref + "maint_records"),
            abastecimentos: lerJSON(pref + "abastecimentos"),
            listaNecessidades: lerJSON(pref + "lista_necessidades"),
            sensorProfile: lerRaw(pref + "sensor_profile"),
            copilotoObs: lerRaw(pref + "diag_observacoes"),
            copilotoFeedback: lerRaw(pref + "diag_feedback"),
            diagComparativo: lerRaw(pref + "diag_comparativo"),
            documentos: lerJSON("agx_documentos_" + v.id),
            lancamentos: lerJSON("agx_lancamentos_" + v.id),
            saude_mensal: lerJSON("agx_saude_mensal_" + v.id)
        };
    });
    // Sem carimbo = aparelho novo/sem alterações: NÃO inventar "agora",
    // senão um navegador vazio parece mais recente que o backup do Drive
    // e sobrescreve os dados reais do outro aparelho.
    const atualizadoEm = localStorage.getItem("car_dados_atualizados_em") || null;
    return {
        appNome: "AutoGestão X",
        versaoFormato: 10, // v10: fotosNota opcional no backup manual (nunca no Drive)
        exportadoEm: new Date().toISOString(),
        atualizadoEm: atualizadoEm,
        vehicles: vehicles,
        activeIdx: getIdxAtivo(),
        dadosPorVeiculo: dadosPorVeiculo,
        veiculo: {
            km: localStorage.getItem("car_km"),
            marca: localStorage.getItem("car_marca_nome"),
            modelo: localStorage.getItem("car_modelo_nome"),
            ano: localStorage.getItem("car_ano"),
            placa: localStorage.getItem("car_placa"),
            ufLicenciamento: (getVeiculoAtivo() || {}).ufLicenciamento || null,
            vin: localStorage.getItem("car_vin"),
            tanqueCapacidade: localStorage.getItem("car_tanque_capacidade"),
            ultimaData: localStorage.getItem("car_ultima_data"),
            mediaDiaria: localStorage.getItem("car_media_diaria"),
            motor: localStorage.getItem("car_motor"),
            combustivel: localStorage.getItem("car_combustivel"),
            anoCodigo: localStorage.getItem("car_ano_codigo")
        },
        registrosManutencao: registrosManutencao,
        planoAquisicao: listaNecessidades,
        abastecimentos: abastecimentos
    };
}

// =============================================
// LOG DE DIAGNÓSTICO
// =============================================

function limparLogsDiagnostico() {
    if (!confirm('Limpar todos os logs de diagnóstico?')) return;
    AGXLogger.clear();
    showToast('Logs limpos.', 'info');
    atualizarLogCount();
}

function atualizarLogCount() {
    const el = document.getElementById('log-count');
    if (!el || typeof AGXLogger === 'undefined') return;
    const entries = AGXLogger.getEntries();
    const count = entries.length;
    if (count === 0) {
        el.innerHTML = '<i class="fas fa-circle" style="color:#94a3b8; font-size:6px;"></i> 0 entradas';
        return;
    }
    const durMin = Math.max(0, Math.round((entries[count - 1].t - entries[0].t) / 60000));
    const durTxt = durMin >= 60 ? `${(durMin / 60).toFixed(1)}h` : `${durMin}min`;
    el.innerHTML = `<i class="fas fa-circle" style="color:var(--success); font-size:6px;"></i> ${count} entradas · ${durTxt}`;
}

// =============================================
// EXPORTAR / IMPORTAR DADOS
// =============================================

// Baixa um arquivo .json com todos os dados do veículo — serve como backup
// e também como forma de levar os dados para outro dispositivo/instalação.
async function exportarDadosJSON() {
    if (!confirm("O arquivo de backup contém placa, VIN/chassi, histórico e localização dos abastecimentos. Guarde em local seguro.\n\nExportar mesmo assim?")) return;
    const dados = coletarDadosCompletos();
    // Fotos das notas: só entram neste arquivo manual, e só se ele
    // confirmar. Na sincronização com o Drive elas nunca vão.
    let fotos = [];
    if (typeof coletarFotosParaBackup === 'function') {
        try { fotos = await coletarFotosParaBackup(); } catch (e) { fotos = []; }
    }
    let incluiuFotos = false;
    if (fotos.length) {
        const mb = fotos.reduce((soma, f) => soma + f.dados.length, 0) / (1024 * 1024);
        const avisoTamanho = mb > 4 ? "\n\nAtenção: o arquivo fica grande (mais de 4 MB) e pode ser chato de enviar/guardar." : "";
        incluiuFotos = confirm(`Incluir as ${fotos.length} foto(s) de nota da manutenção (aprox. ${mb.toFixed(1).replace('.', ',')} MB)?${avisoTamanho}\n\nElas ficam só dentro deste arquivo. Sem incluir, o backup vai sem as fotos e os registros continuam valendo.`);
        if (incluiuFotos) dados.fotosNota = fotos;
    }
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const marcaArquivo = (dados.veiculo.marca || 'veiculo').replace(/\s+/g, '_');
    const dataArquivo = new Date().toISOString().slice(0, 10);

    const a = document.createElement('a');
    a.href = url;
    a.download = `autogestaox_backup_${marcaArquivo}_${dataArquivo}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (fotos.length && !incluiuFotos) showToast('Backup exportado sem as fotos das notas.', 'info', 5000);
    if (incluiuFotos) showToast(`Backup exportado com ${fotos.length} foto(s) de nota.`, 'success', 5000);
}


// ==========================================
// VALIDAÇÃO/NORMALIZAÇÃO DE BACKUP
// Backup importado ou vindo do Drive é entrada NÃO confiável: nada é gravado
// antes de passar por aqui. Tipos são forçados, strings truncadas, IDs
// duplicados regenerados e campos desconhecidos descartados.
// ==========================================
const _CAMPOS_NUMERICOS = new Set(['km','litros','precoLitro','custoTotal','custo','custoPeca','custoMao','nivelAntes','nivelDepois','vidaUtilPct','preco','quantidade','intervaloKm','intervaloMeses','kmTroca','kmAtual','tanqueCapacidade','mediaDiaria','lat','lng','precisao','valor','ano']);
function _sanitizarValor(chave, valor, profundidade) {
    if (valor === null || valor === undefined) return null;
    if (_CAMPOS_NUMERICOS.has(chave)) {
        const n = Number(valor);
        return Number.isFinite(n) ? n : null;
    }
    if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
    if (typeof valor === 'boolean') return valor;
    if (typeof valor === 'string') return valor.slice(0, 500);
    if (Array.isArray(valor)) {
        if (profundidade > 1) return null;
        return valor.slice(0, 200).map(v => _sanitizarValor('', v, profundidade + 1)).filter(v => v !== null);
    }
    if (typeof valor === 'object') {
        if (profundidade > 1) return null;
        const out = {};
        for (const [k, v] of Object.entries(valor).slice(0, 50)) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
            const sv = _sanitizarValor(k, v, profundidade + 1);
            out[k] = sv;
        }
        return out;
    }
    return null;
}
function _sanitizarColecao(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(x => x && typeof x === 'object' && !Array.isArray(x))
              .slice(0, 5000)
              .map(x => _sanitizarValor('', x, 0));
}
function _sanitizarVeiculo(v, idsVistos) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    let id = String(v.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (!id || idsVistos.has(id)) {
        id = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
    idsVistos.add(id);
    const txt = (x, max) => String(x || '').slice(0, max || 120);
    let fipe = null;
    if (v.fipe && typeof v.fipe === 'object' && !Array.isArray(v.fipe)) {
        fipe = {
            valor: txt(v.fipe.valor, 40), codigo: txt(v.fipe.codigo, 20),
            mesReferencia: txt(v.fipe.mesReferencia, 40),
            marcaCodigo: txt(v.fipe.marcaCodigo, 20), modeloCodigo: txt(v.fipe.modeloCodigo, 20),
            anoCodigoFipe: txt(v.fipe.anoCodigoFipe, 20), modeloFipe: txt(v.fipe.modeloFipe),
            consultadoEm: txt(v.fipe.consultadoEm, 40)
        };
        if (!Object.values(fipe).some(Boolean)) fipe = null;
    }
    return {
        id,
        km: Number.isFinite(Number(v.km)) ? Math.max(0, parseInt(v.km) || 0) : 0,
        marca: txt(v.marca), modelo: txt(v.modelo),
        ano: txt(v.ano, 4), anoCodigo: txt(v.anoCodigo, 20),
        placa: txt(v.placa, 10).toUpperCase(),
        // UF de licenciamento: só as 27 UFs; inválida vira null (sem chute),
        // e aí os prazos voltam ao padrão da faixa da placa.
        ufLicenciamento: (typeof normalizarUfLicenciamento === 'function') ? normalizarUfLicenciamento(v.ufLicenciamento) : null,
        vin: txt(v.vin, 20).toUpperCase(),
        tanqueCapacidade: txt(v.tanqueCapacidade, 10),
        mediaDiaria: txt(v.mediaDiaria, 10) || '40',
        motor: txt(v.motor), combustivel: txt(v.combustivel, 30),
        fipe
    };
}
function normalizarBackup(dados) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null;
    const idsVistos = new Set();
    let vehicles = [];
    if (Array.isArray(dados.vehicles)) {
        vehicles = dados.vehicles.map(v => _sanitizarVeiculo(v, idsVistos)).filter(Boolean).slice(0, 50);
    } else if (dados.veiculo && typeof dados.veiculo === 'object') {
        const v = _sanitizarVeiculo(dados.veiculo, idsVistos);
        if (v) vehicles = [v];
    }
    if (vehicles.length === 0) return null;
    let activeIdx = parseInt(dados.activeIdx) || 0;
    activeIdx = Math.min(Math.max(activeIdx, 0), vehicles.length - 1);
    const dadosPorVeiculo = {};
    if (dados.dadosPorVeiculo && typeof dados.dadosPorVeiculo === 'object') {
        // IDs podem ter sido regenerados: casa por posição quando o ID não bate.
        const idsOriginais = Array.isArray(dados.vehicles) ? dados.vehicles.map(v => v && String(v.id)) : [];
        vehicles.forEach((v, i) => {
            const d = dados.dadosPorVeiculo[v.id] || dados.dadosPorVeiculo[idsOriginais[i]];
            if (!d || typeof d !== 'object') return;
            dadosPorVeiculo[v.id] = {
                registrosManutencao: _sanitizarColecao(d.registrosManutencao),
                abastecimentos: _sanitizarColecao(d.abastecimentos),
                listaNecessidades: _sanitizarColecao(d.listaNecessidades),
                sensorProfile: _sanitizarValor('', d.sensorProfile, 0),
                copilotoObs: _sanitizarValor('', d.copilotoObs, 0),
                copilotoFeedback: _sanitizarValor('', d.copilotoFeedback, 0),
                diagComparativo: _sanitizarValor('', d.diagComparativo, 0),
                // null = backup antigo sem essas coleções (não apagar as locais)
                documentos: Array.isArray(d.documentos) ? _sanitizarColecao(d.documentos) : null,
                lancamentos: Array.isArray(d.lancamentos) ? _sanitizarColecao(d.lancamentos) : null,
                saude_mensal: Array.isArray(d.saude_mensal) ? _sanitizarColecao(d.saude_mensal) : null
            };
        });
    }
    const atualizadoEm = (typeof dados.atualizadoEm === 'string' && !Number.isNaN(Date.parse(dados.atualizadoEm)))
        ? dados.atualizadoEm
        : (typeof dados.exportadoEm === 'string' && !Number.isNaN(Date.parse(dados.exportadoEm)) ? dados.exportadoEm : null);
    // Fotos das notas (backup manual v10+): validadas uma a uma.
    // null = arquivo sem fotos (backup antigo ou vindo do Drive) —
    // restaurar não pode quebrar nem apagar as fotos locais referenciadas.
    let fotosNota = null;
    if (Array.isArray(dados.fotosNota) && typeof validarFotoNotaBackup === 'function') {
        fotosNota = dados.fotosNota.slice(0, 200).map(validarFotoNotaBackup).filter(Boolean);
    }
    return {
        vehicles, activeIdx, dadosPorVeiculo, atualizadoEm, fotosNota,
        registrosManutencao: _sanitizarColecao(dados.registrosManutencao),
        planoAquisicao: _sanitizarColecao(dados.planoAquisicao || dados.checklistPecas),
        abastecimentos: _sanitizarColecao(dados.abastecimentos)
    };
}
function aplicarBackupNormalizado(norm) {
    // Backup antigo (sem documentos/lançamentos/saúde): preserva os locais
    // do mesmo veículo em vez de apagar na substituição.
    const extrasAntigos = {};
    try {
        getVeiculos().forEach(v => {
            if (!v || !v.id) return;
            extrasAntigos[v.id] = {
                documentos: localStorage.getItem("agx_documentos_" + v.id),
                lancamentos: localStorage.getItem("agx_lancamentos_" + v.id),
                saude_mensal: localStorage.getItem("agx_saude_mensal_" + v.id)
            };
        });
    } catch (e) {}
    // Remove coleções dos veículos substituídos (sem órfãos).
    try { getVeiculos().forEach(v => { if (v && v.id) removerChavesVeiculo(v.id); }); } catch (e) {}
    salvarVeiculos(norm.vehicles);
    localStorage.setItem("car_active_idx", String(norm.activeIdx));
    invalidarCacheVeiculos();
    const temPorVeiculo = Object.keys(norm.dadosPorVeiculo).length > 0;
    norm.vehicles.forEach(v => {
        const d = norm.dadosPorVeiculo[v.id];
        if (!d) return;
        const pref = "car_v" + v.id + "_";
        localStorage.setItem(pref + "maint_records", JSON.stringify(d.registrosManutencao));
        localStorage.setItem(pref + "abastecimentos", JSON.stringify(d.abastecimentos));
        localStorage.setItem(pref + "lista_necessidades", JSON.stringify(d.listaNecessidades));
        if (d.sensorProfile) localStorage.setItem(pref + "sensor_profile", JSON.stringify(d.sensorProfile));
        if (d.copilotoObs) localStorage.setItem(pref + "diag_observacoes", JSON.stringify(d.copilotoObs));
        if (d.copilotoFeedback) localStorage.setItem(pref + "diag_feedback", JSON.stringify(d.copilotoFeedback));
        if (d.diagComparativo) localStorage.setItem(pref + "diag_comparativo", JSON.stringify(d.diagComparativo));
        ['documentos', 'lancamentos', 'saude_mensal'].forEach(nome => {
            if (Array.isArray(d[nome])) localStorage.setItem("agx_" + nome + "_" + v.id, JSON.stringify(d[nome]));
            else if (extrasAntigos[v.id] && extrasAntigos[v.id][nome] !== null) {
                localStorage.setItem("agx_" + nome + "_" + v.id, extrasAntigos[v.id][nome]);
            }
        });
    });
    if (!temPorVeiculo) {
        registrosManutencao = norm.registrosManutencao;
        salvarRegistrosManutencao();
        listaNecessidades = norm.planoAquisicao;
        localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
        abastecimentos = norm.abastecimentos;
        if (typeof salvarAbastecimentos === 'function') salvarAbastecimentos();
    }
    sincronizarLegado();
    recarregarDadosVeiculoAtivo();
    if (norm.atualizadoEm) localStorage.setItem("car_dados_atualizados_em", norm.atualizadoEm);
    renderizarDadosGlobais();
    renderizarSaudeVeiculo();
    renderizarHistoricoManutencao();
    renderizarPlanoNecessidades();
    if (typeof renderizarExtrasPerfil === 'function') renderizarExtrasPerfil();
    // Fotos das notas: restaura as do arquivo (se vierem) e apaga as
    // que nenhum registro referencia mais. Backup antigo/Drive sem
    // fotos mantém as locais que os registros ainda apontam.
    if (typeof podarFotosNotaOrfas === 'function') {
        const finalizarFotos = () => podarFotosNotaOrfas(
            typeof idsFotosReferenciadas === 'function' ? idsFotosReferenciadas() : []);
        if (Array.isArray(norm.fotosNota) && norm.fotosNota.length && typeof restaurarFotosDoBackup === 'function') {
            restaurarFotosDoBackup(norm.fotosNota)
                .then(finalizarFotos)
                .catch(() => showToast('Dados restaurados, mas as fotos das notas não couberam neste aparelho.', 'warning', 8000));
        } else {
            finalizarFotos();
        }
    }
}

// Lê um arquivo .json exportado anteriormente e substitui os dados locais
function importarDadosJSON(inputEl) {
    const file = inputEl.files[0];
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
        showToast("Arquivo muito grande para um backup (máx. 30 MB).", "error");
        inputEl.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const dados = JSON.parse(e.target.result);
            const norm = normalizarBackup(dados);
            if (!norm) throw new Error("Formato de arquivo inválido.");
            const resumo = norm.vehicles.map(v => `${v.marca} ${v.modelo}`.trim() || v.placa || 'veículo').join(', ');
            const resumoFotos = Array.isArray(norm.fotosNota) && norm.fotosNota.length
                ? `\n${norm.fotosNota.length} foto(s) de nota da manutenção` : '';
            if (!confirm(`Isso vai substituir os dados atuais deste dispositivo por:\n\n${norm.vehicles.length} veículo(s): ${resumo}${resumoFotos}\n\nDeseja continuar?`)) {
                inputEl.value = '';
                return;
            }
            aplicarBackupNormalizado(norm);
            showToast("Dados importados com sucesso!", "success");
        } catch (err) {
            console.error("Erro ao importar dados:", err);
            showToast("Não foi possível importar o arquivo. Verifique se é um backup válido do AutoGestão X.", "error");
        } finally {
            inputEl.value = '';
        }
    };
    reader.readAsText(file);
}

// Gera um PDF com os dados do veículo, histórico de manutenção e status atual —
// útil para mostrar a um mecânico ou a um comprador na venda do carro.
function exportarRelatorioPDF() {
    if (typeof jspdf === 'undefined') {
        alert("A biblioteca de geração de PDF ainda está carregando. Tente novamente em alguns segundos.");
        return;
    }

    const { jsPDF } = jspdf;
    const doc = new jsPDF();

    const v = getVeiculoAtivo();
    const marca = v?.marca || localStorage.getItem("car_marca_nome") || "Não configurado";
    const modelo = v?.modelo || localStorage.getItem("car_modelo_nome") || "";
    const ano = v?.ano || localStorage.getItem("car_ano") || "--";
    const motor = v?.motor || localStorage.getItem("car_motor") || "";
    const km = v?.km || parseInt(localStorage.getItem("car_km")) || 0;
    const placa = v?.placa || localStorage.getItem("car_placa") || "Não informada";
    const vin = v?.vin || localStorage.getItem("car_vin") || "Não informado";

    let y = 20;
    const margemEsquerda = 14;
    const larguraUtil = 182;
    const alturaMaxima = 275;

    const quebrarPaginaSeNecessario = (espacoNecessario = 20) => {
        if (y + espacoNecessario > alturaMaxima) {
            doc.addPage();
            y = 20;
        }
    };

    // =============================================
    // CABEÇALHO E IDENTIFICAÇÃO DO VEÍCULO
    // =============================================
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text("Relatório de Manutenção — AutoGestão X", margemEsquerda, y);
    y += 7;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(120);
    doc.text(`Gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, margemEsquerda, y);
    doc.setTextColor(0);
    y += 10;

    // Box de identificação do veículo
    doc.setFillColor(240, 240, 240);
    doc.roundedRect(margemEsquerda, y - 2, larguraUtil, 44, 2, 2, 'F');
    doc.setDrawColor(180);
    doc.roundedRect(margemEsquerda, y - 2, larguraUtil, 44, 2, 2, 'S');

    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text("IDENTIFICAÇÃO DO VEÍCULO", margemEsquerda + 4, y + 6);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(9);

    let infoY = y + 13;
    const col1X = margemEsquerda + 4;
    const col2X = margemEsquerda + 95;

    doc.setFont(undefined, 'bold');
    doc.text("Veículo:", col1X, infoY);
    doc.setFont(undefined, 'normal');
    doc.text(`${marca} ${modelo} ${ano}`.trim(), col1X + 20, infoY);

    doc.setFont(undefined, 'bold');
    doc.text("Ano:", col2X, infoY);
    doc.setFont(undefined, 'normal');
    doc.text(String(ano), col2X + 12, infoY);
    infoY += 6;

    doc.setFont(undefined, 'bold');
    doc.text("Placa:", col1X, infoY);
    doc.setFont(undefined, 'normal');
    doc.text(placa, col1X + 15, infoY);

    doc.setFont(undefined, 'bold');
    doc.text("KM Atual:", col2X, infoY);
    doc.setFont(undefined, 'normal');
    doc.text(`${km.toLocaleString()} KM`, col2X + 22, infoY);
    infoY += 6;

    doc.setFont(undefined, 'bold');
    doc.text("Chassi/VIN:", col1X, infoY);
    doc.setFont(undefined, 'normal');
    doc.text(vin, col1X + 26, infoY);

    if (motor) {
        doc.setFont(undefined, 'bold');
        doc.text("Motor:", col2X, infoY);
        doc.setFont(undefined, 'normal');
        doc.text(motor, col2X + 16, infoY);
    }
    infoY += 8;

    y = infoY + 6;

    // =============================================
    // SEÇÃO: HISTÓRICO DE MANUTENÇÕES
    // =============================================
    quebrarPaginaSeNecessario(20);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text("Histórico de Manutenções", margemEsquerda, y);
    y += 8;

    if (registrosManutencao.length === 0) {
        doc.setFontSize(9);
        doc.setFont(undefined, 'italic');
        doc.setTextColor(120);
        doc.text("Nenhum registro cadastrado ainda.", margemEsquerda, y);
        doc.setTextColor(0);
        y += 6;
    } else {
        doc.setFontSize(8);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(100);
        doc.text("DATA", margemEsquerda, y);
        doc.text("ITEM", margemEsquerda + 20, y);
        doc.text("KM", margemEsquerda + 78, y);
        doc.text("PEÇA", margemEsquerda + 100, y);
        doc.text("MÃO OBRA", margemEsquerda + 122, y);
        doc.text("TOTAL", margemEsquerda + 148, y);
        doc.text("OFICINA", margemEsquerda + 165, y);
        doc.setTextColor(0);
        y += 1;

        doc.setDrawColor(180);
        doc.line(margemEsquerda, y, margemEsquerda + larguraUtil, y);
        y += 4;

        doc.setFont(undefined, 'normal');
        const ordenado = [...registrosManutencao].sort((a, b) => new Date(b.data) - new Date(a.data));
        ordenado.forEach(r => {
            quebrarPaginaSeNecessario(6);
            const cp = r.custoPeca || 0;
            const cm = r.custoMao || 0;
            const ct = cp + cm;
            doc.setFontSize(7);
            doc.text(formatarDataBR(r.data), margemEsquerda, y);
            doc.text(String(r.item || '-').substring(0, 25), margemEsquerda + 20, y);
            doc.text(`${(r.km || 0).toLocaleString()} KM`, margemEsquerda + 78, y);
            doc.text(cp > 0 ? `R$${cp.toFixed(2)}` : "--", margemEsquerda + 100, y);
            doc.text(cm > 0 ? `R$${cm.toFixed(2)}` : "--", margemEsquerda + 122, y);
            doc.text(ct > 0 ? `R$${ct.toFixed(2)}` : "--", margemEsquerda + 148, y);
            doc.text((r.oficina || "-").substring(0, 14), margemEsquerda + 165, y);
            y += 5;
        });
    }

    y += 8;

    // =============================================
    // SEÇÃO: STATUS ATUAL DOS ITENS DE MANUTENÇÃO
    // =============================================
    quebrarPaginaSeNecessario(25);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text("Status Atual dos Itens de Manutenção", margemEsquerda, y);
    y += 3;
    doc.setFontSize(8);
    doc.setFont(undefined, 'italic');
    doc.setTextColor(120);
    doc.text("Percentual de vida útil restante (menor valor entre KM e tempo)", margemEsquerda, y);
    doc.setTextColor(0);
    y += 8;

    const hoje = new Date();

    CATALOGO_MANUTENCAO.forEach(catalogo => {
        quebrarPaginaSeNecessario(22);

        const registrosDoItem = registrosManutencao.filter(r => registroDoCatalogo(r, catalogo));
        const ultimoRegistro = ultimoRegistroDoItem(registrosDoItem);

        doc.setFontSize(9);
        doc.setFont(undefined, 'bold');
        doc.text(catalogo.nome, margemEsquerda, y);
        y += 5;

        if (!ultimoRegistro) {
            doc.setFont(undefined, 'italic');
            doc.setFontSize(8);
            doc.setTextColor(140);
            doc.text("Original de fábrica — nenhum serviço registrado para este item.", margemEsquerda + 4, y);
            doc.setTextColor(0);
            y += 6;
            return;
        }

        // Calcula % restante por KM
        let pctKm = null;
        let proximaTrocaKm = null;
        if (catalogo.intervaloKm) {
            const kmDesdeTroca = km - ultimoRegistro.km;
            pctKm = Math.min(100, Math.max(0, 100 - (kmDesdeTroca / catalogo.intervaloKm) * 100));
            proximaTrocaKm = ultimoRegistro.km + catalogo.intervaloKm;
        }

        // Calcula % restante por tempo
        let pctTempo = null;
        let proximaTrocaData = null;
        if (catalogo.intervaloMeses) {
            const dataTroca = new Date(ultimoRegistro.data);
            const mesesDesdeTroca = (hoje - dataTroca) / (1000 * 60 * 60 * 24 * 30.44);
            pctTempo = Math.min(100, Math.max(0, 100 - (mesesDesdeTroca / catalogo.intervaloMeses) * 100));
            const proxData = new Date(dataTroca);
            proxData.setMonth(proxData.getMonth() + catalogo.intervaloMeses);
            proximaTrocaData = proxData;
        }

        const candidatos = [pctKm, pctTempo].filter(p => p !== null);
        const pct = candidatos.length ? Math.min(...candidatos) : 100;

        // Linha 1: último registro
        doc.setFont(undefined, 'normal');
        doc.setFontSize(8);
        doc.setTextColor(80);
        doc.text(`Último registro: ${formatarDataBR(ultimoRegistro.data)} — ${(ultimoRegistro.km || 0).toLocaleString()} KM`, margemEsquerda + 4, y);
        y += 4;

        // Linha 2: percentual
        let statusLabel = "";
        if (pctKm !== null && pctTempo !== null) {
            statusLabel = `Status: ${pctKm.toFixed(0)}% (KM) / ${pctTempo.toFixed(0)}% (tempo) → ${pct.toFixed(0)}%`;
        } else if (pctKm !== null) {
            statusLabel = `Status: ${pct.toFixed(0)}% (baseado em KM)`;
        } else {
            statusLabel = `Status: ${pct.toFixed(0)}% (baseado em tempo)`;
        }
        doc.setFont(undefined, 'bold');
        doc.setFontSize(8);
        doc.setTextColor(0);
        doc.text(statusLabel, margemEsquerda + 4, y);
        y += 4;

        // Linha 3: próxima troca
        let proximaTrocaLabel = "Próxima troca: ";
        if (proximaTrocaKm && proximaTrocaData) {
            proximaTrocaLabel += `~${proximaTrocaKm.toLocaleString()} KM ou até ${formatarDataBR(proximaTrocaData.toISOString().slice(0, 10))}`;
        } else if (proximaTrocaKm) {
            proximaTrocaLabel += `~${proximaTrocaKm.toLocaleString()} KM`;
        } else if (proximaTrocaData) {
            proximaTrocaLabel += `até ${formatarDataBR(proximaTrocaData.toISOString().slice(0, 10))}`;
        } else {
            proximaTrocaLabel += "Não definida";
        }
        doc.setFont(undefined, 'italic');
        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text(proximaTrocaLabel, margemEsquerda + 4, y);
        doc.setTextColor(0);
        y += 7;
    });

    // =============================================
    // SEÇÃO: HISTÓRICO DE ABASTECIMENTOS
    // =============================================
    if (abastecimentos.length > 0) {
        quebrarPaginaSeNecessario(25);
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text("Histórico de Abastecimentos", margemEsquerda, y);
        y += 8;

        const totalCombusto = abastecimentos.reduce((s, a) => s + (a.custoTotal || 0), 0);
        const totalLitros = abastecimentos.reduce((s, a) => s + (a.litros || 0), 0);
        const mediaKmL = calcularKmPorLitro();

        doc.setFontSize(8);
        doc.setFont(undefined, 'normal');
        doc.setTextColor(80);
        doc.text(`Total gasto: R$ ${totalCombusto.toFixed(2)} | Total litros: ${totalLitros.toFixed(1)}L | Média: ${mediaKmL || '--'} km/L | ${abastecimentos.length} registro(s)`, margemEsquerda, y);
        doc.setTextColor(0);
        y += 6;

        doc.setFontSize(8);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(100);
        doc.text("DATA", margemEsquerda, y);
        doc.text("KM", margemEsquerda + 25, y);
        doc.text("LITROS", margemEsquerda + 50, y);
        doc.text("PREÇO/L", margemEsquerda + 72, y);
        doc.text("TOTAL", margemEsquerda + 95, y);
        doc.text("POSTO", margemEsquerda + 118, y);
        doc.setTextColor(0);
        y += 1;

        doc.setDrawColor(180);
        doc.line(margemEsquerda, y, margemEsquerda + larguraUtil, y);
        y += 4;

        doc.setFont(undefined, 'normal');
        const ordenadoAbast = [...abastecimentos].sort((a, b) => b.km - a.km);
        ordenadoAbast.forEach(a => {
            quebrarPaginaSeNecessario(6);
            doc.setFontSize(7);
            doc.text(a.data ? new Date(a.data).toLocaleDateString('pt-BR') : '-', margemEsquerda, y);
            doc.text(`${(a.km || 0).toLocaleString()} KM`, margemEsquerda + 25, y);
            doc.text(`${a.litros || '-'}L`, margemEsquerda + 50, y);
            doc.text(a.precoLitro ? `R$${a.precoLitro.toFixed(2)}` : '-', margemEsquerda + 72, y);
            doc.text(a.custoTotal ? `R$${a.custoTotal.toFixed(2)}` : '-', margemEsquerda + 95, y);
            doc.text((a.posto || '-').substring(0, 18), margemEsquerda + 118, y);
            y += 5;
        });

        y += 8;
    }

    // =============================================
    // RODAPÉ
    // =============================================
    const totalPaginas = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPaginas; i++) {
        doc.setPage(i);
        doc.setFontSize(7);
        doc.setTextColor(150);
        doc.text(
            `AutoGestão X — Documento gerado automaticamente — Página ${i} de ${totalPaginas}`,
            margemEsquerda, 290
        );
        doc.text(
            `Placa: ${placa} | VIN: ${vin}`,
            margemEsquerda + 120, 290
        );
    }

    const nomeArquivo = `relatorio_${(marca || 'veiculo').replace(/\s+/g, '_')}_${placa !== 'Não informada' ? placa : 'sem-placa'}_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(nomeArquivo);
}

// Escapa um campo para CSV: fecha aspas internas e neutraliza "CSV injection"
// (um valor começando por =, +, @, tab ou CR vira fórmula executável no Excel/
// LibreOffice quando o arquivo é aberto). O '-' só é prefixado quando não for
// número, para não quebrar valores negativos como -12,50.
function escapeCsv(valor) {
    let s = (valor === null || valor === undefined) ? '' : String(valor);
    s = s.replace(/"/g, '""');
    if (/^[=+@\t\r]/.test(s) || (/^-/.test(s) && !/^-\d/.test(s))) {
        s = "'" + s;
    }
    return `"${s}"`;
}

function exportarCSV() {
    if (registrosManutencao.length === 0 && abastecimentos.length === 0) {
        showToast("Nenhum registro para exportar.", "warning");
        return;
    }

    const v = getVeiculoAtivo();
    const marca = (v?.marca || localStorage.getItem("car_marca_nome") || 'veiculo').replace(/\s+/g, '_');
    const placa = v?.placa || localStorage.getItem("car_placa") || 'sem-placa';
    const dataArquivo = new Date().toISOString().slice(0, 10);
    const csvParts = [];

    if (v) {
        csvParts.push('--- DADOS DO VEICULO ---');
        csvParts.push('Campo,Valor');
        csvParts.push('Marca,' + escapeCsv(v.marca));
        csvParts.push('Modelo,' + escapeCsv(v.modelo));
        csvParts.push('Ano,' + escapeCsv(v.ano));
        csvParts.push('Placa,' + escapeCsv(v.placa));
        csvParts.push('VIN,' + escapeCsv(v.vin));
        csvParts.push('Motor,' + escapeCsv(v.motor));
        csvParts.push('KM Atual,' + escapeCsv(v.km));
        csvParts.push('Tanque (L),' + escapeCsv(v.tanqueCapacidade));
        csvParts.push('Km/dia,' + escapeCsv(v.mediaDiaria));
        csvParts.push('');
    }

    if (registrosManutencao.length > 0) {
        csvParts.push('--- MANUTENCAO ---');
        const mHeaders = ["Data", "Sistema", "Item", "Marca/Peça", "Oficina", "KM", "Custo Peça (R$)", "Mão de Obra (R$)", "Total (R$)", "Notas"];
        csvParts.push(mHeaders.map(escapeCsv).join(','));
        registrosManutencao.forEach(r => {
            csvParts.push([
                r.data, r.sistema, r.item, r.marca, r.oficina, r.km,
                (r.custoPeca || 0).toFixed(2), (r.custoMao || 0).toFixed(2),
                ((r.custoPeca || 0) + (r.custoMao || 0)).toFixed(2), r.notas
            ].map(escapeCsv).join(','));
        });
        csvParts.push('');
    }

    if (abastecimentos.length > 0) {
        csvParts.push('--- ABASTECIMENTOS ---');
        const aHeaders = ["Data", "KM", "Litros", "Preço/L (R$)", "Custo Total (R$)", "Posto", "Nivel Antes (%)", "Nivel Depois (%)"];
        csvParts.push(aHeaders.map(escapeCsv).join(','));
        const ordenado = [...abastecimentos].sort((a, b) => b.km - a.km);
        ordenado.forEach(a => {
            csvParts.push([
                a.data ? new Date(a.data).toLocaleDateString('pt-BR') : '', a.km, a.litros,
                a.precoLitro ? a.precoLitro.toFixed(2) : '', a.custoTotal ? a.custoTotal.toFixed(2) : '',
                a.posto, a.nivelAntes, a.nivelDepois
            ].map(escapeCsv).join(','));
        });
    }

    const csvContent = csvParts.join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `autogestaox_${marca}_${placa}_${dataArquivo}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("CSV exportado com sucesso!", "success");
}
// BANCO DE DADOS DE COMPONENTES E PREDITIVA
// ==========================================
const BANCO_PECAS = {
    "filtros": {
        label: "Filtros & Fluidos",
        subs: {
            "Filtros": [
                { id: "p1", nome: "Filtro de Óleo", vidaUtilKm: 10000, prioridade: "Alta" },
                { id: "p2", nome: "Filtro de Ar do Motor", vidaUtilKm: 15000, prioridade: "Média" },
                { id: "p3", nome: "Filtro de Combustível", vidaUtilKm: 10000, prioridade: "Alta" },
                { id: "p4", nome: "Filtro de Cabine (Ar Cond.)", vidaUtilKm: 15000, prioridade: "Baixa" },
                { id: "p44", nome: "Palhetas do Limpador (Par)", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 12 }
            ],
            "Fluidos": [
                { id: "p5", nome: "Fluido de Arrefecimento", vidaUtilKm: 30000, prioridade: "Alta" },
                { id: "p6", nome: "Fluido de Freio DOT4", vidaUtilKm: 20000, prioridade: "Alta" },
                { id: "p7", nome: "Fluido de Direção Hidráulica", vidaUtilKm: 40000, prioridade: "Média" },
                { id: "p8", nome: "Óleo de Transmissão", vidaUtilKm: 40000, prioridade: "Média" }
            ]
        }
    },
    "ignicao": {
        label: "Ignição",
        subs: {
            "Velas": [
                { id: "p9", nome: "Jogo de Velas de Ignição", vidaUtilKm: 40000, prioridade: "Alta" },
                { id: "p11", nome: "Cabos de Vela (Jogo)", vidaUtilKm: 50000, prioridade: "Média" }
            ],
            "Bobinas": [
                { id: "p10", nome: "Bobina de Ignição", vidaUtilKm: 80000, prioridade: "Média" }
            ],
            "Sensores": [
                { id: "p12", nome: "Sensor CKP (Câmbio)", vidaUtilKm: 100000, prioridade: "Baixa" },
                { id: "p13", nome: "Sensor MAP", vidaUtilKm: 100000, prioridade: "Média" },
                { id: "p14", nome: "Sensor MAF / Fluxo de Ar", vidaUtilKm: 80000, prioridade: "Média" }
            ]
        }
    },
    "freios": {
        label: "Freios",
        subs: {
            "Pastilhas": [
                { id: "p15", nome: "Pastilha de Freio Dianteira", vidaUtilKm: 30000, prioridade: "Crítica" },
                { id: "p17", nome: "Pastilha de Freio Traseira", vidaUtilKm: 40000, prioridade: "Alta" },
                { id: "p45", nome: "Sapata de Freio Traseira (Lona)", vidaUtilKm: 60000, prioridade: "Alta" }
            ],
            "Discos": [
                { id: "p16", nome: "Disco de Freio Dianteiro (Par)", vidaUtilKm: 60000, prioridade: "Média" },
                { id: "p18", nome: "Disco de Freio Traseiro (Par)", vidaUtilKm: 80000, prioridade: "Média" }
            ],
            "Fluido e Mangueiras": [
                { id: "p19", nome: "Mangueira de Freio", vidaUtilKm: 60000, prioridade: "Alta" }
            ]
        }
    },
    "motor": {
        label: "Motor",
        subs: {
            "Óleo e Lubrificação": [
                { id: "p21", nome: "Óleo de Motor (viscosidade do manual)", vidaUtilKm: 10000, prioridade: "Alta" },
                { id: "p26", nome: "Vedação de Tela do Óleo", vidaUtilKm: 40000, prioridade: "Média" },
                { id: "p27", nome: "Retentor do Virabrequim", vidaUtilKm: 100000, prioridade: "Média" }
            ],
            "Correias": [
                { id: "p22", nome: "Kit Correia Dentada e Tensor", vidaUtilKm: 60000, prioridade: "Crítica" },
                { id: "p23", nome: "Correia Alternador / Acessórios", vidaUtilKm: 50000, prioridade: "Alta" }
            ],
            "Resfriamento": [
                { id: "p24", nome: "Termostato do Motor", vidaUtilKm: 80000, prioridade: "Média" },
                { id: "p25", nome: "Bomba de Água / Radiador", vidaUtilKm: 80000, prioridade: "Média" }
            ]
        }
    },
    "suspensao": {
        label: "Suspensão & Embreagem",
        subs: {
            "Amortecedores": [
                { id: "p28", nome: "Amortecedor Dianteiro (Par)", vidaUtilKm: 60000, prioridade: "Média" },
                { id: "p29", nome: "Amortecedor Traseiro (Par)", vidaUtilKm: 60000, prioridade: "Média" },
                { id: "p30", nome: "Mola Dianteira (Par)", vidaUtilKm: 80000, prioridade: "Baixa" }
            ],
            "Direção": [
                { id: "p31", nome: "Bucha de Balança", vidaUtilKm: 50000, prioridade: "Média" },
                { id: "p32", nome: "Pivô de Direção", vidaUtilKm: 60000, prioridade: "Alta" },
                { id: "p33", nome: "Terminal de Direção", vidaUtilKm: 50000, prioridade: "Alta" }
            ],
            "Embreagem": [
                { id: "p34", nome: "Kit de Embreagem (Disco + Mola + Rolamento)", vidaUtilKm: 60000, prioridade: "Crítica" }
            ],
            "Pneus e Rodas": [
                { id: "p42", nome: "Pneus (Jogo)", vidaUtilKm: 50000, prioridade: "Crítica" },
                { id: "p43", nome: "Alinhamento e Balanceamento", vidaUtilKm: 10000, prioridade: "Média" }
            ]
        }
    },
    "eletrica": {
        label: "Elétrica",
        subs: {
            "Bateria e Carga": [
                { id: "p35", nome: "Bateria Automotiva", vidaUtilKm: 0, prioridade: "Alta", vidaUtilMeses: 48 },
                { id: "p36", nome: "Alternador", vidaUtilKm: 120000, prioridade: "Média" },
                { id: "p37", nome: "Motor de Partida (Arranque)", vidaUtilKm: 150000, prioridade: "Média" }
            ],
            "Sensores": [
                { id: "p38", nome: "Sensor de Temperatura (ECT)", vidaUtilKm: 100000, prioridade: "Média" },
                { id: "p39", nome: "Sensor O₂ (Sonda Lambda)", vidaUtilKm: 80000, prioridade: "Alta" }
            ],
            "Iluminação": [
                { id: "p40", nome: "Farol Dianteiro (Par)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 120 },
                { id: "p47", nome: "Lanterna Traseira (Par)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 120 },
                { id: "p41", nome: "Lâmpadas do Farol (Par)", vidaUtilKm: 0, prioridade: "Alta", vidaUtilMeses: 24 },
                { id: "p48", nome: "Lâmpadas da Lanterna/Freio (Par)", vidaUtilKm: 0, prioridade: "Alta", vidaUtilMeses: 24 },
                { id: "p49", nome: "Lâmpadas de Seta (Par)", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 36 },
                { id: "p50", nome: "Lâmpadas de Ré e Placa", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 36 },
                { id: "p51", nome: "Farol de Neblina/Milha (Par)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 60 }
            ]
        }
    },
    "acessorios": {
        label: "Acessórios",
        subs: {
            "Scanner OBD2": [
                { id: "p46", nome: "Scanner OBD2 ELM327 Bluetooth", vidaUtilKm: 0, prioridade: "Alta", vidaUtilMeses: 120 },
                { id: "p68", nome: "Calotas (Jogo)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 60 },
                { id: "p69", nome: "Parafusos de Roda (Jogo)", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 120 },
                { id: "p70", nome: "Bateria da Chave/Controle", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 24 },
                { id: "p71", nome: "Buzina", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 96 },
                { id: "p72", nome: "Fusíveis e Relés (Kit)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 60 }
            ]
        }
    },
    "lataria": {
        label: "Lataria e Vidros",
        subs: {
            "Exterior": [
                { id: "p52", nome: "Retrovisor Externo (Par)", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 120 },
                { id: "p53", nome: "Para-choque Dianteiro", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 120 },
                { id: "p54", nome: "Para-choque Traseiro", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 120 },
                { id: "p55", nome: "Grade Dianteira", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 120 },
                { id: "p56", nome: "Maçaneta Externa", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 120 },
                { id: "p57", nome: "Palheta Traseira", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 12 }
            ],
            "Vidros": [
                { id: "p58", nome: "Para-brisa", vidaUtilKm: 0, prioridade: "Alta", vidaUtilMeses: 120 },
                { id: "p59", nome: "Vidro Lateral", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 120 },
                { id: "p60", nome: "Vidro Traseiro (Vigia)", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 120 },
                { id: "p61", nome: "Máquina de Vidro Elétrico", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 96 }
            ],
            "Interior": [
                { id: "p62", nome: "Tapetes (Jogo)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 36 },
                { id: "p63", nome: "Capas de Banco (Jogo)", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 48 },
                { id: "p64", nome: "Capa de Volante", vidaUtilKm: 0, prioridade: "Baixa", vidaUtilMeses: 36 }
            ]
        }
    },
    "arcondicionado": {
        label: "Ar-condicionado",
        subs: {
            "Ar-condicionado": [
                { id: "p65", nome: "Compressor do Ar-condicionado", vidaUtilKm: 150000, prioridade: "Média" },
                { id: "p66", nome: "Recarga de Gás do Ar-condicionado", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 24 },
                { id: "p67", nome: "Condensador do Ar-condicionado", vidaUtilKm: 150000, prioridade: "Baixa" }
            ]
        }
    }
};


// Itens que faltavam no catalogo (auditoria 31/12/2026)
BANCO_PECAS.motor.subs["Resfriamento"].push(
    { id: "p73", nome: "Radiador", vidaUtilKm: 150000, prioridade: "Alta" },
    { id: "p74", nome: "Ventoinha do Radiador", vidaUtilKm: 120000, prioridade: "Alta" },
    { id: "p75", nome: "Mangueiras do Radiador (Jogo)", vidaUtilKm: 100000, prioridade: "Média" },
    { id: "p76", nome: "Reservatório de Expansão", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 96 }
);
BANCO_PECAS.motor.subs["Óleo e Lubrificação"].push(
    { id: "p77", nome: "Junta da Tampa de Válvulas", vidaUtilKm: 80000, prioridade: "Média" },
    { id: "p78", nome: "Coxim do Motor", vidaUtilKm: 100000, prioridade: "Média" },
    { id: "p79", nome: "Coxim do Câmbio", vidaUtilKm: 100000, prioridade: "Média" }
);
BANCO_PECAS.ignicao.subs["Sensores"].push(
    { id: "p80", nome: "Bomba de Combustível", vidaUtilKm: 120000, prioridade: "Alta" },
    { id: "p81", nome: "Bicos Injetores (Jogo)", vidaUtilKm: 150000, prioridade: "Média" },
    { id: "p82", nome: "Corpo de Borboleta (TBI)", vidaUtilKm: 150000, prioridade: "Média" }
);
BANCO_PECAS.suspensao.subs["Amortecedores"].push(
    { id: "p83", nome: "Bandeja de Suspensão (Par)", vidaUtilKm: 80000, prioridade: "Alta" },
    { id: "p84", nome: "Bieletas da Barra Estabilizadora", vidaUtilKm: 60000, prioridade: "Média" },
    { id: "p85", nome: "Rolamento de Roda (Par)", vidaUtilKm: 100000, prioridade: "Alta" },
    { id: "p86", nome: "Junta Homocinética", vidaUtilKm: 100000, prioridade: "Alta" }
);
BANCO_PECAS.suspensao.subs["Direção"].push(
    { id: "p87", nome: "Caixa de Direção", vidaUtilKm: 150000, prioridade: "Alta" }
);
BANCO_PECAS.freios.subs["Fluido e Mangueiras"].push(
    { id: "p88", nome: "Pinça de Freio", vidaUtilKm: 150000, prioridade: "Alta" },
    { id: "p89", nome: "Cilindro Mestre de Freio", vidaUtilKm: 150000, prioridade: "Alta" },
    { id: "p90", nome: "Servo-freio (Hidrovácuo)", vidaUtilKm: 150000, prioridade: "Alta" }
);
BANCO_PECAS.motor.subs["Correias"].push(
    { id: "p91", nome: "Catalisador", vidaUtilKm: 150000, prioridade: "Média" },
    { id: "p92", nome: "Silencioso do Escapamento", vidaUtilKm: 0, prioridade: "Média", vidaUtilMeses: 60 }
);

// Descrição e faixa de preço de referência por peça (valores aproximados de
// mercado, só para o usuário ter noção — preço real é o da loja).
const INFO_PECAS = {
    "Retrovisor Externo (Par)": ["Confira lado, se é elétrico e se tem seta embutida.", "R$ 120–700"],
    "Para-choque Dianteiro": ["Peça de lataria/plástico. Confira ano e se vem com furos de sensor.", "R$ 250–1.200"],
    "Para-choque Traseiro": ["Confira ano e furos de sensor de ré.", "R$ 250–1.200"],
    "Grade Dianteira": ["Confira o ano/modelo exato, muda muito entre gerações.", "R$ 120–600"],
    "Maçaneta Externa": ["Confira lado e se é com ou sem furo de chave.", "R$ 60–300"],
    "Palheta Traseira": ["Hatch/SUV. Meça o tamanho da atual.", "R$ 25–70"],
    "Para-brisa": ["Troca exige colagem profissional. Confira se tem sensor de chuva.", "R$ 600–2.500"],
    "Vidro Lateral": ["Confira lado e posição (dianteiro/traseiro).", "R$ 200–800"],
    "Vidro Traseiro (Vigia)": ["Confira se tem desembaçador e antena embutida.", "R$ 400–1.500"],
    "Máquina de Vidro Elétrico": ["Vidro que não sobe/desce. Confira lado e porta.", "R$ 150–600"],
    "Tapetes (Jogo)": ["Confira o formato do assoalho do seu modelo.", "R$ 60–250"],
    "Capas de Banco (Jogo)": ["Confira compatibilidade com airbag lateral, se tiver.", "R$ 150–600"],
    "Capa de Volante": ["Meça o diâmetro do volante.", "R$ 30–120"],
    "Compressor do Ar-condicionado": ["Peça cara; confirme diagnóstico antes de trocar.", "R$ 900–3.000"],
    "Recarga de Gás do Ar-condicionado": ["Se perdeu gás, tem vazamento — recarregar sem consertar volta a falhar.", "R$ 150–400"],
    "Condensador do Ar-condicionado": ["Radiador do ar, na frente do carro. Furo por pedra é comum.", "R$ 400–1.200"],
    "Calotas (Jogo)": ["Confira o aro (13, 14, 15...).", "R$ 60–200"],
    "Parafusos de Roda (Jogo)": ["Confira rosca e comprimento do seu carro.", "R$ 40–150"],
    "Bateria da Chave/Controle": ["Geralmente CR2032. Confira a da sua chave.", "R$ 10–35"],
    "Buzina": ["Confira voltagem e conector.", "R$ 40–150"],
    "Fusíveis e Relés (Kit)": ["Kit de emergência para o porta-luvas.", "R$ 25–80"],
    "Radiador": ["Vazamento ou entupimento causa superaquecimento.", "R$ 350–1.200"],
    "Ventoinha do Radiador": ["Se não arma, o carro ferve no trânsito.", "R$ 250–900"],
    "Mangueiras do Radiador (Jogo)": ["Ressecadas estouram e vazam todo o fluido.", "R$ 120–450"],
    "Reservatório de Expansão": ["Trincado vaza e baixa o nível.", "R$ 80–300"],
    "Junta da Tampa de Válvulas": ["Vazamento de óleo por cima do motor.", "R$ 40–180"],
    "Coxim do Motor": ["Vibração e tranco ao arrancar são sinais.", "R$ 120–500"],
    "Coxim do Câmbio": ["Tranco nas trocas de marcha.", "R$ 100–450"],
    "Bomba de Combustível": ["Falha causa engasgo e carro que não pega.", "R$ 250–900"],
    "Bicos Injetores (Jogo)": ["Entupidos causam falha e consumo alto.", "R$ 400–1.500"],
    "Corpo de Borboleta (TBI)": ["Marcha lenta irregular pode ser sujeira — limpe antes de trocar.", "R$ 350–1.200"],
    "Bandeja de Suspensão (Par)": ["Folga causa barulho e desgaste de pneu.", "R$ 300–900"],
    "Bieletas da Barra Estabilizadora": ["Barulho seco em buraco é sinal clássico.", "R$ 80–300"],
    "Rolamento de Roda (Par)": ["Zumbido que aumenta com a velocidade.", "R$ 200–700"],
    "Junta Homocinética": ["Estalo ao virar o volante todo.", "R$ 200–700"],
    "Caixa de Direção": ["Folga ou vazamento. Confirme diagnóstico.", "R$ 800–3.000"],
    "Pinça de Freio": ["Travada desgasta a pastilha de um lado só.", "R$ 250–900"],
    "Cilindro Mestre de Freio": ["Pedal que afunda devagar é sinal.", "R$ 250–800"],
    "Servo-freio (Hidrovácuo)": ["Pedal duro e pesado.", "R$ 350–1.200"],
    "Catalisador": ["Roubo é comum; falha acende a luz da injeção (P0420).", "R$ 700–3.500"],
    "Silencioso do Escapamento": ["Furo aumenta barulho e pode reprovar em vistoria.", "R$ 250–900"],
    "Farol Dianteiro (Par)": ["Conjunto do farol. Troca por quebra, amarelamento ou entrada de água. Confira o lado e o tipo de lâmpada.", "R$ 250–1.500"],
    "Lanterna Traseira (Par)": ["Conjunto da lanterna traseira. Confira o lado e se é com LED ou lâmpada comum.", "R$ 150–900"],
    "Lâmpadas do Farol (Par)": ["Baixo/alto. Confira o soquete do seu carro (H4, H7, H11...) no manual antes de comprar.", "R$ 30–180"],
    "Lâmpadas da Lanterna/Freio (Par)": ["Dois polos na maioria dos carros. Queimada rende multa e risco de batida traseira.", "R$ 15–60"],
    "Lâmpadas de Seta (Par)": ["Dianteira e traseira, geralmente âmbar. Confira o soquete.", "R$ 15–50"],
    "Lâmpadas de Ré e Placa": ["Pequenas, tipo pingo na maioria. Placa apagada também é multa.", "R$ 10–40"],
    "Farol de Neblina/Milha (Par)": ["Conjunto ou lâmpada, conforme o carro. Nem todo modelo tem de fábrica.", "R$ 120–600"],
    "Scanner OBD2 ELM327 Bluetooth": ["O azulzinho que todo mundo usa. Pluga na tomada OBD2 embaixo do painel e conecta no celular. Prefira Bluetooth 4.0 (BLE), que funciona em Android e iPhone.", "R$ 25–70"],
    "Filtro de Óleo": ["Troca junto com o óleo. Filtro saturado força a bomba e suja o óleo novo.", "R$ 20–60"],
    "Filtro de Ar do Motor": ["Ar limpo para a mistura. Sujo aumenta consumo e perde força.", "R$ 30–90"],
    "Filtro de Combustível": ["Protege bicos e bomba. Entupido causa falha e perda de potência.", "R$ 25–80"],
    "Filtro de Cabine (Ar Cond.)": ["Ar do interior. Vencido dá mau cheiro e embaça o vidro.", "R$ 30–90"],
    "Palhetas do Limpador (Par)": ["Visibilidade na chuva. Ressecadas riscam o vidro e não limpam.", "R$ 40–120"],
    "Fluido de Arrefecimento": ["Evita superaquecimento e corrosão do radiador. Confira a cor/tipo do manual.", "R$ 60–180"],
    "Fluido de Freio DOT4": ["Absorve umidade com o tempo e perde eficiência. Troca por prazo, não só km.", "R$ 40–100"],
    "Fluido de Direção Hidráulica": ["Direção pesada ou ruído ao esterçar são sinais de troca.", "R$ 50–140"],
    "Óleo de Transmissão": ["Câmbio manual e automático têm óleos diferentes — confira o manual.", "R$ 120–450"],
    "Jogo de Velas de Ignição": ["Faísca da combustão. Gastas causam falha, consumo alto e luz da injeção.", "R$ 80–350"],
    "Cabos de Vela (Jogo)": ["Levam a faísca às velas. Ressecados vazam corrente e falham na chuva.", "R$ 70–220"],
    "Bobina de Ignição": ["Gera a alta tensão das velas. Falha causa engasgo e código P030x.", "R$ 150–600"],
    "Sensor CKP (Câmbio)": ["Lê a rotação do virabrequim. Falha pode impedir a partida.", "R$ 90–300"],
    "Sensor MAP": ["Mede pressão do coletor para dosar combustível.", "R$ 100–350"],
    "Sensor MAF / Fluxo de Ar": ["Mede o ar admitido. Sujo desregula a mistura e o consumo.", "R$ 200–700"],
    "Pastilha de Freio Dianteira": ["Item de segurança. Chiado e pedal baixo são sinais de troca.", "R$ 90–350"],
    "Pastilha de Freio Traseira": ["Só em carros com disco atrás.", "R$ 80–300"],
    "Sapata de Freio Traseira (Lona)": ["Freio traseiro a tambor, comum em carro popular. Dura mais que pastilha.", "R$ 60–200"],
    "Disco de Freio Dianteiro (Par)": ["Troca em par, junto com pastilhas novas. Tem variação sólido/ventilado.", "R$ 250–700"],
    "Disco de Freio Traseiro (Par)": ["Só em carros com disco atrás. Confira antes de comprar.", "R$ 200–600"],
    "Mangueira de Freio": ["Flexível que leva pressão à pinça. Rachada é risco de perder o freio.", "R$ 40–130"],
    "Óleo de Motor (viscosidade do manual)": ["Use a viscosidade e norma do manual do seu carro — não chute.", "R$ 120–350"],
    "Vedação de Tela do Óleo": ["Vazamento pelo cárter baixa o nível e pode fundir o motor.", "R$ 30–120"],
    "Retentor do Virabrequim": ["Vazamento atrás da polia/correia. Troca exige desmontagem.", "R$ 40–150"],
    "Kit Correia Dentada e Tensor": ["Se arrebentar, pode entortar válvulas. Troque kit completo no prazo.", "R$ 250–800"],
    "Correia Alternador / Acessórios": ["Move alternador, direção e ar. Rachada pode arrebentar e parar o carro.", "R$ 60–220"],
    "Termostato do Motor": ["Controla a temperatura. Travado superaquece ou roda frio demais.", "R$ 60–250"],
    "Bomba de Água / Radiador": ["Circula o arrefecimento. Vazamento ou ruído pedem troca imediata.", "R$ 180–600"],
    "Amortecedor Dianteiro (Par)": ["Estabilidade e frenagem. Troca em par, com batentes e coxins.", "R$ 450–1.400"],
    "Amortecedor Traseiro (Par)": ["Troca em par. Carro balançando atrás é sinal clássico.", "R$ 350–1.100"],
    "Mola Dianteira (Par)": ["Altura e conforto. Quebrada derruba um lado do carro.", "R$ 250–700"],
    "Bucha de Balança": ["Folga causa ruído em buraco e desgaste irregular do pneu.", "R$ 50–200"],
    "Pivô de Direção": ["Liga bandeja e manga de eixo. Folga é risco de segurança.", "R$ 70–280"],
    "Terminal de Direção": ["Folga deixa a direção imprecisa e come o pneu.", "R$ 60–240"],
    "Kit de Embreagem (Disco + Mola + Rolamento)": ["Pedal pesado, patinando ou trepidando são sinais. Troque o kit todo.", "R$ 600–1.800"],
    "Pneus (Jogo)": ["Confira medida, índice de carga/velocidade no flanco do pneu atual.", "R$ 1.200–3.500"],
    "Alinhamento e Balanceamento": ["Serviço, não peça. Faça a cada troca de pneu ou impacto forte.", "R$ 80–250"],
    "Bateria Automotiva": ["Amperagem e lado do polo variam por versão — confira a atual.", "R$ 350–900"],
    "Alternador": ["Carrega a bateria. Luz da bateria acesa andando é sinal de falha.", "R$ 500–1.600"],
    "Motor de Partida (Arranque)": ["Gira o motor na partida. Clique sem girar pode ser ele ou a bateria.", "R$ 400–1.200"],
    "Sensor de Temperatura (ECT)": ["Informa a temperatura à injeção. Falha desregula partida e ventoinha.", "R$ 60–220"],
    "Sensor O₂ (Sonda Lambda)": ["Mede oxigênio do escape. Falha aumenta consumo e acende a injeção.", "R$ 180–600"],
    "Farol Dianteiro (Par)": ["Lente opaca reduz a luz. Confirme lado e tipo de lâmpada.", "R$ 400–1.800"],
    "Lâmpadas do Farol (Par)": ["Confira o encaixe (H4, H7, HB3...) no manual ou na lâmpada atual.", "R$ 40–200"]
};

const DIAGNOSTICO_PECAS = {
    "P0300": [
        { nome: "Jogo de Velas de Ignição", motivo: "Código OBD2 P0300 (Falha de Ignição)", prioridade: "Crítica" },
        { nome: "Bobina de Ignição", motivo: "Código OBD2 P0300 (Falha de Ignição)", prioridade: "Crítica" }
    ]
};

function alternarSubAbaPecas(aba) {
    const btnCatalogo = document.getElementById('btn-sub-catalogo');
    const btnSacola = document.getElementById('btn-sub-sacola');
    const containerCatalogo = document.getElementById('catalogo-container');
    const containerSacola = document.getElementById('sacola-container');
    if (btnCatalogo) btnCatalogo.classList.toggle('active', aba === 'catalogo');
    if (btnSacola) btnSacola.classList.toggle('active', aba === 'sacola');
    if (containerCatalogo) { containerCatalogo.classList.toggle('hidden', aba !== 'catalogo'); containerCatalogo.style.display = aba === 'catalogo' ? 'grid' : 'none'; }
    if (containerSacola) { containerSacola.classList.toggle('hidden', aba !== 'sacola'); containerSacola.style.display = aba === 'sacola' ? 'block' : 'none'; }
    if (aba === 'catalogo') renderizarCatalogoInteligente();
    else renderizarPlanoNecessidades();
    const qtdEl = document.getElementById('precisa-trocar-qtd');
    if (qtdEl) qtdEl.textContent = listaNecessidades.length ? `(${listaNecessidades.length})` : '';
}

let buscaCatalogo = '';
let subCategoriaAtual = '';

function mudarCategoriaCatalogo(categoria) {
    categoriaAtualCatalogo = categoria;
    subCategoriaAtual = '';
    buscaCatalogo = '';
    renderizarCatalogoInteligente();
}

function mudarSubCategoria(sub) {
    subCategoriaAtual = sub;
    renderizarCatalogoInteligente();
}


// Nome canonico: manutencao e catalogo usam nomes diferentes para a mesma
// peca ("Oleo do Motor com Filtro" x "Filtro de Oleo"). Sem isto, o
// historico nao casa e a peca aparece "sem historico".
const ALIASES_PECA = {
    'filtro de oleo': ['oleo do motor com filtro', 'oleo de motor', 'oleo do motor', 'troca de oleo', 'oleo e filtro', 'oleo + filtro'],
    'oleo de motor (viscosidade do manual)': ['oleo do motor com filtro', 'oleo do motor', 'oleo de motor', 'troca de oleo', 'oleo e filtro', 'oleo + filtro'],
    'filtro de cabine (ar cond.)': ['filtro de cabine (ar-condicionado)', 'filtro de cabine'],
    'fluido de freio dot4': ['fluido de freio'],
    'disco de freio dianteiro (par)': ['disco de freio (par)', 'disco de freio'],
    'kit correia dentada e tensor': ['correia dentada', 'tensor da correia'],
    'bomba de agua / radiador': ["bomba d'agua", 'bomba dagua', 'bomba de agua'],
    'amortecedor dianteiro (par)': ['amortecedores', 'amortecedor'],
    'amortecedor traseiro (par)': ['amortecedores', 'amortecedor'],
    'bateria automotiva': ['bateria']
};
function _normNomePeca(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
function mapaUltimaManutencao() {
    const mapa = {};
    const registrar = (nome, km) => { if (nome && km) mapa[nome] = Math.max(mapa[nome] || 0, km); };
    if (typeof registrosManutencao !== 'undefined') {
        registrosManutencao.forEach(r => {
            if (!r.item || !r.km) return;
            registrar(r.item, r.km);
            const norm = _normNomePeca(r.item);
            Object.entries(ALIASES_PECA).forEach(([peca, aliases]) => {
                if (norm === peca || aliases.includes(norm)) {
                    // registra sob todos os nomes conhecidos da mesma peca
                    Object.values(BANCO_PECAS).forEach(cat => Object.values(cat.subs).flat().forEach(p => {
                        if (_normNomePeca(p.nome) === peca) registrar(p.nome, r.km);
                    }));
                    registrar(r.item, r.km);
                }
            });
            // Casamento parcial seguro: registro contem o nome da peca ou vice-versa
            Object.values(BANCO_PECAS).forEach(cat => Object.values(cat.subs).flat().forEach(p => {
                const np = _normNomePeca(p.nome);
                if (np.length > 6 && (norm.includes(np) || np.includes(norm))) registrar(p.nome, r.km);
            }));
        });
    }
    return mapa;
}


// Data da última manutenção por peça (para item que vence só por meses).
function mapaUltimaManutencaoData() {
    const mapa = {};
    const registrar = (nome, data) => {
        if (!nome || !data) return;
        if (!mapa[nome] || new Date(data) > new Date(mapa[nome])) mapa[nome] = data;
    };
    if (typeof registrosManutencao !== 'undefined') {
        registrosManutencao.forEach(r => {
            if (!r.item || !r.data) return;
            registrar(r.item, r.data);
            const norm = _normNomePeca(r.item);
            Object.entries(ALIASES_PECA).forEach(([peca, aliases]) => {
                if (norm === peca || aliases.includes(norm)) {
                    Object.values(BANCO_PECAS).forEach(cat => Object.values(cat.subs).flat().forEach(p => {
                        if (_normNomePeca(p.nome) === peca) registrar(p.nome, r.data);
                    }));
                }
            });
            Object.values(BANCO_PECAS).forEach(cat => Object.values(cat.subs).flat().forEach(p => {
                const np = _normNomePeca(p.nome);
                if (np.length > 6 && (norm.includes(np) || np.includes(norm))) registrar(p.nome, r.data);
            }));
        });
    }
    return mapa;
}

// Vida útil por TIPO da peça instalada (o prazo muda com o tipo).
const TIPOS_PECA = {
    'Jogo de Velas de Ignição': [
        ['comum', 'Vela comum (cobre/nickel)', 30000],
        ['platina', 'Vela de platina', 60000],
        ['iridium', 'Vela de iridium', 80000]
    ],
    'Óleo de Motor (viscosidade do manual)': [
        ['mineral', 'Óleo mineral', 5000],
        ['semissintetico', 'Óleo semissintético', 7500],
        ['sintetico', 'Óleo sintético', 10000]
    ],
    'Pastilha de Freio Dianteira': [
        ['comum', 'Pastilha comum', 30000],
        ['ceramica', 'Pastilha cerâmica', 45000]
    ]
};
function tipoPecaInstalado(nome) {
    try { return localStorage.getItem(chaveV('tipo_peca_' + nome)) || ''; } catch (e) { return ''; }
}
function definirTipoPeca(nome, tipo) {
    try { localStorage.setItem(chaveV('tipo_peca_' + nome), tipo); } catch (e) {}
    renderizarCatalogoInteligente();
}
function vidaUtilEfetiva(peca) {
    // 1) plano do fabricante para o modelo; 2) tipo da peça; 3) padrão
    if (typeof planoFabricanteKm === 'function' && typeof getVeiculoAtivo === 'function') {
        const doPlano = planoFabricanteKm(getVeiculoAtivo(), peca.nome);
        if (doPlano) return doPlano;
    }
    const tipos = TIPOS_PECA[peca.nome];
    if (tipos) {
        const escolhido = tipos.find(x => x[0] === tipoPecaInstalado(peca.nome));
        if (escolhido) return escolhido[2];
    }
    return peca.vidaUtilKm;
}

function calcularStatusPeca(peca, kmAtual, kmLastMaintenance, dataLastMaintenance, hoje) {
    peca = Object.assign({}, peca, { vidaUtilKm: vidaUtilEfetiva(peca) });
    const temKm = peca.vidaUtilKm > 0 && kmLastMaintenance && (peca.nome in kmLastMaintenance);
    const dataTroca = dataLastMaintenance ? dataLastMaintenance[peca.nome] : null;
    const temTempo = peca.vidaUtilMeses > 0 && !!dataTroca;
    // Sem registro NÃO é "vencida desde 0 km" nem "100%": é desconhecido.
    if (!temKm && !temTempo) {
        return { pct: null, kmRestante: null, mesesRestante: null, vencida: false, proxima: false, semHistorico: true };
    }
    let pct = 100, kmRestante = null, mesesRestante = null, vencida = false, proxima = false;
    if (temKm) {
        kmRestante = peca.vidaUtilKm - (kmAtual - (kmLastMaintenance[peca.nome] || 0));
        pct = Math.min(pct, Math.max(0, Math.min(100, (kmRestante / peca.vidaUtilKm) * 100)));
        if (kmRestante <= 0) vencida = true;
        else if (kmRestante <= 3000) proxima = true;
    }
    if (temTempo) {
        // Item só-meses (sem km) vence por tempo; com os dois, o que
        // vencer primeiro. Próxima = <=20% restante (mesmo limiar dos
        // alertas de manutenção).
        const mesesDesde = ((hoje ? new Date(hoje) : new Date()) - new Date(dataTroca)) / (1000 * 60 * 60 * 24 * 30.44);
        mesesRestante = peca.vidaUtilMeses - mesesDesde;
        const pctTempo = Math.max(0, Math.min(100, (mesesRestante / peca.vidaUtilMeses) * 100));
        pct = Math.min(pct, pctTempo);
        if (mesesRestante <= 0) vencida = true;
        else if (pctTempo <= 20) proxima = true;
    }
    return { pct, kmRestante, mesesRestante, vencida, proxima, semHistorico: false };
}


// Sistema de freio traseiro por modelo (base conferida dez/2026).
// 'tambor': sem pastilha/disco atras, usa sapata. 'disco': pastilha atras.
const FREIO_TRASEIRO_MODELO = [
    // Disco traseiro confirmado: Toro, Tracker e Montana (geração atual)
    // e Duster 4x4 — não são tambor.
    [/toro|tracker|montana/i, 'disco'],
    [/duster.*4x4|4x4.*duster/i, 'disco'],
    [/gol|voyage|saveiro|onix|hb20|argo|cronos|mobi|uno|kwid|sandero|logan|strada|pulse|fastback|kicks|l200|triton|\bka\b|prisma|etios|yaris|march|versa|fox|spin|cobalt|city|fit|duster|s10|amarok|jimny|208|c3|cactus|captur|oroch|fiorino/i, 'tambor'],
    [/hilux/i, 'tambor'],
    [/corolla|civic|renegade|compass|t-?cross|nivus|hr-?v|sw4|eclipse|outlander|forester|crosstrek|\bxv\b|taos|tiguan|territory|dolphin|song|haval|tiggo|cerato|sportage|tucson|asx|pajero/i, 'disco'],
    [/ranger|frontier/i, null],
    [/creta/i, null],
    [/polo|virtus/i, null] // varia por versao: TSI disco, aspirado tambor
];
function sistemaFreioTraseiro() {
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    if (!v) return null;
    const salvo = localStorage.getItem(chaveV('freio_traseiro'));
    if (salvo) return salvo;
    const nome = ((v.marca || '') + ' ' + (v.modelo || '') + ' ' + (v.motor || ''));
    for (const [re, sis] of FREIO_TRASEIRO_MODELO) if (re.test(nome)) return sis;
    return null;
}
function definirFreioTraseiro(sis) {
    localStorage.setItem(chaveV('freio_traseiro'), sis);
    renderizarCatalogoInteligente();
}

function renderizarCatalogoInteligente() {
    const container = document.getElementById('catalogo-container');
    if (!container) return;
    
    const v = getVeiculoAtivo();
    const marca = v ? (v.marca || "") : "";
    const modelo = v ? (v.modelo || "") : "";
    const categoria = (typeof categoriaAtualCatalogo !== 'undefined') ? categoriaAtualCatalogo : 'filtros';
    const kmAtual = getKmAtual();
    
    const catData = BANCO_PECAS[categoria];
    if (!catData) return;
    const subKeys = Object.keys(catData.subs);
    const subAtiva = subCategoriaAtual || subKeys[0];

    const kmLastMaintenance = mapaUltimaManutencao();
    const dataLastMaintenance = mapaUltimaManutencaoData();

    let html = (typeof blocoManualHtml === 'function') ? blocoManualHtml(v) : '';
    html += `
        <div style="font-size:11px; color:#94a3b8; margin-bottom:5px; text-transform:uppercase;">
            ${marca ? 'PEÇAS COMPATÍVEIS' : 'CATÁLOGO DE PEÇAS — cadastre seu carro no Perfil para ver as certas'}${marca ? `: <strong style="color:var(--accent);">${escapeHtml(marca)} ${escapeHtml(modelo)}</strong>` : ''}
        </div>
        <div style="display:flex; gap:6px; margin-bottom:12px; overflow-x:auto; padding-bottom:8px; flex-wrap:nowrap;">
            ${Object.entries(BANCO_PECAS).map(([key, cat]) => `<button class="tab-btn ${categoria === key ? 'active' : ''}" onclick="mudarCategoriaCatalogo('${key}')" style="font-size:11px; padding:6px 10px; min-width:70px; white-space:nowrap;">${cat.label}</button>`).join('')}
        </div>
    `;

    const subCounts = {};
    subKeys.forEach(sk => {
        const pecasSub = catData.subs[sk];
        let count = 0;
        pecasSub.forEach(p => {
            const s = calcularStatusPeca(p, kmAtual, kmLastMaintenance, dataLastMaintenance);
            if (s.vencida || s.proxima) count++;
        });
        subCounts[sk] = count;
    });

    html += `<div style="display:flex; gap:6px; margin-bottom:14px; overflow-x:auto; padding-bottom:6px; flex-wrap:nowrap;">`;
    subKeys.forEach(sk => {
        const cnt = subCounts[sk];
        const isActive = subAtiva === sk;
        html += `<button class="tab-btn ${isActive ? 'active' : ''}" onclick="mudarSubCategoria('${sk}')" style="font-size:11px; padding:6px 10px; white-space:nowrap; display:flex; align-items:center; gap:4px;">
            ${sk}${cnt > 0 ? `<span style="background:${cnt > 2 ? 'var(--danger)' : 'var(--warning)'}; color:#000; font-size:10px; font-weight:900; padding:1px 5px; border-radius:8px; min-width:14px; text-align:center;">${cnt}</span>` : ''}
        </button>`;
    });
    html += `</div>`;

    let pecasFiltradas = catData.subs[subAtiva] || [];
    const freioTras = sistemaFreioTraseiro();
    if (freioTras === 'tambor') pecasFiltradas = pecasFiltradas.filter(p => !/Pastilha de Freio Traseira|Disco de Freio Traseiro/.test(p.nome));
    if (freioTras === 'disco') pecasFiltradas = pecasFiltradas.filter(p => !/Sapata de Freio/.test(p.nome));

    if (pecasFiltradas.length === 0) {
        html += `<div style="text-align:center; padding:30px; color:#94a3b8; font-size:12px;">Nenhuma peça nesta categoria.</div>`;
        container.innerHTML = html;
        return;
    }

    pecasFiltradas.forEach(peca => {
        const status = calcularStatusPeca(peca, kmAtual, kmLastMaintenance, dataLastMaintenance);
        const jaNaLista = listaNecessidades.some(n => n.nome === peca.nome);
        
        let corBorda = 'rgba(255,255,255,0.05)';
        let badgeUrgencia = '';
        if (status.vencida) {
            corBorda = 'var(--danger)';
            badgeUrgencia = '<span style="background:var(--danger); color:#fff; font-size:10px; font-weight:900; padding:2px 5px; border-radius:3px; margin-left:6px;">TROCAR</span>';
        } else if (status.proxima) {
            corBorda = 'var(--warning)';
            badgeUrgencia = '<span style="background:var(--warning); color:#000; font-size:10px; font-weight:900; padding:2px 5px; border-radius:3px; margin-left:6px;">PRÓXIMO</span>';
        }

        const urlML = (typeof linkAfiliado === 'function') ? linkAfiliado(peca.nome, 'mercadoLivre') : '#';
        const kmLabel = status.semHistorico ? 'Sem histórico registrado — registre a última troca para acompanhar'
            : status.vencida ? 'Troca vencida!'
            : (status.kmRestante !== null && status.kmRestante !== undefined) ? `Trocar em ~${Math.round(status.kmRestante).toLocaleString('pt-BR')} km`
            : (status.mesesRestante !== null && status.mesesRestante !== undefined) ? `Trocar em ~${Math.max(0, Math.ceil(status.mesesRestante))} ${Math.ceil(status.mesesRestante) === 1 ? 'mês' : 'meses'}`
            : (peca.vidaUtilMeses ? `Vida útil: ${peca.vidaUtilMeses} meses` : '');

        html += `
            <div class="glass-card" style="display:flex; justify-content:space-between; align-items:center; padding:14px; margin-bottom:10px; border-left:3px solid ${corBorda};">
                <div style="flex:1; padding-right:10px;">
                    <div style="display:flex; align-items:center; flex-wrap:wrap;">
                        <span style="font-size:11px; color:var(--accent); text-transform:uppercase;">Vida útil: ${peca.vidaUtilKm > 0 ? peca.vidaUtilKm.toLocaleString() + ' km' : (peca.vidaUtilMeses ? peca.vidaUtilMeses + ' meses' : '--')}</span>
                        ${badgeUrgencia}
                    </div>
                    <strong style="font-size:13px; color:#fff;">${escapeHtml(peca.nome)}</strong>
                    <span style="display:block; font-size:10px; color:${status.vencida ? 'var(--danger)' : status.proxima ? 'var(--warning)' : '#94a3b8'}; margin-top:2px;">${kmLabel}</span>
                    ${(typeof INFO_PECAS !== 'undefined' && INFO_PECAS[peca.nome]) ? `<span style="display:block; font-size:10px; color:#94a3b8; margin-top:4px; line-height:1.4;">${escapeHtml(INFO_PECAS[peca.nome][0])}</span><span style="display:block; font-size:10px; color:var(--success); margin-top:2px;">Referência: ${escapeHtml(INFO_PECAS[peca.nome][1])}</span>` : ''}
                    ${(typeof botoesAfiliadosHtml === 'function') ? botoesAfiliadosHtml(peca.nome, true) : ''}
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                    <button class="btn-main" data-peca="${escapeHtml(peca.nome)}" data-prioridade="${escapeHtml(peca.prioridade || 'Média')}" ${jaNaLista ? 'disabled aria-label="' + escapeHtml(peca.nome) + ' já está na Sacola" style="width:44px;height:44px;padding:0;font-size:14px;background:rgba(34,197,94,0.1);color:var(--success);border:1px solid var(--success);opacity:0.5;cursor:default;"' : 'aria-label="Adicionar ' + escapeHtml(peca.nome) + ' à Sacola" style="width:44px;height:44px;padding:0;font-size:14px;background:rgba(0,242,255,0.1);color:var(--accent);border:1px solid var(--accent);" onclick="adicionarPecaComPreco(this.dataset.peca, this.dataset.prioridade)"'}>
                        ${jaNaLista ? '<i class="fas fa-check"></i>' : '+'}
                    </button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function adicionarPecaComPreco(nome, prioridade) {
    // O + manda direto para a Sacola, sem pedir preco.
    if (listaNecessidades.some(item => item.nome === nome)) return;
    listaNecessidades.push({ nome, motivo: 'Seleção Manual', preco: 0, prioridade, vidaUtilPct: 85 });
    localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
    showToast(`${nome} adicionado à Sacola!`, "success");
    renderizarCatalogoInteligente();
    if (!document.getElementById('sacola-container').classList.contains('hidden')) renderizarPlanoNecessidades();
}

function adicionarAosNecessarios(nome, motivo, preco = 0, prioridade = "Média", vidaUtilPct = 90) {
    if (listaNecessidades.some(item => item.nome === nome)) return;
    listaNecessidades.push({ nome, motivo, preco, prioridade, vidaUtilPct });
    localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
    showToast(`${nome} adicionado à Sacola!`, "success");
    if (!document.getElementById('sacola-container').classList.contains('hidden')) renderizarPlanoNecessidades();
}

// Retorna cores baseadas na criticidade e proximidade da troca
function obterCorPrioridade(prioridade) {
    if (prioridade === "Crítica") return "var(--danger)";
    if (prioridade === "Alta") return "var(--warning)";
    return "var(--success)";
}

// Renderiza o Plano de Aquisição com barras de progresso e criticidade
function renderizarPlanoNecessidades() {
    const qtdEl = document.getElementById('precisa-trocar-qtd');
    if (qtdEl) qtdEl.textContent = listaNecessidades.length ? `(${listaNecessidades.length})` : '';
    const container = document.getElementById('sacola-container');
    if (!container) return;
    
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
            <div style="font-size:12px; font-weight:800; color:var(--accent); text-transform:uppercase;">Sacola de compras</div>
            <button class="btn-main" style="font-size:10px; padding:6px 12px;" onclick="adicionarPecaCustom()"><i class="fas fa-plus"></i> Adicionar Peça</button>
        </div>
    `;

    if (listaNecessidades.length === 0) {
        container.innerHTML += '<div style="text-align:center; padding:30px; color:#94a3b8; font-size:12px;">Sacola vazia.<br>Itens vencidos ou abaixo de 20% entram aqui sozinhos.</div>';
        return;
    }

    let totalEstimado = 0;
    listaNecessidades.sort((a, b) => {
        const ordem = { "Crítica": 0, "Alta": 1, "Média": 2, "Baixa": 3 };
        return (ordem[a.prioridade] ?? 2) - (ordem[b.prioridade] ?? 2);
    });

    listaNecessidades.forEach((item, index) => {
        totalEstimado += (Number.isFinite(Number(item.preco)) ? Number(item.preco) : 0);
        const corAlerta = obterCorPrioridade(item.prioridade);
        
        container.innerHTML += `
            <div class="glass-card" style="border-left: 4px solid ${corAlerta}; padding: 14px; margin-bottom: 10px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
                    <div>
                        <span style="background: ${corAlerta}; color: #000; font-size: 10px; font-weight: 900; padding: 2px 6px; border-radius: 3px; text-transform: uppercase;">${escapeHtml(item.prioridade)}</span>
                        <strong style="font-size: 14px; color: #fff; display: block; margin-top: 4px;">${escapeHtml(item.nome)}</strong>
                        <span style="font-size: 10px; color: #94a3b8; display: block; margin-top: 2px;">${escapeHtml(item.motivo)}</span>
                    </div>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:12px;" onclick="editarPrecoPeca(${index})" title="Editar preço" aria-label="Editar preço"><i class="fas fa-tag"></i></button>
                        <button class="icon-btn" style="background:none; border:none; color:#94a3b8; cursor:pointer;" onclick="removerDosNecessarios(${index})" aria-label="Remover da Sacola"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                    <span style="font-size:11px; color:#94a3b8;">Vida útil restante:</span>
                    <span style="font-size:10px; color:${Number(item.vidaUtilPct) <= 20 ? 'var(--danger)' : corAlerta}; font-weight:bold;">${item.vidaUtilPct === null || item.vidaUtilPct === undefined ? 'não é desgaste — é falha detectada' : Math.min(100, Math.max(0, Number(item.vidaUtilPct))) + '%'}</span>
                </div>
                <div style="width:100%; background:#1e293b; height:6px; border-radius:3px; overflow:hidden; margin-top:4px;">
                    <div style="width:${Number.isFinite(Number(item.vidaUtilPct)) ? Math.min(100, Math.max(0, Number(item.vidaUtilPct))) : 0}%; background:${Number(item.vidaUtilPct) <= 20 ? 'var(--danger)' : corAlerta}; height:100%;"></div>
                </div>
                ${Number(item.preco) > 0 ? `<div style="font-size:11px; color:var(--success); margin-top:6px; font-weight:700;">R$ ${Number(item.preco).toFixed(2).replace('.', ',')}</div>` : `<div style="font-size:10px; color:#94a3b8; margin-top:6px; cursor:pointer;" onclick="editarPrecoPeca(${index})">+ Adicionar preço</div>`}
                ${(typeof botoesAfiliadosHtml === 'function') ? botoesAfiliadosHtml(item.nome, true) : ''}
            </div>
        `;
    });

    if (totalEstimado > 0) {
        container.innerHTML += `
            <div class="glass-card" style="background:rgba(0,255,170,0.02); border-color:rgba(0,255,170,0.1); margin-top:15px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:11px; text-transform:uppercase; color:#94a3b8;">Orçamento Estimado:</span>
                    <strong style="font-size:1.3rem; color:var(--success);">R$ ${totalEstimado.toFixed(2)}</strong>
                </div>
            </div>
        `;
    }
}

function adicionarPecaCustom() {
    abrirFormularioModal({
        titulo: 'Adicionar peça à Sacola',
        campos: [
            { id: 'nome', rotulo: 'Nome da peça', valor: '' },
            { id: 'motivo', rotulo: 'Motivo / observação', valor: 'Necessidade manual' },
            { id: 'preco', rotulo: 'Preço estimado (R$)', valor: '', tipo: 'numero' },
            { id: 'prioridade', rotulo: 'Prioridade', valor: 'Média', opcoes: ['Crítica', 'Alta', 'Média', 'Baixa'] }
        ],
        textoSalvar: 'Adicionar',
        aoSalvar: (v) => {
            if (!v.nome.trim()) { showToast('Informe o nome da peça.', 'warning'); return false; }
            const preco = Math.max(0, parseMoedaBR(v.preco) || 0);
            adicionarAosNecessarios(v.nome.trim(), v.motivo || 'Necessidade manual', preco, v.prioridade || 'Média', 85);
            renderizarPlanoNecessidades();
        }
    });
}

function editarPrecoPeca(index) {
    if (!listaNecessidades[index]) return;
    const atual = listaNecessidades[index].preco || 0;
    abrirFormularioModal({
        titulo: 'Preço de ' + listaNecessidades[index].nome,
        campos: [{ id: 'preco', rotulo: 'Preço (R$)', valor: atual > 0 ? atual.toFixed(2).replace('.', ',') : '', tipo: 'numero' }],
        aoSalvar: (v) => {
            listaNecessidades[index].preco = Math.max(0, parseMoedaBR(v.preco) || 0);
            localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
            showToast("Preço atualizado!", "success");
            renderizarPlanoNecessidades();
        }
    });
}

function removerDosNecessarios(index) {
    listaNecessidades.splice(index, 1);
    localStorage.setItem(chaveV("lista_necessidades"), JSON.stringify(listaNecessidades));
    renderizarPlanoNecessidades();
}

function verificarPecasVencidas() {
    const kmAtual = getKmAtual();
    const kmLastMaintenance = mapaUltimaManutencao();
    const vencidas = [];
    const proximas = [];
    Object.values(BANCO_PECAS).forEach(cat => {
        Object.values(cat.subs).flat().forEach(peca => {
            const s = calcularStatusPeca(peca, kmAtual, kmLastMaintenance);
            if (s.vencida) vencidas.push(peca.nome);
            else if (s.proxima) proximas.push(`${peca.nome} (${s.kmRestante.toLocaleString()} km)`);
        });
    });
    if (vencidas.length > 0) {
        setTimeout(() => showToast(`⚠️ ${vencidas.length} peça(s) com troca atrasada: ${vencidas.slice(0, 3).join(', ')}${vencidas.length > 3 ? '...' : ''}`, "warning"), 3000);
    } else if (proximas.length > 0) {
        setTimeout(() => showToast(`🔧 Próximas de vencer: ${proximas.slice(0, 2).join(', ')}`, "info"), 3000);
    }
}


// Força o carregamento inicial das peças e filtros assim que o app abre
setTimeout(() => {
    if (typeof alternarSubAbaPecas === "function") {
        alternarSubAbaPecas('catalogo');
    }
    if (typeof verificarPecasVencidas === "function") {
        verificarPecasVencidas();
    }
}, 500);

// --- MAPA ---
let mapa = null;
let mapaMarkers = [];
let mapaInicializado = false;

// O Leaflet vem de CDN com `defer`: se a 1ª visita for offline (ou o unpkg
// cair), `L` não existe e o módulo inteiro lançaria ReferenceError. Aqui
// degradamos com um aviso em vez de quebrar a navegação.
let mapaIndisponivelAvisado = false;

function inicializarMapa() {
    if (mapaInicializado) return;
    const container = document.getElementById('mapa-container');
    if (!container) return;

    if (typeof L === 'undefined' || typeof L.map !== 'function') {
        if (!mapaIndisponivelAvisado) {
            mapaIndisponivelAvisado = true;
            showToast('Mapa indisponível: o Leaflet não foi carregado (sem internet na primeira visita).', 'warning');
        }
        return;
    }

    mapa = L.map('mapa-container', {
        zoomControl: false,
        attributionControl: true
    }).setView([-23.55, -46.63], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    }).addTo(mapa);

    L.control.zoom({ position: 'topright' }).addTo(mapa);
    mapaInicializado = true;
    renderizarMapaAbastecimentos();
}

// `semEnquadrar`: redesenha só os marcadores/popups (ex.: depois que os
// postos próximos carregam e um "Posto não informado" ganha nome), sem
// roubar o zoom que o usuário está vendo.
function renderizarMapaAbastecimentos(semEnquadrar) {
    if (!mapa) return;

    mapaMarkers.forEach(m => mapa.removeLayer(m));
    mapaMarkers = [];

    const comGeo = (typeof abastecimentos !== 'undefined') ? abastecimentos.filter(a => a.geo && a.geo.lat) : [];

    if (comGeo.length === 0) {
        document.getElementById('mapa-info').innerHTML = `
            <div style="text-align:center; padding:20px; color:#94a3b8;">
                <i class="fas fa-map-marker-alt" style="font-size:2rem; opacity:0.3; margin-bottom:8px;"></i>
                <p style="font-size:11px;">Nenhum abastecimento com localização registrado.</p>
                <p style="font-size:11px;">A geolocalização é capturada automaticamente a cada abastecimento.</p>
            </div>`;
        return;
    }

    const bounds = [];
    comGeo.forEach((a, i) => {
        // Sem nome registrado: se um posto confirmado (ANP/OSM) estiver a
        // até 300 m do ponto, o popup usa o nome dele em vez de
        // "Posto não informado" (o registro do usuário não é alterado).
        const nomeResolvido = a.posto || (typeof nomePostoConfirmadoPerto === 'function'
            ? nomePostoConfirmadoPerto(a.geo.lat, a.geo.lng) : '');
        const cor = nomeResolvido ? 'var(--accent)' : '#ff9800';
        const icon = L.divIcon({
            className: '',
            html: `<div style="background:${cor}; width:24px; height:24px; border-radius:50%; border:2px solid #fff; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.3);">
                <i class="fas fa-gas-pump" style="color:#000; font-size:10px;"></i>
            </div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });

        const marker = L.marker([a.geo.lat, a.geo.lng], { icon }).addTo(mapa);
        const data = new Date(a.data).toLocaleDateString('pt-BR');
        const popup = `
            <div style="font-family:sans-serif; min-width:150px;">
                <div style="font-weight:700; font-size:13px; margin-bottom:4px;">${escapeHtml(nomeResolvido) || 'Posto não informado'}</div>
                ${!a.posto && nomeResolvido ? '<div style="font-size:10px; color:#595959;">Posto identificado pelo mapa/registro ANP perto deste ponto.</div>' : ''}
                ${typeof abastecimentoPrecisaConfirmarPosto === 'function' && abastecimentoPrecisaConfirmarPosto(a) ? `<div style="margin-top:6px;"><button onclick="promptEditarAbastecimento(${(typeof abastecimentos !== 'undefined' ? abastecimentos.indexOf(a) : -1)})" style="background:#fff7e0; border:1px solid #d97706; color:#92400e; border-radius:999px; padding:3px 12px; font-size:11px; font-weight:700; cursor:pointer;">Confirmar posto</button></div>` : ''}
                <div style="font-size:11px; color:#595959;">${data} — ${Number.isFinite(Number(a.litros)) ? Number(a.litros) : '--'}L</div>
                ${Number(a.custoTotal) > 0 ? `<div style="font-size:11px; color:#595959;">R$ ${Number(a.custoTotal).toFixed(2).replace('.', ',')}</div>` : ''}
                <div style="font-size:10px; color:#595959; margin-top:4px;">${Number.isFinite(Number(a.km)) ? Number(a.km).toLocaleString('pt-BR') : '--'} km</div>
            </div>`;
        marker.bindPopup(popup);
        mapaMarkers.push(marker);
        bounds.push([a.geo.lat, a.geo.lng]);
    });

    if (bounds.length > 0 && !semEnquadrar) {
        mapa.fitBounds(bounds, { padding: [40, 40] });
    }

    document.getElementById('mapa-info').innerHTML = `
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <div style="flex:1; min-width:100px; background:rgba(255,255,255,0.03); padding:10px; border-radius:8px; text-align:center;">
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total</div>
                <div style="font-size:1.1rem; font-weight:800; color:var(--accent);">${comGeo.length}</div>
                <div style="font-size:10px; color:#94a3b8;">abastecimentos</div>
            </div>
            <div style="flex:1; min-width:100px; background:rgba(255,255,255,0.03); padding:10px; border-radius:8px; text-align:center;">
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Postos</div>
                <div style="font-size:1.1rem; font-weight:800; color:var(--accent);">${new Set(comGeo.map(a => a.posto).filter(Boolean)).size}</div>
                <div style="font-size:10px; color:#94a3b8;">diferentes</div>
            </div>
        </div>`;
}

function centralizarMapa() {
    if (!mapa) { inicializarMapa(); }
    // Centralizar em mim = GPS + postos dali, num toque so.
    carregarPostosProximos(true);
}

// ==========================================
// POSTOS DE COMBUSTÍVEL PRÓXIMOS (OpenStreetMap / Overpass)
// ==========================================
// Fonte gratuita e sem chave de API. Consultamos o Overpass por
// `amenity=fuel` em volta da posição do usuário; os marcadores entram no
// mesmo mapa Leaflet dos abastecimentos e a lista traz nome, endereço,
// horário e distância. Resultado fica em cache por 6 h (e serve de
// fallback quando a rede cai).
// As instâncias públicas do Overpass vivem sobrecarregadas e alternam entre
// 200 e 429/502/504 de forma imprevisível (testado: as três responderam 200 +
// CORS `*` em algum momento), por isso a lista existe e o loop faz failover.
const OVERPASS_ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
];
const POSTOS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const POSTOS_MAX_MAPA = 60;
const POSTOS_MAX_LISTA = 25;

let postosProximos = [];
let postosMarkers = [];
let postosCarregando = false;
let postosCarregadoPara = null;
let marcadorUsuario = null;
let postosAvisoGeoMostrado = false;
let _postosReqGeracao = 0;
let postosSemLocalizacao = false;

function distanciaMetros(lat1, lng1, lat2, lng2) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
}

function formatarDistancia(m) {
    return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

function enderecoDoPosto(t) {
    const via = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ');
    const bairro = t['addr:suburb'] || t['addr:district'] || '';
    const cidade = t['addr:city'] || '';
    return [via, bairro, cidade].filter(Boolean).join(' — ');
}

// Identificação visual da bandeira do posto (marcador, lista, popup e
// sugestões). Bandeiras principais usam o logotipo oficial embutido como
// data URI em bandeiras-logos.js (carregado antes deste arquivo; sem
// hotlink e sem arquivo binário solto), só para o usuário reconhecer o
// posto — uso nominativo, sem afiliação/endosso; as marcas pertencem aos
// respectivos donos (fontes e remoção fácil: assets/bandeiras/README.md).
// Sem logo confiável (regionais, bandeira branca, desconhecida): selo
// próprio, círculo colorido com sigla desenhado só com CSS.
// REMOÇÃO A PEDIDO DE UMA EMPRESA: apagar a entrada da bandeira em
// bandeiras-logos.js (e, se quiser, o campo `logo` dela abaixo); o selo de
// sigla assume na hora, sem mexer em mais nada. Se bandeiras-logos.js não
// carregar, idem: logo vira undefined e tudo cai para o selo.
// `borda` é o anel externo (ex.: Shell vermelho com anel amarelo).
const _logoBandeira = (chave) =>
    (typeof BANDEIRAS_LOGOS !== 'undefined' ? BANDEIRAS_LOGOS[chave] : undefined);
const BANDEIRAS_POSTOS = [
    { chaves: ['bandeira branca'], nome: 'Bandeira branca', sigla: 'BB', cor: '#6b7280', texto: '#fff', borda: '#e5e7eb', branca: true },
    { chaves: ['vibra', 'petrobras', 'br'], nome: 'Petrobras BR', sigla: 'BR', logo: _logoBandeira('br'), cor: '#007a3d', texto: '#fff', borda: '#ffd200' },
    { chaves: ['raizen', 'shell'], nome: 'Shell', sigla: 'SH', logo: _logoBandeira('shell'), cor: '#d22630', texto: '#fff', borda: '#ffcf00' },
    { chaves: ['ipiranga'], nome: 'Ipiranga', sigla: 'IP', logo: _logoBandeira('ipiranga'), cor: '#003da5', texto: '#fff', borda: '#ffd200' },
    { chaves: ['ale', 'alesat'], nome: 'Ale', sigla: 'ALE', logo: _logoBandeira('ale'), cor: '#d71920', texto: '#fff', borda: '#fff' },
    { chaves: ['totalenergies', 'total'], nome: 'TotalEnergies', sigla: 'TOT', logo: _logoBandeira('totalenergies'), cor: '#e2001a', texto: '#fff', borda: '#004b8d' },
    { chaves: ['texaco', 'chevron'], nome: 'Texaco', sigla: 'TEX', logo: _logoBandeira('texaco'), cor: '#111827', texto: '#fff', borda: '#d22630' },
    { chaves: ['esso', 'exxon'], nome: 'Esso', sigla: 'ESSO', logo: _logoBandeira('esso'), cor: '#0057b8', texto: '#fff', borda: '#d22630' },
    { chaves: ['mobil'], nome: 'Mobil', sigla: 'MOB', logo: _logoBandeira('mobil'), cor: '#0057b8', texto: '#fff', borda: '#d22630' },
    { chaves: ['gulf'], nome: 'Gulf', sigla: 'GULF', logo: _logoBandeira('gulf'), cor: '#f26522', texto: '#002d62', borda: '#002d62' },
    { chaves: ['petronas'], nome: 'Petronas', sigla: 'PTN', logo: _logoBandeira('petronas'), cor: '#00a19a', texto: '#fff', borda: '#fff' },
    { chaves: ['bp'], nome: 'BP', sigla: 'BP', cor: '#007a33', texto: '#fff', borda: '#ffd200' },
    // Distribuidoras regionais comuns no registro da ANP.
    { chaves: ['charrua'], nome: 'Charrua', sigla: 'CHA', cor: '#b45309', texto: '#fff', borda: '#fff' },
    { chaves: ['ciapetro'], nome: 'Ciapetro', sigla: 'CIA', cor: '#0e7490', texto: '#fff', borda: '#fff' },
    { chaves: ['royal fic', 'fic'], nome: 'Royal FIC', sigla: 'FIC', cor: '#1e3a8a', texto: '#fff', borda: '#f59e0b' },
    { chaves: ['larco'], nome: 'Larco', sigla: 'LAR', cor: '#15803d', texto: '#fff', borda: '#fff' },
    { chaves: ['petrobahia'], nome: 'Petrobahia', sigla: 'PBH', cor: '#0369a1', texto: '#fff', borda: '#facc15' },
    { chaves: ['dislub'], nome: 'Dislub', sigla: 'DIS', cor: '#7c2d12', texto: '#fff', borda: '#fdba74' },
    { chaves: ['setta'], nome: 'Setta', sigla: 'SET', cor: '#be123c', texto: '#fff', borda: '#fff' },
    { chaves: ['rodoil'], nome: 'Rodoil', sigla: 'ROD', cor: '#334155', texto: '#fff', borda: '#f97316' },
    { chaves: ['sim'], nome: 'SIM', sigla: 'SIM', cor: '#065f46', texto: '#fff', borda: '#a7f3d0' },
    { chaves: ['taurus'], nome: 'Taurus', sigla: 'TAU', cor: '#581c87', texto: '#fff', borda: '#e9d5ff' },
    { chaves: ['petrovia'], nome: 'Petrovia', sigla: 'PV', cor: '#9a3412', texto: '#fff', borda: '#fff' },
    { chaves: ['maxsul'], nome: 'Maxsul', sigla: 'MAX', cor: '#155e75', texto: '#fff', borda: '#67e8f9' },
    { chaves: ['megapetro'], nome: 'Megapetro', sigla: 'MGP', cor: '#713f12', texto: '#fff', borda: '#fde68a' },
    { chaves: ['petronac'], nome: 'Petronac', sigla: 'PNC', cor: '#831843', texto: '#fff', borda: '#fbcfe8' },
    { chaves: ['ruff'], nome: 'Ruff', sigla: 'RUF', cor: '#3f6212', texto: '#fff', borda: '#d9f99d' },
    { chaves: ['fan'], nome: 'Fan', sigla: 'FAN', cor: '#0f766e', texto: '#fff', borda: '#99f6e4' },
    { chaves: ['gol'], nome: 'Gol', sigla: 'GOL', cor: '#c2410c', texto: '#fff', borda: '#fff' },
    { chaves: ['arco'], nome: 'Arco', sigla: 'ARC', cor: '#1d4ed8', texto: '#fff', borda: '#bfdbfe' },
    // Redes de estrada/loja que aparecem como marca no mapa.
    { chaves: ['primavera'], nome: 'Primavera', sigla: 'PRI', cor: '#65a30d', texto: '#fff', borda: '#ecfccb' },
    { chaves: ['frango assado'], nome: 'Frango Assado', sigla: 'FRG', cor: '#ea580c', texto: '#fff', borda: '#ffedd5' },
    { chaves: ['graal'], nome: 'Graal', sigla: 'GRA', cor: '#b45309', texto: '#fff', borda: '#fde68a' },
    { chaves: ['petrocampo'], nome: 'Petrocampo', sigla: 'PCP', cor: '#0891b2', texto: '#fff', borda: '#cffafe' }
];

// Aceita a marca solta, (marca, distribuidoraANP) ou o posto inteiro
// ({ marca, anpBandeira }). A distribuidora da ANP importa porque
// "BANDEIRA BRANCA" vira marca '' na exibição, mas o selo é o cinza "BB".
function bandeiraPostoInfo(marca, anpBandeira) {
    let nomeMarca = marca;
    let distribuidora = anpBandeira;
    if (marca && typeof marca === 'object') {
        nomeMarca = marca.marca || marca.bandeira || '';
        distribuidora = marca.anpBandeira || distribuidora;
    }
    const candidatos = [nomeMarca, distribuidora].filter(v => String(v || '').trim());
    for (const candidato of candidatos) {
        const txt = String(candidato).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const tokens = new Set(txt.split(/[^a-z0-9]+/).filter(Boolean));
        for (const b of BANDEIRAS_POSTOS) {
            if (b.chaves.some(k => k.includes(' ') ? txt.includes(k) : tokens.has(k))) {
                return { ...b, conhecida: true, rotulo: 'Bandeira: ' + b.nome };
            }
        }
    }
    const limpa = String(nomeMarca || '').trim();
    if (!limpa) {
        return {
            nome: '', sigla: '', cor: '#475569', texto: '#e2e8f0', borda: '#94a3b8',
            conhecida: false, branca: false, rotulo: 'Bandeira não informada'
        };
    }
    // Desconhecida: neutro, com as iniciais (ex.: "Rede Sol" -> "RS").
    const palavras = limpa.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .split(/[^A-Za-z0-9]+/).filter(Boolean);
    const sigla = (palavras.length > 1
        ? palavras.slice(0, 2).map(w => w[0]).join('')
        : limpa.slice(0, 2)).toUpperCase();
    return {
        nome: limpa, sigla, cor: '#475569', texto: '#fff', borda: '#cbd5e1',
        conhecida: false, branca: false, rotulo: 'Bandeira: ' + limpa
    };
}

// Se o logo faltar/falhar ao decodificar, troca a pílula pelo selo de sigla.
function logoBandeiraErro(img) {
    const pai = img && img.parentNode;
    if (!pai) return;
    pai.outerHTML = seloBandeiraHtml(
        pai.getAttribute('data-bandeira') || '',
        Number(pai.getAttribute('data-tamanho')) || 30,
        { semLogo: true });
}

// Selo da bandeira: com logo, pílula branca (largura ~1,55x a altura, para
// caber logotipo largo ou símbolo); sem logo, círculo colorido com sigla;
// sem bandeira nenhuma, bomba genérica em cinza neutro.
function seloBandeiraHtml(marca, tamanho, opcoes) {
    const b = bandeiraPostoInfo(marca);
    const px = Number(tamanho) > 0 ? Number(tamanho) : 30;
    if (b.logo && !(opcoes && opcoes.semLogo)) {
        const largura = Math.round(px * 1.55);
        return `<span role="img" aria-label="${escapeHtml(b.rotulo)}" title="${escapeHtml(b.rotulo)}" data-bandeira="${escapeHtml(b.nome)}" data-tamanho="${px}" style="display:inline-flex; align-items:center; justify-content:center; flex:0 0 ${largura}px; width:${largura}px; height:${px}px; border-radius:999px; background:#fff; border:2px solid ${b.borda}; box-shadow:0 1px 4px rgba(0,0,0,0.35); box-sizing:border-box; overflow:hidden; padding:2px 5px;"><img src="${escapeHtml(b.logo)}" alt="" aria-hidden="true" draggable="false" decoding="async" onerror="logoBandeiraErro(this)" style="max-width:100%; max-height:100%; object-fit:contain; display:block;"></span>`;
    }
    const fonte = Math.max(7, Math.round(px * (b.sigla.length <= 2 ? 0.4 : b.sigla.length === 3 ? 0.32 : 0.25)));
    const conteudo = b.sigla
        ? `<span aria-hidden="true" style="font-size:${fonte}px; font-weight:800; letter-spacing:.2px; line-height:1;">${escapeHtml(b.sigla)}</span>`
        : `<i aria-hidden="true" class="fas fa-gas-pump" style="font-size:${Math.round(px * 0.42)}px;"></i>`;
    return `<span role="img" aria-label="${escapeHtml(b.rotulo)}" title="${escapeHtml(b.rotulo)}" style="display:inline-flex; align-items:center; justify-content:center; flex:0 0 ${px}px; width:${px}px; height:${px}px; border-radius:50%; background:${b.cor}; color:${b.texto}; border:2px solid ${b.borda}; box-shadow:0 1px 4px rgba(0,0,0,0.35); box-sizing:border-box; overflow:hidden;">${conteudo}</span>`;
}

// Pílula com selo pequeno + nome da bandeira. `opcoes.selo === false`
// quando o selo grande já está ao lado (lista/popup), para não duplicar.
function badgeBandeiraHtml(marca, compacto, opcoes) {
    const b = bandeiraPostoInfo(marca);
    const comSelo = !(opcoes && opcoes.selo === false);
    if (!b.nome) {
        const texto = compacto ? 'Bandeira não informada' : 'Bandeira: não informada no mapa';
        return `<span style="display:inline-flex; align-items:center; gap:5px; margin-top:3px; font-size:${compacto ? 11 : 10}px; color:${compacto ? '#94a3b8' : '#595959'};">${comSelo ? seloBandeiraHtml(marca, 18) : ''}<span>${texto}</span></span>`;
    }
    const rotulo = compacto ? b.nome : 'Bandeira: ' + b.nome;
    return `<span style="display:inline-flex; align-items:center; gap:5px; margin-top:3px; border-radius:999px; padding:${compacto ? '2px 8px 2px 2px' : '3px 10px 3px 3px'}; background:${b.cor}1f; border:1px solid ${b.cor}66; color:${compacto ? '#e2e8f0' : '#333'}; font-size:11px; font-weight:700; max-width:100%; box-sizing:border-box;">
        ${comSelo ? seloBandeiraHtml(marca, compacto ? 18 : 20) : ''}
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(rotulo)}</span>
    </span>`;
}

function normalizarPosto(el, origemLat, origemLng) {
    const t = el.tags || {};
    const lat = (el.lat != null) ? el.lat : (el.center && el.center.lat);
    const lng = (el.lon != null) ? el.lon : (el.center && el.center.lon);
    if (lat == null || lng == null) return null;
    const marca = t.brand || t.operator || t['brand:pt'] || t.network || '';
    return {
        id: `${el.type}/${el.id}`,
        lat, lng,
        nome: t.name || marca || 'Posto',
        marca,
        bandeira: marca,
        endereco: enderecoDoPosto(t),
        horario: t.opening_hours || '',
        telefone: t.phone || t['contact:phone'] || '',
        site: t.website || t['contact:website'] || '',
        dist: distanciaMetros(origemLat, origemLng, lat, lng)
    };
}


function _normPostoNome(nome) {
    return String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\b(posto|postos|auto|combustiveis|combustivel|servicos|de|do|da|the)\b/g, ' ')
        .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function _abastecimentosUsuario() {
    try {
        if (typeof abastecimentos !== 'undefined' && Array.isArray(abastecimentos) && abastecimentos.length) return abastecimentos;
        const chave = (typeof chaveV === 'function') ? chaveV('abastecimentos') : 'car_abastecimentos';
        const dados = JSON.parse(localStorage.getItem(chave) || '[]');
        return Array.isArray(dados) ? dados : [];
    } catch (e) { return []; }
}

function ultimoPrecoRegistradoPosto(posto) {
    const alvoNome = _normPostoNome(posto && (posto.nome || posto));
    const alvoMarca = _normPostoNome(posto && (posto.marca || posto.bandeira));
    const tokensMarca = new Set(alvoMarca.split(' ').filter(x => x.length >= 3));
    const tokensAlvo = new Set(alvoNome.split(' ').filter(x => x.length >= 3));
    if (!alvoNome && !alvoMarca) return null;

    const lista = _abastecimentosUsuario();
    if (!lista.length) return null;

    let melhor = null;
    let melhorScore = 0;
    const porBandeira = [];

    for (const a of lista) {
        const nomeA = _normPostoNome(a && a.posto);
        const preco = a && (a.precoLitro != null ? a.precoLitro : a.preco);
        if (preco == null || preco === '' || isNaN(Number(preco)) || Number(preco) <= 0) continue;
        const tokensA = new Set(nomeA.split(' ').filter(x => x.length >= 3));
        const overlapEspecifico = [...tokensA].filter(x => tokensAlvo.has(x) && !tokensMarca.has(x)).length;
        let score = 0;
        if (alvoNome && nomeA && nomeA === alvoNome) score = 5;
        else if (alvoNome && nomeA && (nomeA.includes(alvoNome) || alvoNome.includes(nomeA))) score = 4;
        else if (overlapEspecifico >= 2) score = 3;
        else if (alvoMarca && nomeA && nomeA.includes(alvoMarca)) score = 2;
        else if (overlapEspecifico === 1) score = 1;
        const t = a.data ? new Date(a.data).getTime() : 0;
        const item = {
            preco: Number(preco), data: a.data || null,
            combustivel: a.combustivel || a.tipo || '', posto: a.posto || '',
            tipo: 'posto', _t: t
        };
        // Score 2 = apenas a bandeira bateu: isso nao identifica o posto especifico.
        if (score >= 3 && (!melhor || score > melhorScore || (score === melhorScore && t > melhor._t))) {
            melhor = item;
            melhorScore = score;
        }
        if (alvoMarca && nomeA && nomeA.includes(alvoMarca)) porBandeira.push(item);
    }

    if (melhor) return melhor;
    if (porBandeira.length) {
        porBandeira.sort((a, b) => b._t - a._t);
        const escolhido = porBandeira[0];
        return { ...escolhido, tipo: 'bandeira' };
    }
    return null;
}

function formatarPrecoPosto(info) {
    if (!info || info.preco == null || isNaN(Number(info.preco))) return '';
    const v = Number(info.preco);
    const data = info.data ? new Date(info.data).toLocaleDateString('pt-BR') : '';
    const comb = info.combustivel ? ` (${escapeHtml(String(info.combustivel))})` : '';
    const local = info.tipo === 'bandeira' ? ' · bandeira' : '';
    return `R$ ${v.toFixed(2).replace('.', ',')}${comb}${data ? ' · ' + data : ''}${local}`;
}


// ==========================================
// PREÇOS DE REFERÊNCIA DA ANP (precos_anp.json)
// Levantamento semanal oficial da ANP, atualizado por GitHub Action
// (scripts/atualizar_precos_anp.py). É média da cidade/estado na semana da
// coleta — referência para não começar do zero, sempre com a data visível
// e editável pelo usuário no registro.
// ==========================================
let precosANP = null;
let municipioAtualANP = null; // { estado, municipio } normalizados

function _normANP(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ').trim().toUpperCase();
}
async function carregarPrecosANP() {
    if (precosANP) return precosANP;
    try {
        const cache = JSON.parse(localStorage.getItem('geox_precos_anp') || 'null');
        if (cache && cache.dados && (Date.now() - cache.t) < 24 * 60 * 60 * 1000) {
            precosANP = cache.dados;
            return precosANP;
        }
    } catch (e) {}
    try {
        const resp = await fetchComTimeout('precos_anp.json', {}, 10000);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        precosANP = await resp.json();
        try { localStorage.setItem('geox_precos_anp', JSON.stringify({ t: Date.now(), dados: precosANP })); } catch (e) {}
    } catch (e) {
        try {
            const cache = JSON.parse(localStorage.getItem('geox_precos_anp') || 'null');
            if (cache && cache.dados) precosANP = cache.dados;
        } catch (e2) {}
    }
    return precosANP;
}
// Identifica município/estado/UF do ponto (Nominatim reverso). Devolve o
// resultado fresco desta consulta (ou null se falhar) — quem cruza postos
// com a ANP não pode usar município velho de outra área. O global
// municipioAtualANP (preços de referência) só é atualizado em caso de
// sucesso, mantendo o último conhecido como fallback. Chamadas para a
// mesma área (~1 km) compartilham a mesma consulta.
let _identMunicipioCache = null; // { chave, promessa }
function identificarMunicipioANP(lat, lng) {
    const chave = `${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}`;
    if (_identMunicipioCache && _identMunicipioCache.chave === chave) return _identMunicipioCache.promessa;
    const promessa = _identificarMunicipioANP(lat, lng);
    _identMunicipioCache = { chave, promessa };
    return promessa;
}
async function _identificarMunicipioANP(lat, lng) {
    try {
        const resp = await fetchComTimeout(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
            { headers: { 'Accept': 'application/json' } }, 8000);
        if (!resp.ok) return null;
        const geo = await resp.json();
        const a = geo.address || {};
        const municipio = a.city || a.town || a.village || a.municipality || '';
        const estado = a.state || '';
        if (!municipio || !estado) return null;
        const iso = String(a['ISO3166-2-lvl4'] || ''); // ex.: "BR-SP"
        const uf = (/^BR-([A-Z]{2})$/.test(iso) ? iso.slice(3) : null) ||
            (typeof UF_POR_ESTADO !== 'undefined' ? UF_POR_ESTADO[_normANP(estado)] : null) || null;
        const local = { estado: _normANP(estado), municipio: _normANP(municipio), uf };
        municipioAtualANP = local;
        return local;
    } catch (e) {
        return null;
    }
}
// Referência mais específica disponível: município -> estado -> Brasil.
function referenciaPrecosANP() {
    if (!precosANP) return null;
    const semana = { inicio: precosANP.semanaInicio, fim: precosANP.semanaFim };
    if (municipioAtualANP) {
        const chave = municipioAtualANP.estado + '|' + municipioAtualANP.municipio;
        if (precosANP.municipios && precosANP.municipios[chave]) {
            return { nivel: 'municipio', rotulo: municipioAtualANP.municipio, precos: precosANP.municipios[chave], semana };
        }
        if (precosANP.estados && precosANP.estados[municipioAtualANP.estado]) {
            return { nivel: 'estado', rotulo: municipioAtualANP.estado, precos: precosANP.estados[municipioAtualANP.estado], semana };
        }
    }
    if (precosANP.brasil) return { nivel: 'brasil', rotulo: 'Brasil', precos: precosANP.brasil, semana };
    return null;
}
const PRODUTOS_ANP = [
    ['gasolina', 'Gasolina comum'],
    ['gasolinaAditivada', 'Gasolina aditivada'],
    ['etanol', 'Etanol'],
    ['dieselS10', 'Diesel S10'],
    ['diesel', 'Diesel comum'],
    ['gnv', 'GNV']
];
function formatarSemanaANP(semana) {
    if (!semana || !semana.fim) return '';
    const fmt = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}`; };
    return `semana de ${fmt(semana.inicio)} a ${fmt(semana.fim)}`;
}
// Preço médio de referência do combustível do veículo ativo (ou gasolina).
function precoReferenciaAtualANP() {
    const ref = referenciaPrecosANP();
    if (!ref) return null;
    const v = (typeof getVeiculoAtivo === 'function') ? getVeiculoAtivo() : null;
    const comb = _normANP(v && v.combustivel);
    let produto = 'gasolina';
    if (comb.includes('DIESEL')) produto = ref.precos.dieselS10 ? 'dieselS10' : 'diesel';
    else if (comb === 'ETANOL' || comb === 'ALCOOL') produto = 'etanol';
    else if (comb.includes('GNV')) produto = 'gnv';
    const dados = ref.precos[produto] || ref.precos.gasolina;
    if (!dados) return null;
    return { produto, media: dados[0], min: dados[1], max: dados[2], postos: dados[3], ref };
}

// Resumo ANP do card de postos (município -> estado -> Brasil).
function renderizarResumoANP() {
    const el = document.getElementById('anp-resumo-card');
    if (!el) return;
    const ref = referenciaPrecosANP();
    if (!ref) { el.textContent = 'Referência ANP indisponível no momento. Toque em "Atualizar ANP".'; return; }
    const fmt = (x) => 'R$ ' + Number(x).toFixed(2).replace('.', ',');
    const linhas = PRODUTOS_ANP.filter(([chave]) => ref.precos[chave])
        .map(([chave, rotulo]) => `${rotulo}: <strong>${fmt(ref.precos[chave][0])}</strong> (${fmt(ref.precos[chave][1])}–${fmt(ref.precos[chave][2])})`)
        .join(' · ');
    el.innerHTML = `Média em ${escapeHtml(ref.rotulo)} (${formatarSemanaANP(ref.semana)}): ${linhas || 'sem preços nesta referência'}. Média dos postos pesquisados pela ANP; o preço de cada posto pode variar.`;
}
// Botão "Atualizar ANP": ignora o cache (memória + localStorage) e busca de novo.
async function atualizarPrecosANPManual() {
    const btn = document.getElementById('btn-atualizar-anp');
    if (btn) btn.disabled = true;
    precosANP = null;
    try { localStorage.removeItem('geox_precos_anp'); } catch (e) {}
    try {
        const dados = await carregarPrecosANP();
        renderizarResumoANP();
        if (typeof renderizarEconomia === 'function') renderizarEconomia();
        if (postosProximos.length) renderizarListaPostos(postosProximos);
        showToast(dados ? 'Preços de referência da ANP atualizados.' : 'Não consegui atualizar a ANP agora. Verifique a internet.',
            dados ? 'success' : 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}
// Alerta ao parar num posto conhecido (>10s parado a até 150 m): avisa o
// preço de referência ANP. Depende dos postos já carregados no mapa e da
// localização; sem posto carregado por perto, nada é inventado.
let _alertaPostoWatchId = null;
let _alertaPostoParado = null; // { postoId, desde, lat, lng, avisado }
function toggleAlertaParadaPosto(ativar) {
    const status = document.getElementById('alerta-posto-status');
    const chk = document.getElementById('chk-alerta-posto');
    const dizer = (txt) => { if (status) status.textContent = txt; };
    try { localStorage.setItem('geox_alerta_parada_posto', ativar ? '1' : '0'); } catch (e) {}
    if (!ativar) {
        if (_alertaPostoWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(_alertaPostoWatchId);
        _alertaPostoWatchId = null; _alertaPostoParado = null;
        dizer('Alerta desligado.');
        return;
    }
    if (!navigator.geolocation) {
        if (chk) chk.checked = false;
        dizer('Este navegador não dá acesso à localização; alerta indisponível.');
        showToast('Sem acesso à localização para o alerta de posto.', 'error');
        return;
    }
    dizer('Alerta ligado: vou avisar se você parar num posto já carregado no mapa.');
    if (_alertaPostoWatchId !== null) return;
    _alertaPostoWatchId = navigator.geolocation.watchPosition((pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        let perto = null;
        (postosProximos || []).forEach(p => {
            const d = distanciaMetros(lat, lng, p.lat, p.lng);
            if (d <= 150 && (!perto || d < perto.d)) perto = { p, d };
        });
        if (!perto) { _alertaPostoParado = null; return; }
        const agora = Date.now();
        if (!_alertaPostoParado || _alertaPostoParado.postoId !== perto.p.id ||
            distanciaMetros(lat, lng, _alertaPostoParado.lat, _alertaPostoParado.lng) > 25) {
            _alertaPostoParado = { postoId: perto.p.id, desde: agora, lat, lng, avisado: false };
            return;
        }
        if (!_alertaPostoParado.avisado && agora - _alertaPostoParado.desde >= 10000) {
            _alertaPostoParado.avisado = true;
            const ref = precoReferenciaAtualANP();
            const precoTxt = ref ? ` Referência ANP (${ref.ref.rotulo}): média R$ ${ref.media.toFixed(2).replace('.', ',')}.` : '';
            showToast(`Você parou em ${perto.p.nome || 'um posto'}.${precoTxt} Confira o preço na bomba antes de abastecer.`, 'info', 10000);
            dizer(`Parado em ${perto.p.nome || 'posto'} — ${precoTxt || 'sem referência ANP carregada.'}`);
        }
    }, () => {
        if (chk) chk.checked = false;
        _alertaPostoWatchId = null;
        dizer('Localização negada/indisponível; alerta desligado.');
    }, { enableHighAccuracy: true, maximumAge: 5000 });
}
// Restaura o alerta só se a permissão de localização já estiver concedida
// (não pede permissão sozinho ao abrir o app).
document.addEventListener('DOMContentLoaded', async () => {
    renderizarResumoANP();
    carregarPrecosANP().then(() => renderizarResumoANP()).catch(() => {});
    let salvo = false;
    try { salvo = localStorage.getItem('geox_alerta_parada_posto') === '1'; } catch (e) {}
    if (!salvo) return;
    try {
        const perm = navigator.permissions && await navigator.permissions.query({ name: 'geolocation' });
        if (perm && perm.state === 'granted') {
            const chk = document.getElementById('chk-alerta-posto');
            if (chk) chk.checked = true;
            toggleAlertaParadaPosto(true);
        }
    } catch (e) {}
});

// Prefill usado pelo card de postos: abre o cadastro de abastecimento com posto/preco.
function registrarPrecoPostoRapido(indice) {
    const p = (typeof postosProximos !== 'undefined' && Array.isArray(postosProximos)) ? postosProximos[indice] : null;
    if (!p) { showToast('Posto não encontrado.', 'error'); return; }
    if (typeof registrarAbastecimentoManual !== 'function') {
        showToast('Cadastro de abastecimento indisponível.', 'error');
        return;
    }
    const refANP = (typeof precoReferenciaAtualANP === 'function') ? precoReferenciaAtualANP() : null;
    registrarAbastecimentoManual({ posto: p.nome || '', bandeira: p.marca || '', indice, preco: refANP ? refANP.media : null, geoPosto: { nome: p.nome || '', lat: p.lat, lng: p.lng } });
}

function chaveCachePostos(lat, lng, raio) {
    return `geox_postos_${lat.toFixed(2)}_${lng.toFixed(2)}_${raio}`;
}

// O OSM às vezes tem node E way para o mesmo posto (mesma coordenada ~11 m).
function dedupePostos(lista) {
    const vistos = new Set();
    return lista.filter(p => {
        const k = `${p.lat.toFixed(4)}|${p.lng.toFixed(4)}|${(p.nome || '').toLowerCase()}`;
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
    });
}

async function buscarPostosOverpass(lat, lng, raio) {
    const query = `[out:json][timeout:25];`
        + `(node["amenity"="fuel"](around:${raio},${lat},${lng});`
        + `way["amenity"="fuel"](around:${raio},${lat},${lng}););`
        + `out center tags;`;
    let ultimoErro = null;
    for (const endpoint of OVERPASS_ENDPOINTS) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        try {
            const resp = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'data=' + encodeURIComponent(query),
                signal: ctrl.signal
            });
            clearTimeout(timer);
            // Instância cheia/lento responde 429/502/504 (ou HTML): tenta a próxima.
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const json = await resp.json();
            return dedupePostos((json.elements || [])
                .map(el => normalizarPosto(el, lat, lng))
                .filter(Boolean));
        } catch (e) {
            clearTimeout(timer);
            ultimoErro = e;
        }
    }
    throw ultimoErro || new Error('Overpass indisponivel');
}

// ==========================================
// REGISTRO DE REVENDEDORES DA ANP (cruzamento com o OSM)
// ==========================================
// A ANP mantém o registro oficial dos postos autorizados por município
// (revendedoresapi.anp.gov.br). A API não manda CORS, então a consulta passa
// pelo proxy do coletor (coletor/worker.js, GET /postos-anp), que devolve
// nome, bandeira (distribuidora), endereço, coordenadas quando existem e
// produtos. Regra de exibição combinada com o usuário:
//  - posto do OSM confirmado na ANP ganha selo "✓ ANP" (e bandeira/endereço
//    da ANP quando faltam no mapa);
//  - posto da ANP com coordenadas que não está no OSM entra na lista/mapa;
//  - ponto genérico do OSM ("Posto" seco, sem nome/marca/endereço) e sem
//    confirmação na ANP NÃO é exibido — é o "não informado" que ele viu;
//  - posto com nome no OSM mas sem confirmação fica no fim da lista com
//    selo "não confirmado na ANP": ~1/3 dos postos da base da ANP não tem
//    coordenadas, então sumir com posto real seria pior que sinalizar;
//  - se a consulta à ANP falhar (offline/proxy fora), nada é escondido nem
//    selado: vale a lista do OSM como antes.
const POSTOS_ANP_ENDPOINT = 'https://autogestaox-telemetria.welberty-virissimo.workers.dev/postos-anp';
const POSTOS_ANP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const POSTOS_ANP_DIST_MATCH_M = 300;

// Coordenada utilizável (Number(null) é 0 e passaria como "válida").
function _coordValida(v) {
    return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
}

// Nome do estado (como o Nominatim devolve) -> UF, para a consulta à ANP.
const UF_POR_ESTADO = {
    'ACRE': 'AC', 'ALAGOAS': 'AL', 'AMAPA': 'AP', 'AMAZONAS': 'AM', 'BAHIA': 'BA',
    'CEARA': 'CE', 'DISTRITO FEDERAL': 'DF', 'ESPIRITO SANTO': 'ES', 'GOIAS': 'GO',
    'MARANHAO': 'MA', 'MATO GROSSO': 'MT', 'MATO GROSSO DO SUL': 'MS',
    'MINAS GERAIS': 'MG', 'PARA': 'PA', 'PARAIBA': 'PB', 'PARANA': 'PR',
    'PERNAMBUCO': 'PE', 'PIAUI': 'PI', 'RIO DE JANEIRO': 'RJ',
    'RIO GRANDE DO NORTE': 'RN', 'RIO GRANDE DO SUL': 'RS', 'RONDONIA': 'RO',
    'RORAIMA': 'RR', 'SANTA CATARINA': 'SC', 'SAO PAULO': 'SP', 'SERGIPE': 'SE',
    'TOCANTINS': 'TO'
};

// A ANP registra a distribuidora, não a bandeira da testeira: Vibra é a
// antiga BR Distribuidora (postos Petrobras/BR) e a Raízen opera a bandeira
// Shell no Brasil. "Bandeira branca" = sem bandeira.
function bandeiraANPExibicao(distribuidora) {
    const d = _normANP(distribuidora);
    if (!d || d === 'BANDEIRA BRANCA') return '';
    if (d === 'VIBRA') return 'Petrobras/BR';
    if (d === 'RAIZEN') return 'Shell';
    if (d === 'IPIRANGA') return 'Ipiranga';
    if (d === 'ALE') return 'Ale';
    return d.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

// Palavras que não identificam um posto específico (bandeira, tipo de via).
const _TOKENS_GENERICOS_POSTO = new Set([
    'ipiranga', 'shell', 'petrobras', 'vibra', 'raizen', 'ale', 'texaco',
    'esso', 'gulf', 'total', 'mobil', 'bandeira', 'branca', 'rua', 'avenida',
    'av', 'rodovia', 'estrada', 'travessa', 'alameda', 'praca', 'largo',
    'marginal', 'via', 'km', 'sn'
]);
function _tokensEspecificosPosto(texto) {
    return new Set(_normPostoNome(texto).split(' ')
        .filter(t => t.length >= 3 && !_TOKENS_GENERICOS_POSTO.has(t) && !/^\d+$/.test(t)));
}

// Nome do OSM compatível com a razão social ou o endereço da ANP.
// Bandeira sozinha nunca confirma (todo posto Ipiranga é "Ipiranga").
function _nomeCompativelANP(postoOSM, postoANP) {
    const tokensOSM = _tokensEspecificosPosto(postoOSM && postoOSM.nome);
    if (!tokensOSM.size) return false;
    const tokensRazao = _tokensEspecificosPosto(postoANP && postoANP.nome);
    const comuns = [...tokensOSM].filter(t => tokensRazao.has(t));
    if (comuns.length >= 2) return true;
    if (comuns.length === 1 && comuns[0].length >= 5 &&
        (tokensOSM.size === 1 || tokensRazao.size <= 2)) return true;
    // Nome do mapa tirado da rua ("Posto Schincariol" na Rod. Schincariol):
    // todos os tokens específicos do nome aparecem no endereço da ANP.
    const tokensEndereco = _tokensEspecificosPosto(postoANP && postoANP.endereco);
    if (tokensEndereco.size && [...tokensOSM].every(t => tokensEndereco.has(t)) &&
        [...tokensOSM].some(t => t.length >= 5)) return true;
    return false;
}

// Mesmo número + mesma rua nos dois endereços é confirmação forte, mesmo
// quando o nome do mapa não bate com a razão social.
function _enderecoCompativelANP(postoOSM, postoANP) {
    const endOSM = String((postoOSM && postoOSM.endereco) || '');
    const endANP = String((postoANP && postoANP.endereco) || '');
    const numOSM = (endOSM.match(/\d{1,6}/) || [])[0];
    const numANP = (endANP.match(/\d{1,6}/) || [])[0];
    if (!numOSM || numOSM !== numANP || Number(numOSM) === 0) return false;
    const tokensOSM = _tokensEspecificosPosto(endOSM);
    const tokensANP = _tokensEspecificosPosto(endANP);
    return [...tokensOSM].some(t => t.length >= 4 && tokensANP.has(t));
}

function _postoGenericoOSM(p) {
    return !_normPostoNome(p && p.nome) && !(p && p.marca) && !(p && p.endereco);
}

// Cruza a lista do OSM com o registro da ANP do município.
// `postosANP === null` = consulta falhou: devolve a lista como veio, sem
// selos e sem esconder nada. Array (mesmo vazio) = a ANP respondeu e a
// regra de exibição vale.
function cruzarPostosANP(postosOSM, postosANP, origemLat, origemLng, raio) {
    const listaOSM = Array.isArray(postosOSM) ? postosOSM : [];
    if (!Array.isArray(postosANP)) return listaOSM;

    const anp = postosANP.filter(a => a && a.nome);
    const parOSM = new Map(); // índice OSM -> índice ANP
    const anpUsado = new Set();

    // 1) Match por distância (<= 300 m), do par mais perto para o mais longe,
    //    para um posto da ANP não confirmar dois pontos do mapa.
    const pares = [];
    listaOSM.forEach((p, i) => {
        anp.forEach((a, j) => {
            if (a.lat == null || a.lng == null) return;
            const d = distanciaMetros(p.lat, p.lng, a.lat, a.lng);
            if (d <= POSTOS_ANP_DIST_MATCH_M) pares.push({ i, j, d });
        });
    });
    pares.sort((x, y) => x.d - y.d);
    for (const par of pares) {
        if (parOSM.has(par.i) || anpUsado.has(par.j)) continue;
        parOSM.set(par.i, par.j);
        anpUsado.add(par.j);
    }
    // 2) Match por nome/endereço para quem sobrou — é o caminho dos postos
    //    da ANP sem coordenadas na base.
    listaOSM.forEach((p, i) => {
        if (parOSM.has(i)) return;
        const j = anp.findIndex((a, idx) => !anpUsado.has(idx) &&
            (_nomeCompativelANP(p, a) || _enderecoCompativelANP(p, a)));
        if (j >= 0) { parOSM.set(i, j); anpUsado.add(j); }
    });

    const confirmados = [];
    const naoConfirmados = [];
    listaOSM.forEach((p, i) => {
        if (parOSM.has(i)) {
            const a = anp[parOSM.get(i)];
            const q = {
                ...p, anpConfirmado: true, fonte: 'osm',
                produtos: Array.isArray(a.produtos) ? a.produtos : [],
                anpNome: a.nome, anpBandeira: a.bandeira || ''
            };
            if (!q.marca) q.marca = bandeiraANPExibicao(a.bandeira);
            q.bandeira = q.marca;
            if (!q.endereco) q.endereco = a.endereco || '';
            if (!_normPostoNome(q.nome)) q.nome = a.nome;
            confirmados.push(q);
        } else if (_postoGenericoOSM(p)) {
            // "Posto" seco sem registro na ANP: não mostrar (pedido do usuário).
        } else {
            naoConfirmados.push({ ...p, anpConfirmado: false, fonte: 'osm' });
        }
    });

    // 3) Posto registrado na ANP, com coordenadas, que o OSM não tem: entra
    //    na lista/mapa se estiver dentro do raio buscado.
    anp.forEach((a, j) => {
        if (anpUsado.has(j) || a.lat == null || a.lng == null) return;
        const dist = distanciaMetros(origemLat, origemLng, a.lat, a.lng);
        if (Number.isFinite(raio) && dist > raio) return;
        const marca = bandeiraANPExibicao(a.bandeira);
        confirmados.push({
            id: `anp:${a.nome}|${a.lat},${a.lng}`,
            lat: a.lat, lng: a.lng,
            nome: a.nome, marca, bandeira: marca,
            endereco: a.endereco || '', horario: '', telefone: '', site: '',
            dist, anpConfirmado: true, fonte: 'anp',
            produtos: Array.isArray(a.produtos) ? a.produtos : [],
            anpNome: a.nome, anpBandeira: a.bandeira || ''
        });
    });

    confirmados.sort((x, y) => x.dist - y.dist);
    naoConfirmados.sort((x, y) => x.dist - y.dist);
    return confirmados.concat(naoConfirmados);
}

// Consulta o proxy da ANP (cache local de 24 h). Devolve a lista de postos
// do município, ou null se a consulta falhar — null e [] são diferentes:
// [] significa "a ANP respondeu e não há registro", null é "não deu para
// saber" e não pode esconder posto nenhum.
async function buscarPostosANP(municipio, uf) {
    if (!municipio || !uf) return null;
    const chave = `geox_postos_anp_${uf}_${_normANP(municipio)}`;
    const emCache = cacheGet(chave, POSTOS_ANP_CACHE_TTL_MS);
    if (Array.isArray(emCache)) return emCache;
    try {
        const resp = await fetchComTimeout(
            `${POSTOS_ANP_ENDPOINT}?municipio=${encodeURIComponent(municipio)}&uf=${encodeURIComponent(uf)}`,
            { headers: { 'Accept': 'application/json' } }, 10000);
        if (!resp.ok) return null;
        const dados = await resp.json();
        if (!dados || !Array.isArray(dados.postos)) return null;
        const lista = dados.postos.filter(p => p && p.nome).map(p => ({
            nome: String(p.nome),
            bandeira: String(p.bandeira || ''),
            endereco: String(p.endereco || ''),
            lat: Number.isFinite(Number(p.lat)) && p.lat !== null ? Number(p.lat) : null,
            lng: Number.isFinite(Number(p.lng)) && p.lng !== null ? Number(p.lng) : null,
            produtos: Array.isArray(p.produtos) ? p.produtos.map(String) : []
        }));
        cacheSet(chave, lista);
        return lista;
    } catch (e) {
        return null;
    }
}

// Município/UF da área (Nominatim reverso, o mesmo dos preços ANP) ->
// registro de revendedores. Nunca rejeita: falha vira null.
async function obterPostosANPArea(lat, lng) {
    try {
        const local = await identificarMunicipioANP(lat, lng);
        if (!local || !local.municipio || !local.uf) return null;
        return await buscarPostosANP(local.municipio, local.uf);
    } catch (e) {
        return null;
    }
}

// Nome do posto confirmado mais perto de um ponto (<= 300 m), para o popup
// do abastecimento sem nome. Sem posto confirmado perto, devolve ''.
function nomePostoConfirmadoPerto(lat, lng) {
    if (!_coordValida(lat) || !_coordValida(lng)) return '';
    let melhor = null;
    (Array.isArray(postosProximos) ? postosProximos : []).forEach(p => {
        if (!p || p.anpConfirmado !== true || !p.nome) return;
        const d = distanciaMetros(Number(lat), Number(lng), p.lat, p.lng);
        if (d <= POSTOS_ANP_DIST_MATCH_M && (!melhor || d < melhor.d)) melhor = { nome: p.nome, d };
    });
    return melhor ? melhor.nome : '';
}

// ==========================================
// CONFIRMAR POSTO DO ABASTECIMENTO
// ==========================================
// Registro feito fora do posto (GPS capturado em casa, por exemplo) fica
// sem nome ou com o ponto longe de qualquer posto confirmado. O app nunca
// corrige sozinho: sinaliza "Confirmar posto" e quem escolhe é o usuário,
// na edição (nome + localização do posto escolhido, manter a atual ou
// remover a localização).
const ABAST_CONFIRMAR_DIST_M = 500;
// Acima disso, os postos carregados são de outra área: não dá para julgar
// se o ponto está "longe de posto confirmado".
const ABAST_CONFIRMAR_AREA_M = 15000;

// Postos (confirmados primeiro) ordenados pela distância até um ponto.
function postosPertoDoPonto(lat, lng, lista) {
    const base = Array.isArray(lista) ? lista : (Array.isArray(postosProximos) ? postosProximos : []);
    return base
        .filter(p => p && p.nome && _coordValida(p.lat) && _coordValida(p.lng))
        .map(p => ({ ...p, distPonto: distanciaMetros(Number(lat), Number(lng), Number(p.lat), Number(p.lng)) }))
        .sort((a, b) => ((b.anpConfirmado === true) - (a.anpConfirmado === true)) || (a.distPonto - b.distPonto));
}

function distanciaPostoConfirmadoMaisPerto(lat, lng, lista) {
    const base = Array.isArray(lista) ? lista : (Array.isArray(postosProximos) ? postosProximos : []);
    let menor = null;
    base.forEach(p => {
        if (!p || p.anpConfirmado !== true) return;
        const d = distanciaMetros(Number(lat), Number(lng), p.lat, p.lng);
        if (menor === null || d < menor) menor = d;
    });
    return menor;
}

// Precisa confirmar? Com geo e sem nome: sempre (dá para escolher/digitar).
// Com nome: só quando há posto confirmado carregado na mesma área e o
// ponto está a mais de 500 m de todos eles — sinal de GPS capturado fora
// do posto. Registro já revisado/ignorado pelo usuário não volta a avisar.
function abastecimentoPrecisaConfirmarPosto(a, lista) {
    if (!a || !a.geo || !_coordValida(a.geo.lat) || !_coordValida(a.geo.lng)) return false;
    if (a.postoConfirmado || a.postoConfirmadoIgnorado) return false;
    if (!String(a.posto || '').trim()) return true;
    const menor = distanciaPostoConfirmadoMaisPerto(a.geo.lat, a.geo.lng, lista);
    return menor !== null && menor > ABAST_CONFIRMAR_DIST_M && menor <= ABAST_CONFIRMAR_AREA_M;
}

// Aplica a edição escolhida pelo usuário sem perder os demais campos.
// geoOpcao: 'posto' (coordenadas do posto escolhido), 'manter' (geo atual)
// ou 'remover' (geo = null). Escolher 'posto' sem coordenadas válidas
// mantém a localização atual em vez de inventar uma.
function montarEdicaoAbastecimento(registro, edicao) {
    const e = edicao || {};
    const novo = { ...(registro || {}) };
    if (e.posto !== undefined) novo.posto = String(e.posto || '').trim();
    if (e.geoOpcao === 'remover') {
        novo.geo = null;
    } else if (e.geoOpcao === 'posto' && e.postoEscolhido &&
        _coordValida(e.postoEscolhido.lat) && _coordValida(e.postoEscolhido.lng)) {
        novo.geo = {
            lat: parseFloat(Number(e.postoEscolhido.lat).toFixed(6)),
            lng: parseFloat(Number(e.postoEscolhido.lng).toFixed(6))
        };
    }
    // Ele revisou nome/localização nesta tela: não avisar de novo.
    if (novo.posto) { novo.postoConfirmado = true; delete novo.postoConfirmadoIgnorado; }
    return novo;
}

// No registro novo: o GPS está longe de posto confirmado? Se a ANP não
// respondeu, a proximidade de um posto do OSM serve de referência — sem
// isso, toda falha da ANP viraria pergunta mesmo abastecendo no posto.
function avaliarLocalAbastecimento(posicao, listaCruzada, anpRespondeu) {
    if (!posicao || !_coordValida(posicao.lat)) return { longe: false, menorConfirmado: null };
    const menorConfirmado = distanciaPostoConfirmadoMaisPerto(posicao.lat, posicao.lng, listaCruzada);
    if (menorConfirmado !== null && menorConfirmado <= ABAST_CONFIRMAR_DIST_M) {
        return { longe: false, menorConfirmado };
    }
    if (anpRespondeu) return { longe: true, menorConfirmado };
    let menorQualquer = null;
    (Array.isArray(listaCruzada) ? listaCruzada : []).forEach(p => {
        if (!p || !_coordValida(p.lat)) return;
        const d = distanciaMetros(Number(posicao.lat), Number(posicao.lng), p.lat, p.lng);
        if (menorQualquer === null || d < menorQualquer) menorQualquer = d;
    });
    return { longe: menorQualquer === null || menorQualquer > ABAST_CONFIRMAR_DIST_M, menorConfirmado, anpFora: true };
}

// Selo de confirmação na ANP (lista e popup). Sem cruzamento (consulta
// falhou), anpConfirmado é undefined e nenhum selo aparece.
function seloANPHtml(p, escuro) {
    if (!p || p.anpConfirmado === undefined) return '';
    if (p.anpConfirmado) {
        return `<span title="Posto confirmado no registro de revendedores da ANP" style="display:inline-flex; align-items:center; gap:3px; font-size:10px; font-weight:800; color:${escuro ? '#166534' : '#86efac'}; border:1px solid ${escuro ? 'rgba(22,101,52,0.45)' : 'rgba(134,239,172,0.45)'}; border-radius:999px; padding:1px 7px; margin-left:6px; vertical-align:middle; white-space:nowrap;">✓ ANP</span>`;
    }
    return `<span title="Não foi localizado no registro de revendedores da ANP deste município" style="display:inline-flex; align-items:center; font-size:10px; font-weight:600; color:${escuro ? '#737373' : '#94a3b8'}; border:1px solid ${escuro ? 'rgba(0,0,0,0.18)' : 'rgba(148,163,184,0.35)'}; border-radius:999px; padding:1px 7px; margin-left:6px; vertical-align:middle; white-space:nowrap;">não confirmado na ANP</span>`;
}

function posicionarUsuario(lat, lng) {
    if (!mapa || typeof L === 'undefined') return;
    if (marcadorUsuario) mapa.removeLayer(marcadorUsuario);
    const icon = L.divIcon({
        className: '',
        html: '<div style="width:16px; height:16px; border-radius:50%; background:#2196f3; border:3px solid #fff; box-shadow:0 0 0 4px rgba(33,150,243,0.25);"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
    });
    marcadorUsuario = L.marker([lat, lng], { icon, zIndexOffset: 400 }).addTo(mapa);
    marcadorUsuario.bindPopup('Você está aqui');
}

function desenharMarcadorPosto(p) {
    const infoBandeira = bandeiraPostoInfo(p);
    const larguraMarcador = infoBandeira.logo ? 50 : 32;
    const icon = L.divIcon({
        className: '',
        html: seloBandeiraHtml(p, 32),
        iconSize: [larguraMarcador, 32],
        iconAnchor: [larguraMarcador / 2, 16]
    });
    const m = L.marker([p.lat, p.lng], {
        icon, zIndexOffset: 200,
        title: `${(p && p.nome) || 'Posto'} — ${infoBandeira.rotulo}`,
        alt: `${(p && p.nome) || 'Posto'} — ${infoBandeira.rotulo}`
    });
    const idxPosto = (typeof postosProximos !== 'undefined' && Array.isArray(postosProximos)) ? postosProximos.indexOf(p) : -1;
    const precoLocal = ultimoPrecoRegistradoPosto(p);
    const precoHtml = precoLocal
        ? `<div style="font-size:10px; color:#166534; margin-top:7px; padding:5px 7px; background:rgba(22,101,52,0.08); border-radius:6px;"><i class="fas fa-tag" style="font-size:10px;"></i> <strong>${precoLocal.tipo === 'bandeira' ? 'Preço da bandeira (seu registro)' : 'Seu último preço neste posto'}:</strong> ${formatarPrecoPosto(precoLocal)}</div>`
        : `<div style="font-size:10px; color:#595959; margin-top:7px;">Sem preço seu neste posto. ${idxPosto >= 0 ? `<a href="#" onclick="event.preventDefault(); registrarPrecoPostoRapido(${idxPosto})" style="color:#0a7c8a; font-weight:700;">Registrar preço</a>` : ''}</div>`;
    m.bindPopup(`<div style="font-family:sans-serif; min-width:190px;">
        <div style="display:flex; align-items:center; gap:8px;">
            ${seloBandeiraHtml(p, 34)}
            <div style="font-weight:700; font-size:13px; color:#111;">${escapeHtml(p.nome)}${seloANPHtml(p, true)}</div>
        </div>
        ${badgeBandeiraHtml(p, false, { selo: false })}
        ${p.endereco ? `<div style="font-size:10px; color:#595959; margin-top:4px;">${escapeHtml(p.endereco)}</div>` : ''}
        ${p.anpConfirmado && p.anpNome ? `<div style="font-size:10px; color:#595959; margin-top:2px;">Registro ANP: ${escapeHtml(p.anpNome)}${p.anpBandeira ? ' · distribuidora ' + escapeHtml(p.anpBandeira) : ''}</div>` : ''}
        ${Array.isArray(p.produtos) && p.produtos.length ? `<div style="font-size:10px; color:#595959; margin-top:2px;">Produtos (ANP): ${escapeHtml(p.produtos.join(', '))}</div>` : ''}
        ${p.horario ? `<div style="font-size:10px; color:#595959;"><i class="far fa-clock"></i> ${escapeHtml(p.horario)}</div>` : ''}
        ${precoHtml}
        <div style="font-size:10px; color:#595959; margin-top:5px;">${formatarDistancia(p.dist)} de você</div>
        <div style="display:flex; gap:8px; margin-top:6px; flex-wrap:wrap;">
            <a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener" style="font-size:11px; color:#0a7c8a; font-weight:700;">Traçar rota</a>
            <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((p.nome || 'posto') + ' ' + (p.endereco || ''))}" target="_blank" rel="noopener" style="font-size:11px; color:#555;">Ver no Maps</a>
        </div>
        <div style="font-size:11px; color:#595959; margin-top:6px; line-height:1.3;">Preço em tempo real por posto não está disponível por API pública gratuita. O app mostra só preços que você registrou.</div>
    </div>`);
    m.addTo(mapa);
    postosMarkers.push(m);
}

// Enquadra o mapa no usuário + postos (abastecimentos continuam no mapa,
// mas não empurram o zoom para longe da região que o usuário quer ver).
function ajustarVisaoMapa() {
    if (!mapa || _postosAreaManual) return;
    const pts = [];
    if (marcadorUsuario) { const ll = marcadorUsuario.getLatLng(); pts.push([ll.lat, ll.lng]); }
    postosMarkers.forEach(m => { const ll = m.getLatLng(); pts.push([ll.lat, ll.lng]); });
    if (pts.length > 1) mapa.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
    else if (pts.length === 1) mapa.setView(pts[0], 14);
}

function focarPosto(i) {
    const p = postosProximos[i];
    if (!p || !mapa) return;
    mapa.setView([p.lat, p.lng], 16);
    if (postosMarkers[i]) postosMarkers[i].openPopup();
}

function renderizarListaPostos(postos) {
    const el = document.getElementById('postos-info');
    if (!el) return;
    if (!postos.length) {
        el.innerHTML = `
            <div style="text-align:center; padding:14px; color:#94a3b8; font-size:11px;">
                <i class="fas fa-gas-pump" style="opacity:0.4;"></i> Nenhum posto mapeado neste raio.
                <div style="font-size:11px; margin-top:4px;">Dados do OpenStreetMap + registro de revendedores da ANP — tente aumentar o raio.</div>
            </div>`;
        return;
    }
    const top = postos.slice(0, POSTOS_MAX_LISTA);
    const refANP = referenciaPrecosANP();
    const fmtPreco = (x) => 'R$ ' + Number(x).toFixed(2).replace('.', ',');
    const linhasANP = refANP ? PRODUTOS_ANP
        .filter(([chave]) => refANP.precos[chave])
        .map(([chave, rotulo]) => {
            const d = refANP.precos[chave];
            return `<div style="display:flex; justify-content:space-between; gap:8px; padding:2px 0;">
                <span>${rotulo}</span>
                <span><strong style="color:#fff;">${fmtPreco(d[0])}</strong> <span style="color:#94a3b8;">(${fmtPreco(d[1])}–${fmtPreco(d[2])})</span></span>
            </div>`;
        }).join('') : '';
    const bannerANP = refANP ? `
        <div style="background:rgba(0,242,255,0.05); border:1px solid rgba(0,242,255,0.15); border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:10px; color:#cbd5e1; line-height:1.5;">
            <strong style="color:var(--accent);">Referência ANP — ${escapeHtml(refANP.rotulo)}</strong>
            (${formatarSemanaANP(refANP.semana)})
            <div style="margin-top:4px;">${linhasANP}</div>
            <div style="font-size:10px; color:#94a3b8; margin-top:4px;">Média (e faixa) dos postos pesquisados pela ANP; o preço de cada posto pode variar. Toque em "Registrar preço" para informar o valor real.</div>
        </div>` : '';
    el.innerHTML = bannerANP + `
        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; letter-spacing:1px; margin-bottom:8px;">
            <i class="fas fa-gas-pump"></i> Postos próximos (${postos.length})${postosSemLocalizacao ? ' — referência: São Paulo (sem sua localização)' : ''}
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
            ${top.map((p, i) => {
                const precoLocal = ultimoPrecoRegistradoPosto(p);
                const precoTxt = precoLocal ? formatarPrecoPosto(precoLocal) : '';
                return `
                <div onclick="focarPosto(${i})" style="display:flex; align-items:flex-start; gap:10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:8px 10px; cursor:pointer;">
                    <div style="margin-top:2px;">${seloBandeiraHtml(p, 34)}</div>
                    <div style="flex:1; min-width:0;">
                        <div style="font-size:11px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.nome)}${seloANPHtml(p, false)}</div>
                        ${badgeBandeiraHtml(p, true, { selo: false })}
                        <div style="font-size:11px; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">${escapeHtml(p.endereco || 'Endereço não informado no mapa')}</div>
                        ${Array.isArray(p.produtos) && p.produtos.length ? `<div style="font-size:11px; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">${escapeHtml(p.produtos.join(' · '))}</div>` : ''}
                        ${precoTxt
                            ? `<div style="font-size:11px; color:#86efac; margin-top:3px;"><i class="fas fa-tag" style="font-size:10px;"></i> ${precoLocal.tipo === 'bandeira' ? 'Preço da bandeira (seu registro)' : 'Seu preço'}: ${precoTxt}</div>`
                            : `<div style="font-size:11px; color:#94a3b8; margin-top:3px;">${refANP ? `Ref. ANP: ${PRODUTOS_ANP.filter(([c]) => refANP.precos[c]).map(([c, r]) => `${r.replace('Gasolina ', 'Gas. ')} ${fmtPreco(refANP.precos[c][0])}`).join(' · ')} · ` : 'Sem preço registrado. '}<a href="#" onclick="event.preventDefault(); event.stopPropagation(); registrarPrecoPostoRapido(${i})" style="color:#67e8f9; font-weight:700;">Registrar preço</a></div>`}
                    </div>
                    <div style="text-align:right; flex:0 0 auto;">
                        <div style="font-size:10px; font-weight:700; color:var(--accent);">${formatarDistancia(p.dist)}</div>
                    </div>
                </div>`; }).join('')}
        </div>
        ${postos.length > top.length ? `<div style="font-size:11px; color:#94a3b8; text-align:center; margin-top:6px;">+${postos.length - top.length} postos no mapa</div>` : ''}
        <div style="font-size:10px; color:#94a3b8; text-align:center; margin-top:8px; line-height:1.4;">Dados © OpenStreetMap (Overpass API) + registro de revendedores da ANP. ✓ ANP = posto confirmado no registro oficial do município; ponto sem nome no mapa e sem registro na ANP não é exibido. Bandeira conforme o mapa ou a distribuidora registrada na ANP. Logotipos das bandeiras pertencem aos respectivos donos e são exibidos só para identificar os postos, sem afiliação ou endosso. Preços em tempo real por posto não têm API pública gratuita; o app mostra o último preço registrado por você.</div>`;
}

function desenharPostos(lista) {
    if (!mapa) {
        // Tenta inicializar o mapa se ainda não foi criado
        if (typeof inicializarMapa === 'function') {
            try { inicializarMapa(); } catch(e){}
        }
        if (!mapa) {
            // Se ainda não tem mapa, agenda para desenhar assim que ele ficar pronto
            if (lista && lista.length) {
                setTimeout(() => { try { desenharPostos(lista); } catch(e){} }, 800);
            }
            return;
        }
    }
    postosMarkers.forEach(m => { try { mapa.removeLayer(m); } catch(e){} });
    postosMarkers = [];
    lista.forEach(p => { try { desenharMarcadorPosto(p); } catch (e) {} });
    ajustarVisaoMapa();
}

function carregarPostosEmLocal(lat, lng, raio, el, forcar) {
    const geracao = ++_postosReqGeracao;
    const chaveArea = `${lat.toFixed(3)},${lng.toFixed(3)},${raio}`;

    if (!mapa) {
        if (typeof inicializarMapa === 'function') {
            try { inicializarMapa(); } catch(e){}
        }
        if (!mapa && typeof L !== 'undefined') {
            // Leaflet pode estar carregando
            setTimeout(() => {
                if (typeof inicializarMapa === 'function') { try { inicializarMapa(); } catch(e){} }
                if (mapa) { try { mapa.invalidateSize(); } catch(e){} }
                if (typeof carregarPostosEmLocal === 'function') carregarPostosEmLocal(lat, lng, raio, el, forcar);
            }, 400);
            if (el && (!el.innerHTML || !el.innerHTML.includes('Inicializando'))) el.innerHTML = `<div style="text-align:center; padding:14px; color:#94a3b8; font-size:11px;"><i class="fas fa-spinner fa-spin"></i> Inicializando mapa...</div>`;
            return;
        }
        if (!mapa) {
            if (el) el.innerHTML = `<div style="text-align:center; padding:14px; color:var(--warning); font-size:11px;">
                <i class="fas fa-triangle-exclamation"></i> Mapa indisponível. Buscando postos mesmo assim...
            </div>`;
        }
    }

    if (mapa) {
        try { posicionarUsuario(lat, lng); } catch(e){}
    } else {
        // Sem mapa mas mesmo assim vamos buscar e mostrar na lista
        if (marcadorUsuario && typeof mapa !== 'undefined' && mapa) { try { mapa.removeLayer(marcadorUsuario); } catch(e){} }
        marcadorUsuario = null;
    }

    // Já temos esse raio na tela? Só reenquadra, sem nova consulta.
    if (!forcar && postosCarregadoPara === chaveArea && postosProximos.length) {
        postosCarregando = false;
        ajustarVisaoMapa();
        return;
    }

    const chave = chaveCachePostos(lat, lng, raio);
    const cache = cacheGet(chave);
    let postos = null;

    // Expurgo: nao acumular uma chave permanente por area visitada.
    try {
        const chavesPostos = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('geox_postos_') && k !== chave) chavesPostos.push(k);
        }
        chavesPostos.slice(0, Math.max(0, chavesPostos.length - 4)).forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    if (!forcar && cache && (Date.now() - (cache.ts || 0)) < POSTOS_CACHE_TTL_MS) {
        // Distancia cacheada era da origem antiga: recalcula para a atual.
        postos = (cache.postos || []).map(p => ({ ...p, dist: distanciaMetros(lat, lng, p.lat, p.lng) }));
    }

    // Registro da ANP do município em paralelo com o OSM. Nunca rejeita:
    // falha vira null e cruzarPostosANP mantém a lista do mapa como está
    // (sem selos, sem esconder nada). O cache guarda a lista crua do OSM;
    // o cruzamento é refeito a cada exibição com o registro ANP em cache.
    const promessaANP = obterPostosANPArea(lat, lng);

    if (postos) {
        promessaANP.then(anp => {
            if (geracao !== _postosReqGeracao) return;
            finalizarCarregamentoPostos(cruzarPostosANP(postos, anp, lat, lng, raio), chaveArea, el);
        });
        return;
    }

    if (el) el.innerHTML = `<div style="text-align:center; padding:14px; color:#94a3b8; font-size:11px;"><i class="fas fa-spinner fa-spin"></i> Buscando postos por perto...</div>`;

    Promise.all([buscarPostosOverpass(lat, lng, raio), promessaANP]).then(([lista, anp]) => {
        if (geracao !== _postosReqGeracao) return; // resposta antiga nao vence a nova
        try {
            cacheSet(chave, { ts: Date.now(), postos: lista });
            finalizarCarregamentoPostos(cruzarPostosANP(lista, anp, lat, lng, raio), chaveArea, el);
        } catch (e) {
            postosCarregando = false;
            if (typeof AGXLogger !== 'undefined') AGXLogger.error('carregarPostosEmLocal.render', e.message, { stack: e.stack });
        }
    }).catch(e => {
        if (geracao !== _postosReqGeracao) return;
        // Falhou na rede: usa cache vencido se existir; senão mostra erro (sem travar o flag).
        if (typeof AGXLogger !== 'undefined') AGXLogger.error('carregarPostosEmLocal.fetch', e.message || String(e));
        if (cache && Array.isArray(cache.postos) && cache.postos.length) {
            const recalc = cache.postos.map(p => ({ ...p, dist: distanciaMetros(lat, lng, p.lat, p.lng) }));
            promessaANP.then(anp => {
                if (geracao !== _postosReqGeracao) return;
                finalizarCarregamentoPostos(cruzarPostosANP(recalc, anp, lat, lng, raio), chaveArea, el);
                if (el) el.insertAdjacentHTML('afterbegin', `<div style="text-align:center; padding:8px; color:#94a3b8; font-size:11px;"><i class="fas fa-clock"></i> Sem internet — mostrando postos salvos ${formatarIdadeCache(cache.ts)}.</div>`);
            });
            return;
        }
        postosCarregando = false;
        if (el) el.innerHTML = `
            <div style="text-align:center; padding:14px; color:#94a3b8; font-size:11px;">
                <i class="fas fa-triangle-exclamation" style="color:var(--warning);"></i> Não foi possível buscar os postos agora.
                <div style="font-size:11px; margin-top:4px;">As instâncias do OpenStreetMap podem estar sobrecarregadas. Tente de novo em alguns segundos.</div>
                <button class="btn-main" onclick="carregarPostosProximos(true)" style="font-size:10px; padding:6px 12px; margin-top:8px;">Tentar de novo</button>
            </div>`;
    });
}

function formatarIdadeCache(ts) {
    if (!ts) return '';
    const min = Math.round((Date.now() - ts) / 60000);
    if (min < 60) return `de ${min} min atrás`;
    const h = Math.round(min / 60);
    if (h < 48) return `de ${h} h atrás`;
    return `de ${Math.round(h / 24)} dias atrás`;
}

function finalizarCarregamentoPostos(postos, chaveArea, el) {
    if (!Array.isArray(postos)) postos = [];
    // Confirmados na ANP primeiro (por distância); não confirmados no fim.
    // Sem cruzamento (ANP fora), anpConfirmado é undefined e vale só a distância.
    postos.sort((a, b) => ((a.anpConfirmado === false) - (b.anpConfirmado === false)) || (a.dist - b.dist));
    postosProximos = postos.slice(0, POSTOS_MAX_MAPA);
    postosCarregadoPara = chaveArea;
    desenharPostos(postosProximos);
    renderizarListaPostos(postosProximos);
    postosCarregando = false;
    // Com os postos confirmados na mão, abastecimento sem nome pode ganhar
    // o nome do posto perto do ponto (popup) e o aviso "Confirmar posto"
    // da lista passa a enxergar quem está longe de posto confirmado.
    try {
        if (typeof abastecimentos !== 'undefined' && abastecimentos.some(a => a.geo && a.geo.lat)) {
            renderizarMapaAbastecimentos(true);
        }
        const listaAbast = document.getElementById('maint-combustivel');
        if (listaAbast && listaAbast.innerHTML && typeof renderizarAbastecimentos === 'function') {
            renderizarAbastecimentos();
        }
    } catch (e) {}
    if (typeof AGXLogger !== 'undefined') {
        AGXLogger.log('POSTOS_OK', `${postosProximos.length} postos`, {
            area: chaveArea,
            mapa: !!mapa,
            marcadores: postosMarkers.length,
            lista: !!document.getElementById('postos-info')
        });
    }
}

// `forcar = true` ignora cache e refaz a consulta (botão / troca de raio).
let _postosAreaManual = false;
function buscarPostosNestaArea() {
    if (!mapa) { inicializarMapa(); return; }
    const c = mapa.getCenter();
    const raioSel = document.getElementById('sel-raio-postos');
    const raio = parseInt(raioSel && raioSel.value, 10) || 5000;
    _postosAreaManual = true;
    Promise.all([carregarPrecosANP(), identificarMunicipioANP(c.lat, c.lng)])
        .then(() => { if (postosProximos.length) renderizarListaPostos(postosProximos); }).catch(() => {});
    carregarPostosEmLocal(c.lat, c.lng, raio, document.getElementById('postos-info'), true);
}
function carregarPostosProximos(forcar) {
    _postosAreaManual = false;
    if (postosCarregando && !forcar) return;
    const el = document.getElementById('postos-info');
    const raioSel = document.getElementById('sel-raio-postos');
    const raio = parseInt(raioSel && raioSel.value, 10) || 5000;

    if (!navigator.geolocation) {
        if (el) el.innerHTML = `<div style="text-align:center; padding:14px; color:#94a3b8; font-size:11px;">Este navegador não dá acesso à localização. Usando São Paulo como referência.</div>`;
        carregarPostosEmLocal(-23.55, -46.63, raio, el, true);
        return;
    }

    postosCarregando = true;
    navigator.geolocation.getCurrentPosition((pos) => {
        postosSemLocalizacao = false;
        Promise.all([carregarPrecosANP(), identificarMunicipioANP(pos.coords.latitude, pos.coords.longitude)])
            .then(() => { if (postosProximos.length) renderizarListaPostos(postosProximos); })
            .catch(() => {});
        try {
            if (typeof AGXLogger !== 'undefined') AGXLogger.log('POSTOS_GEO', 'localizacao obtida', { area: pos.coords.latitude.toFixed(2) + ',' + pos.coords.longitude.toFixed(2), raio: raio });
            carregarPostosEmLocal(pos.coords.latitude, pos.coords.longitude, raio, el, forcar);
        } catch (e) {
            postosCarregando = false;
            if (typeof AGXLogger !== 'undefined') AGXLogger.error('carregarPostosProximos.geo', e.message, { stack: e.stack });
        }
    }, () => {
        postosCarregando = false;
        postosSemLocalizacao = true;
        municipioAtualANP = { estado: 'SAO PAULO', municipio: 'SAO PAULO', uf: 'SP' };
        carregarPrecosANP().then(() => { if (postosProximos.length) renderizarListaPostos(postosProximos); }).catch(() => {});
        if (typeof AGXLogger !== 'undefined') AGXLogger.log('POSTOS_GEO', 'localizacao negada/indisponivel — usando Sao Paulo');
        if (el) el.innerHTML = `<div style="text-align:center; padding:10px; color:#94a3b8; font-size:11px;"><i class="fas fa-location-dot" style="opacity:0.5;"></i> Sem localização — mostrando postos em São Paulo.</div>`;
        if (!postosAvisoGeoMostrado) {
            postosAvisoGeoMostrado = true;
            showToast('Sem localização. Exibindo postos em São Paulo.', 'warning');
        }
        carregarPostosEmLocal(-23.55, -46.63, raio, el, true);
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 });
}

// ==========================================
// SIMPLICIDADE + ECONOMIA + LEMBRETES
// ==========================================
function mostrarPrimeiraVez() {
    if (localStorage.getItem('geox_onboarding_visto')) return;
    const semVeiculo = !(typeof getVeiculos === 'function' && getVeiculos().length);
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'modal-boas-vindas';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Bem-vindo ao AutoGestão X');
    modal.innerHTML = `
        <div class="modal-content glass-card" style="max-width:420px; max-height:85vh; overflow-y:auto; padding:22px;">
            <h4 style="margin:0 0 6px; color:var(--accent);">Bem-vindo ao AutoGestão X</h4>
            <p style="font-size:12px; color:#94a3b8; margin:0 0 14px;">Ele cuida do seu carro em três frentes: diagnóstico, manutenção e gastos. Você pode usar sem scanner também.</p>
            <div style="font-size:12px; line-height:1.7;">
                <p><strong style="color:var(--accent);">1. Tem um scanner OBD2?</strong><br>
                Plugue o adaptador na entrada OBD2 do carro (geralmente embaixo do painel, perto dos pedais), ligue a ignição e toque em <strong>Conectar ao carro</strong> na aba Diagnóstico. Precisa ser Bluetooth <strong>BLE</strong> — adaptador Bluetooth comum (clássico) não aparece no navegador.</p>
                <p><strong style="color:var(--accent);">2. Não tem scanner?</strong><br>
                Sem problema: registre abastecimentos e manutenções com a quilometragem do painel. É esse KM que o app usa para avisar quando cada serviço vence.</p>
                <p><strong style="color:var(--accent);">3. Seus dados ficam com você</strong><br>
                Tudo fica neste aparelho. Se quiser sincronizar, conecte seu Google Drive em Perfil → Configurações.</p>
            </div>
            ${semVeiculo ? `
            <button class="btn-main" style="width:100%; margin-top:14px;" onclick="fecharPrimeiraVez(true)">Cadastrar meu carro</button>
            <button class="btn-main" style="width:100%; margin-top:8px; background:var(--glass); color:#fff; border:1px solid rgba(255,255,255,0.1);" onclick="fecharPrimeiraVez()">Agora não</button>`
            : `<button class="btn-main" style="width:100%; margin-top:14px;" onclick="fecharPrimeiraVez()">Entendi, vamos lá</button>`}
        </div>`;
    document.body.appendChild(modal);
}
function fecharPrimeiraVez(cadastrar) {
    localStorage.setItem('geox_onboarding_visto', '1');
    document.getElementById('modal-boas-vindas')?.remove();
    // Banner do scanner só entra depois que a primeira vez se resolve.
    if (typeof atualizarBannerScanner === 'function') atualizarBannerScanner();
    if (cadastrar) {
        nav('profile');
        const secao = document.getElementById('secao-perfil-veiculo');
        if (secao) secao.open = true;
        const form = document.getElementById('card-form-veiculo');
        if (form && form.classList.contains('hidden')) toggleFormVeiculo();
    }
}

// Consumo médio real a partir dos abastecimentos com KM (tanque a tanque).
function consumoMedioReal() {
    const lista = (typeof abastecimentos !== 'undefined' ? abastecimentos : [])
        .filter(a => a.km > 0 && a.litros > 0)
        .sort((a, b) => a.km - b.km);
    if (lista.length < 2) return null;
    const kmRodados = lista[lista.length - 1].km - lista[0].km;
    const litros = lista.slice(1).reduce((s, a) => s + a.litros, 0);
    if (kmRodados <= 0 || litros <= 0) return null;
    return kmRodados / litros;
}
function custoPorKm() {
    const lista = (typeof abastecimentos !== 'undefined' ? abastecimentos : [])
        .filter(a => a.km > 0).sort((a, b) => a.km - b.km);
    if (lista.length < 2) return null;
    const kmRodados = lista[lista.length - 1].km - lista[0].km;
    if (kmRodados <= 0) return null;
    const gastoComb = lista.reduce((s, a) => s + (a.custoTotal || 0), 0);
    const gastoMaint = (typeof registrosManutencao !== 'undefined' ? registrosManutencao : [])
        .filter(r => r.km >= lista[0].km && r.km <= lista[lista.length - 1].km)
        .reduce((s, r) => s + (r.custoPeca || 0) + (r.custoMao || 0), 0);
    if (gastoComb <= 0) return null;
    return { total: (gastoComb + gastoMaint) / kmRodados, combustivel: gastoComb / kmRodados, manutencao: gastoMaint / kmRodados, kmRodados };
}
async function renderizarEconomia() {
    const el = document.getElementById('dash-economia');
    if (!el) return;
    await carregarPrecosANP();
    const ref = referenciaPrecosANP();
    const fmt = (x) => 'R$ ' + Number(x).toFixed(2).replace('.', ',');
    let html = '<div style="font-size:10px; color:var(--accent); text-transform:uppercase; font-weight:800; letter-spacing:1px; margin-bottom:8px;"><i class="fas fa-piggy-bank"></i> Economia</div>';
    if (ref && ref.precos.gasolina && ref.precos.etanol) {
        const g = ref.precos.gasolina[0], e = ref.precos.etanol[0];
        const paridade = e / g;
        const consumo = consumoMedioReal();
        // Com consumo real em gasolina, etanol rende ~70% disso (estimativa
        // declarada); sem histórico, usa a regra dos 70% como referência.
        const valeEtanol = paridade < 0.70;
        html += `<div style="font-size:12px; line-height:1.6;">
            <strong>Etanol ou gasolina em ${escapeHtml(ref.rotulo)}?</strong><br>
            Gasolina ${fmt(g)} · Etanol ${fmt(e)} (${formatarSemanaANP(ref.semana)}, ANP)<br>
            O etanol está a <strong>${Math.round(paridade * 100)}%</strong> do preço da gasolina —
            <strong style="color:${valeEtanol ? 'var(--success)' : 'var(--warning)'};">${valeEtanol ? 'vale abastecer com etanol' : 'vale abastecer com gasolina'}</strong>
            ${consumo ? `<br><span style="color:#94a3b8; font-size:11px;">Seu consumo médio registrado: ${consumo.toFixed(1).replace('.', ',')} km/L. Custo estimado: gasolina ${fmt(g / consumo)}/km · etanol ${fmt(e / (consumo * 0.7))}/km.</span>` : '<span style="color:#94a3b8; font-size:11px;">(regra dos 70%; registre abastecimentos com KM para o cálculo usar seu consumo real)</span>'}
        </div>`;
    } else {
        html += '<div style="font-size:12px; color:#94a3b8;">Preços de referência da ANP indisponíveis no momento.</div>';
    }
    const cpk = custoPorKm();
    if (cpk) {
        html += `<div style="font-size:12px; line-height:1.6; margin-top:10px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.06);">
            <strong>Seu custo por km: ${fmt(cpk.total)}</strong>
            <span style="color:#94a3b8; font-size:11px;">(combustível ${fmt(cpk.combustivel)} + manutenção ${fmt(cpk.manutencao)}, em ${cpk.kmRodados.toLocaleString('pt-BR')} km registrados)</span>
        </div>`;
    }
    el.innerHTML = html;
}

// Lembretes: manutenções vencendo por KM (usa o KM manual mais recente) ou
// por tempo, a partir do catálogo e do último registro de cada item.
function proximasManutencoes() {
    const kmAtual = getKmAtual();
    const hoje = new Date();
    const avisos = [];
    CATALOGO_MANUTENCAO.forEach(cat => {
        const regs = registrosManutencao.filter(r => registroDoCatalogo(r, cat))
            .sort((a, b) => new Date(b.data) - new Date(a.data));
        const ultimo = regs[0];
        if (!ultimo) return;
        if (cat.intervaloKm && ultimo.km > 0 && kmAtual > 0) {
            const venceKm = ultimo.km + cat.intervaloKm;
            const faltam = venceKm - kmAtual;
            if (faltam <= 1000) avisos.push({ nome: cat.nome, texto: faltam <= 0
                ? `vencida há ${Math.abs(faltam).toLocaleString('pt-BR')} km (era aos ${venceKm.toLocaleString('pt-BR')} km)`
                : `vence em ${faltam.toLocaleString('pt-BR')} km (aos ${venceKm.toLocaleString('pt-BR')} km)`,
                urgente: faltam <= 0 });
        }
        if (cat.intervaloMeses && ultimo.data) {
            const vence = new Date(ultimo.data + 'T12:00:00');
            vence.setMonth(vence.getMonth() + cat.intervaloMeses);
            const dias = Math.round((vence - hoje) / 86400000);
            if (dias <= 30) avisos.push({ nome: cat.nome, texto: dias <= 0
                ? `vencida há ${Math.abs(dias)} dias por tempo`
                : `vence em ${dias} dias por tempo`, urgente: dias <= 0 });
        }
    });
    return avisos;
}
function renderizarLembretes() {
    const el = document.getElementById('dash-lembretes');
    if (!el) return;
    const avisos = proximasManutencoes();
    const kmAtual = getKmAtual();
    let html = '<div style="font-size:10px; color:var(--accent); text-transform:uppercase; font-weight:800; letter-spacing:1px; margin-bottom:8px;"><i class="fas fa-bell"></i> Lembretes</div>';
    if (!avisos.length) {
        html += `<div style="font-size:12px; color:#94a3b8;">Nenhuma manutenção vencendo ${kmAtual ? `com o odômetro em ${kmAtual.toLocaleString('pt-BR')} km` : ''}. Registre manutenções com o KM para o app acompanhar os prazos.</div>`;
    } else {
        html += avisos.map(a => `<div style="font-size:12px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
            <i class="fas ${a.urgente ? 'fa-exclamation-circle' : 'fa-clock'}" style="color:${a.urgente ? 'var(--danger)' : 'var(--warning)'};"></i>
            <strong>${escapeHtml(a.nome)}</strong> — ${escapeHtml(a.texto)}</div>`).join('');
    }
    if ('Notification' in window && Notification.permission === 'default') {
        html += `<button class="btn-main" style="margin-top:10px; font-size:11px; padding:8px;" onclick="ativarNotificacoes()">Receber aviso no celular</button>`;
    }
    el.innerHTML = html;
}
async function ativarNotificacoes() {
    if (!('Notification' in window)) { showToast('Este navegador não suporta notificações.', 'warning'); return; }
    const permissao = await Notification.requestPermission();
    if (permissao === 'granted') {
        showToast('Notificações ativadas. Avisaremos quando uma manutenção vencer.', 'success');
        verificarNotificarManutencoes();
    }
    renderizarLembretes();
}
function verificarNotificarManutencoes() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const avisos = proximasManutencoes().filter(a => a.urgente);
    if (!avisos.length) return;
    const chave = 'geox_notif_' + avisos.map(a => a.nome).join('|');
    if (localStorage.getItem(chave)) return;
    localStorage.setItem(chave, new Date().toISOString());
    new Notification('AutoGestão X — manutenção vencida', {
        body: avisos.map(a => `${a.nome}: ${a.texto}`).join('\n')
    });
}
document.addEventListener('DOMContentLoaded', () => {
    mostrarPrimeiraVez();
    renderizarEconomia();
    renderizarLembretes();
    verificarNotificarManutencoes();
});
