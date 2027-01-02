// Coletor do AutoGestao X (Cloudflare Worker, plano grátis).
// 1) Telemetria anônima opt-in: POST / (JSON { eventos: [...] }) grava no KV.
//    Não guarda IP nem dado pessoal.
// 2) Proxy da ANP: GET /postos-anp?municipio=TATUI&uf=SP devolve os postos
//    revendedores registrados na ANP naquele município, em JSON enxuto.
//    A API oficial (revendedoresapi.anp.gov.br) não manda header CORS, então
//    o navegador não consegue chamá-la direto — este endpoint faz a ponte,
//    com CORS só para o app e cache de 24 h (o registro muda devagar).
const ORIGEM_APP = 'https://originalrj.github.io';

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': ORIGEM_APP,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  };
}

function jsonResponse(obj, status, extraHeaders) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { ...corsHeaders(), 'Content-Type': 'application/json; charset=utf-8', ...(extraHeaders || {}) }
  });
}

// "AUTO POSTO TRES IRMAOS DE TATUI LTDA" -> "Auto Posto Tres Irmaos de Tatui"
// (a ANP grava sem acento; não inventamos acento, só tiramos a gritaria e o
// sufixo societário).
function limparNomePosto(razaoSocial) {
  const semSufixo = String(razaoSocial || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+(LTDA|ME|EPP|EIRELI|S\.?\s?A\.?|EI)\.?$/i, '')
    .trim();
  return tituloCase(semSufixo);
}

function tituloCase(texto) {
  const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o']);
  return String(texto || '').toLowerCase().split(' ').map((palavra, i) => {
    if (!palavra) return palavra;
    if (i > 0 && minusculas.has(palavra)) return palavra;
    // Mantém números e siglas curtas como estão (ex.: "287", "S/N", "KM").
    if (/^[0-9]/.test(palavra) || palavra.includes('/')) return palavra.toUpperCase();
    return palavra.charAt(0).toUpperCase() + palavra.slice(1);
  }).join(' ');
}

function limparEndereco(endereco, bairro) {
  const rua = tituloCase(String(endereco || '').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim());
  const b = tituloCase(String(bairro || '').replace(/\s+/g, ' ').trim());
  return [rua, b].filter(Boolean).join(' — ');
}

// Produtos da ANP vêm verbosos ("GASOLINA C COMUM ADITIVADA"); resume para
// rótulos curtos e sem repetição, na ordem em que aparecem.
function resumirProdutos(produtos) {
  const rotulos = [];
  for (const item of Array.isArray(produtos) ? produtos : []) {
    const p = String((item && item.produto) || '').toUpperCase();
    let rotulo = null;
    if (p.includes('GASOLINA') && p.includes('ADITIVADA')) rotulo = 'Gasolina aditivada';
    else if (p.includes('GASOLINA')) rotulo = 'Gasolina';
    else if (p.includes('ETANOL')) rotulo = 'Etanol';
    else if (p.includes('DIESEL') && p.includes('S10')) rotulo = 'Diesel S10';
    else if (p.includes('DIESEL')) rotulo = 'Diesel';
    else if (p.includes('GNV') || p.includes('GÁS NATURAL') || p.includes('GAS NATURAL')) rotulo = 'GNV';
    else if (p.includes('GLP')) rotulo = 'GLP';
    if (rotulo && !rotulos.includes(rotulo)) rotulos.push(rotulo);
  }
  return rotulos;
}

function coordenada(valor, min, max) {
  const n = Number(String(valor == null ? '' : valor).replace(',', '.'));
  return Number.isFinite(n) && n >= min && n <= max && n !== 0 ? n : null;
}

async function postosANP(request, url) {
  const uf = String(url.searchParams.get('uf') || '').trim().toUpperCase();
  const municipioBruto = String(url.searchParams.get('municipio') || '').trim();
  // Validação fechada: isto é um proxy de um endpoint só, não um proxy aberto.
  if (!/^[A-Z]{2}$/.test(uf) || municipioBruto.length < 2 || municipioBruto.length > 60 ||
      !/^[\p{L}\s.'-]+$/u.test(municipioBruto)) {
    return jsonResponse({ erro: 'Informe municipio (até 60 letras) e uf (2 letras).' }, 400);
  }
  // A ANP indexa sem acento e em caixa alta ("TATUI", "SAO PAULO").
  const municipio = municipioBruto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').toUpperCase();

  // Cache de borda por município/UF (24 h): o registro de revendedores muda
  // devagar e a API da ANP não precisa receber uma chamada por usuário.
  const chaveCache = new Request(
    `https://cache.autogestaox/postos-anp?municipio=${encodeURIComponent(municipio)}&uf=${uf}`);
  const cache = caches.default;
  const emCache = await cache.match(chaveCache);
  if (emCache) {
    const corpo = await emCache.text();
    return new Response(corpo, {
      headers: { ...corsHeaders(), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }
    });
  }

  let dados;
  try {
    const resp = await fetch(
      `https://revendedoresapi.anp.gov.br/v1/combustivel?municipio=${encodeURIComponent(municipio)}&uf=${uf}`,
      { headers: { 'Accept': 'application/json' } });
    if (!resp.ok) throw new Error('ANP HTTP ' + resp.status);
    dados = await resp.json();
  } catch (e) {
    return jsonResponse({ erro: 'ANP indisponível no momento.' }, 502);
  }

  const lista = (Array.isArray(dados && dados.data) ? dados.data : []).map(p => ({
    nome: limparNomePosto(p.razaoSocial),
    bandeira: String(p.distribuidora || '').trim().toUpperCase(),
    endereco: limparEndereco(p.endereco, p.bairro),
    // ~1/3 dos postos não tem coordenada na base da ANP: vai null, e o app
    // cruza esses por nome/endereço em vez de fingir uma posição.
    lat: coordenada(p.latitude, -35, 6),
    lng: coordenada(p.longitude, -75, -32),
    produtos: resumirProdutos(p.produtos)
  })).filter(p => p.nome);

  const resposta = jsonResponse(
    { municipio, uf, total: lista.length, postos: lista },
    200,
    { 'Cache-Control': 'public, max-age=86400' });
  // Guarda no cache de borda sem atrasar a resposta (clone: o corpo é stream).
  try { await cache.put(chaveCache, resposta.clone()); } catch (e) { /* cache é otimização */ }
  return resposta;
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders();
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);
    if (url.pathname === '/postos-anp') {
      if (request.method !== 'GET') return jsonResponse({ erro: 'Use GET.' }, 405);
      return postosANP(request, url);
    }

    // Telemetria (comportamento original, inalterado).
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
