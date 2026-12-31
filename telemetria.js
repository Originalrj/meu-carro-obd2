// =============================================
// telemetria.js — Métricas anônimas de melhoria (opt-in)
//
// Só coleta com consentimento explícito do usuário (desligado por padrão)
// e só envia quando TELEMETRIA_ENDPOINT estiver configurado. Sem endpoint,
// os eventos ficam numa fila local limitada e nada sai do aparelho.
//
// O que PODE ser coletado (lista branca abaixo): versão do app, tipo de
// transporte (BLE/serial), protocolo OBD detectado, contagem de sensores
// suportados, telas usadas e mensagens de erro truncadas.
// O que NUNCA é coletado: nome, e-mail, placa, VIN, localização, preços,
// abastecimentos ou qualquer dado do veículo/usuário.
// =============================================

// Preencher com a URL do coletor (ex.: Cloudflare Worker) quando existir.
const TELEMETRIA_ENDPOINT = 'https://autogestaox-telemetria.welberty-virissimo.workers.dev';
const TELEMETRIA_VERSAO_APP = '2026.12';

const _TELEMETRIA_CHAVES_PERMITIDAS = [
    'transporte', 'protocolo', 'sensoresSuportados', 'tela', 'erro', 'duracaoMs'
];

function telemetriaConsentida() {
    return localStorage.getItem('geox_telemetria_consent') === 'sim';
}
function definirConsentimentoTelemetria(sim) {
    localStorage.setItem('geox_telemetria_consent', sim ? 'sim' : 'nao');
    if (!sim) localStorage.removeItem('geox_telemetria_fila');
    atualizarUITelemetria();
    showToast(sim
        ? 'Obrigado! Métricas anônimas ativadas — nenhum dado pessoal é coletado.'
        : 'Métricas anônimas desativadas e fila local apagada.', 'info');
}
function registrarEventoTelemetria(tipo, dados) {
    if (!telemetriaConsentida()) return;
    const evento = {
        tipo: String(tipo || '').slice(0, 40),
        versaoApp: TELEMETRIA_VERSAO_APP,
        plataforma: /Android/i.test(navigator.userAgent) ? 'android'
            : /iPhone|iPad/i.test(navigator.userAgent) ? 'ios' : 'outro',
        em: new Date().toISOString()
    };
    if (dados) {
        for (const chave of _TELEMETRIA_CHAVES_PERMITIDAS) {
            if (dados[chave] !== undefined) {
                evento[chave] = (typeof dados[chave] === 'string')
                    ? dados[chave].slice(0, 120) : dados[chave];
            }
        }
    }
    let fila = [];
    try { fila = JSON.parse(localStorage.getItem('geox_telemetria_fila') || '[]'); } catch (e) {}
    fila.push(evento);
    if (fila.length > 200) fila = fila.slice(-200);
    try { localStorage.setItem('geox_telemetria_fila', JSON.stringify(fila)); } catch (e) {}
    enviarTelemetria();
}
function enviarTelemetria() {
    if (!TELEMETRIA_ENDPOINT || !telemetriaConsentida() || !navigator.onLine) return;
    let fila = [];
    try { fila = JSON.parse(localStorage.getItem('geox_telemetria_fila') || '[]'); } catch (e) {}
    if (!fila.length) return;
    const corpo = JSON.stringify({ eventos: fila });
    const ok = navigator.sendBeacon
        ? navigator.sendBeacon(TELEMETRIA_ENDPOINT, new Blob([corpo], { type: 'application/json' }))
        : false;
    if (ok) {
        localStorage.removeItem('geox_telemetria_fila');
    } else {
        fetch(TELEMETRIA_ENDPOINT, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: corpo, keepalive: true
        }).then(r => { if (r.ok) localStorage.removeItem('geox_telemetria_fila'); })
          .catch(() => {});
    }
}
function atualizarUITelemetria() {
    const el = document.getElementById('telemetria-status');
    if (!el) return;
    const consent = localStorage.getItem('geox_telemetria_consent');
    el.textContent = consent === 'sim' ? 'Ativado — obrigado por ajudar!'
        : consent === 'nao' ? 'Desativado'
        : 'Desativado (padrão)';
}
document.addEventListener('DOMContentLoaded', () => {
    atualizarUITelemetria();
    registrarEventoTelemetria('app_aberto');
});
window.addEventListener('online', enviarTelemetria);
