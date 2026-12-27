// =============================================
// verificacoes.js — Readiness, bateria/carga e termostato
// =============================================
// Monitores de prontidão (SAE J1979 PID 01, bytes B/C/D)
const MONITORES_READINESS = [
    // byte B: contínuos (suportado bits 0-2, incompleto bits 4-6)
    { nome: 'Falhas de combustão (misfire)', byte: 'B', sup: 0, inc: 4 },
    { nome: 'Sistema de combustível', byte: 'B', sup: 1, inc: 5 },
    { nome: 'Componentes gerais', byte: 'B', sup: 2, inc: 6 },
    // byte C suportado / D incompleto (gasolina)
    { nome: 'Catalisador', byte: 'CD', bit: 0 },
    { nome: 'Catalisador aquecido', byte: 'CD', bit: 1 },
    { nome: 'Evaporativo (canister)', byte: 'CD', bit: 2 },
    { nome: 'Ar secundário', byte: 'CD', bit: 3 },
    { nome: 'Ar-condicionado (refrigerante)', byte: 'CD', bit: 4 },
    { nome: 'Sensor de oxigênio', byte: 'CD', bit: 5 },
    { nome: 'Aquecedor do sensor O₂', byte: 'CD', bit: 6 },
    { nome: 'EGR / VVT', byte: 'CD', bit: 7 }
];
function decodificarReadiness(b, c, d) {
    if (b === undefined || b === null) return null;
    const diesel = (b & 0x08) !== 0;
    const itens = MONITORES_READINESS.map(m => {
        let suportado, incompleto;
        if (m.byte === 'B') {
            suportado = (b & (1 << m.sup)) !== 0;
            incompleto = (b & (1 << m.inc)) !== 0;
        } else {
            suportado = (c & (1 << m.bit)) !== 0;
            incompleto = (d & (1 << m.bit)) !== 0;
        }
        return { nome: m.nome, suportado, completo: suportado && !incompleto };
    }).filter(i => i.suportado);
    const incompletos = itens.filter(i => !i.completo);
    return { diesel, itens, incompletos: incompletos.length, total: itens.length };
}
function avaliarBateriaCarga() {
    const H = (typeof sensorHistory !== 'undefined') ? sensorHistory : null;
    const tensoes = H && Array.isArray(H.tensaoBateria) ? H.tensaoBateria.filter(v => typeof v === 'number') : [];
    const rpms = H && Array.isArray(H.rpm) ? H.rpm : [];
    if (tensoes.length < 5) return null;
    const comMotor = tensoes.filter((v, i) => (rpms[i] || 0) > 400);
    const semMotor = tensoes.filter((v, i) => (rpms[i] || 0) <= 400);
    const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const carga = media(comMotor), repouso = media(semMotor);
    const minima = Math.min.apply(null, tensoes);
    const achados = [];
    if (carga !== null) {
        if (carga < 13.2) achados.push({ nivel: 'alerta', texto: `Tensão de carga baixa (${carga.toFixed(1)}V com motor ligado; esperado 13,8–14,8V). Alternador, regulador ou correia de acessórios a verificar.` });
        else if (carga > 15.0) achados.push({ nivel: 'alerta', texto: `Tensão de carga alta (${carga.toFixed(1)}V). Regulador do alternador pode estar sobrecarregando a bateria.` });
        else achados.push({ nivel: 'ok', texto: `Carga do alternador normal (${carga.toFixed(1)}V com motor ligado).` });
    }
    if (repouso !== null && repouso > 0) {
        if (repouso < 12.2) achados.push({ nivel: 'alerta', texto: `Bateria fraca em repouso (${repouso.toFixed(1)}V; saudável ≈12,6V). Pode falhar na partida, principalmente no frio.` });
        else achados.push({ nivel: 'ok', texto: `Bateria em repouso saudável (${repouso.toFixed(1)}V).` });
    }
    if (minima < 9.5 && minima > 0) achados.push({ nivel: 'alerta', texto: `Queda forte de tensão registrada (${minima.toFixed(1)}V) — típico de bateria no fim da vida ou mau contato nos bornes.` });
    return achados.length ? achados : null;
}
function avaliarTermostato() {
    const H = (typeof sensorHistory !== 'undefined') ? sensorHistory : null;
    if (!H || !Array.isArray(H.tempMotor) || !Array.isArray(H.timestamps)) return null;
    const temps = H.tempMotor, ts = H.timestamps;
    const validos = temps.map((t, i) => ({ t, ts: ts[i] })).filter(x => typeof x.t === 'number' && typeof x.ts === 'number');
    if (validos.length < 10) return null;
    const max = Math.max.apply(null, validos.map(x => x.t));
    const inicio = validos[0];
    const achados = [];
    if (max > 105) achados.push({ nivel: 'alerta', texto: `Temperatura chegou a ${max.toFixed(0)}°C — acima do normal. Verifique nível do arrefecimento, ventoinha e termostato.` });
    if (inicio.t < 40) {
        const atingiu = validos.find(x => x.t >= 85);
        const minutos = atingiu ? (atingiu.ts - inicio.ts) / 60000 : (validos[validos.length - 1].ts - inicio.ts) / 60000;
        if (!atingiu && minutos > 15) achados.push({ nivel: 'alerta', texto: `Motor não atingiu 85°C em ${minutos.toFixed(0)} min desde frio (máx. ${max.toFixed(0)}°C) — termostato pode estar travado aberto. Isso aumenta consumo e desgaste.` });
        else if (atingiu) achados.push({ nivel: 'ok', texto: `Aquecimento normal: 85°C em ${minutos.toFixed(0)} min desde a partida fria.` });
    } else if (max >= 85 && max <= 100) {
        achados.push({ nivel: 'ok', texto: `Temperatura de trabalho normal (máx. ${max.toFixed(0)}°C nesta sessão).` });
    }
    return achados.length ? achados : null;
}
function renderizarVerificacoes() {
    const el = document.getElementById('diag-verificacoes');
    if (!el) return;
    const partes = [];
    const r = window.__readiness;
    if (r && r.total) {
        const linhas = r.itens.map(i =>
            `<div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.04);">
                <span style="color:#cbd5e1;">${i.nome}</span>
                <span style="color:${i.completo ? 'var(--success)' : 'var(--warning)'};font-weight:700;">${i.completo ? '✓ completo' : '⏳ pendente'}</span></div>`).join('');
        partes.push(`<div style="margin-bottom:12px;">
            <div style="font-size:11px;font-weight:800;color:#93c5fd;margin-bottom:6px;"><i class="fas fa-clipboard-check"></i> Autotestes da ECU (readiness) — ${r.total - r.incompletos}/${r.total} completos</div>
            ${linhas}
            ${r.incompletos ? '<div style="font-size:10px;color:#fbbf24;margin-top:6px;">Monitor pendente significa que o autoteste ainda não rodou desde a última limpeza de códigos ou troca de bateria. Em carro à venda, isso pode indicar código apagado recentemente — rode alguns dias e confira de novo.</div>' : '<div style="font-size:10px;color:#94a3b8;margin-top:6px;">Todos os autotestes rodaram: nenhum código foi apagado recentemente.</div>'}
        </div>`);
    }
    const bloco = (titulo, icone, achados) => achados ? `<div style="margin-bottom:12px;">
        <div style="font-size:11px;font-weight:800;color:#93c5fd;margin-bottom:6px;"><i class="fas ${icone}"></i> ${titulo}</div>
        ${achados.map(a => `<div style="font-size:11px;color:${a.nivel === 'ok' ? '#cbd5e1' : '#fde68a'};padding:3px 0;">${a.nivel === 'ok' ? '✓' : '⚠'} ${a.texto}</div>`).join('')}
    </div>` : '';
    partes.push(bloco('Bateria e carga', 'fa-car-battery', avaliarBateriaCarga()));
    partes.push(bloco('Aquecimento e termostato', 'fa-thermometer-half', avaliarTermostato()));
    const dist = (typeof getSensorValue === 'function') ? getSensorValue('distDesdeDTC') : null;
    if (dist !== null && dist !== undefined) {
        partes.push(`<div style="font-size:11px;color:#cbd5e1;margin-bottom:12px;"><i class="fas fa-road"></i> Distância desde a última limpeza de códigos: <strong>${Number(dist).toLocaleString('pt-BR')} km</strong>${dist < 100 ? ' <span style="color:#fbbf24;">— limpeza recente, atenção em compra de usado.</span>' : ''}</div>`);
    }
    el.innerHTML = partes.filter(Boolean).length
        ? `<div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:14px;">${partes.join('')}</div>`
        : '';
}
