// Coletor de telemetria anônima do AutoGestao X (Cloudflare Worker, plano grátis).
// Recebe eventos opt-in e grava no KV. Não guarda IP nem dado pessoal.
export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': 'https://originalrj.github.io',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('ok', { headers: cors });
    let corpo;
    try { corpo = await request.json(); } catch { return new Response('json invalido', { status: 400, headers: cors }); }
    const eventos = Array.isArray(corpo.eventos) ? corpo.eventos.slice(0, 50) : [];
    const permitidas = ['tipo','versaoApp','plataforma','em','transporte','protocolo','sensoresSuportados','tela','erro','duracaoMs'];
    const limpos = eventos.map(e => {
      const o = {};
      for (const k of permitidas) if (e[k] !== undefined) o[k] = String(e[k]).slice(0, 120);
      return o;
    });
    if (limpos.length && env.TELEMETRIA) {
      const chave = 'ev:' + new Date().toISOString().slice(0, 13) + ':' + crypto.randomUUID();
      await env.TELEMETRIA.put(chave, JSON.stringify(limpos), { expirationTtl: 60 * 60 * 24 * 90 });
    }
    return new Response(JSON.stringify({ recebidos: limpos.length }), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
};
