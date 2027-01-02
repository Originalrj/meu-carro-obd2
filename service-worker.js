const CACHE_NAME = 'autogestaox-v82';
// Cache separado do leitor de notas (Tesseract): sobrevive às trocas de
// versão do app, para não baixar vários MB de novo a cada atualização.
const CACHE_OCR = 'autogestaox-ocr-v1';

// Arquivos do próprio app. Todos os scripts carregados pelo index.html precisam
// estar aqui, senão o PWA abre offline sem uma parte das funcionalidades.
const APP_ASSETS = [
    './',
    './index.html',
    './style.css',
    './logger.js',
    './afiliados.js',
    './compatibilidade.js',
    './manuais.js',
    './aplicacoes.js',
    './verificacoes.js',
    './testes-guiados.js',
    './extras.js',
    './anomaly-db.js',
    './obd2.js',
    './bandeiras-logos.js',
    './ui.js',
    './nota-foto.js',
    './telemetria.js',
    './drive-sync.js',
    './manifest.json',
    './veiculos_db.json',
    './precos_anp.json',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png'
];

// Bibliotecas estáticas de CDN, precacheadas para a primeira visita já
// renderizar ícones e mapa sem rede. Só entram aqui porque o index.html envia
// crossorigin="anonymous" (CORS), sem o qual a resposta seria opaca.
const CDN_ASSETS = [
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

const ASSETS = APP_ASSETS.concat(CDN_ASSETS);

self.addEventListener('install', (event) => {
    // cache.addAll() rejeita se QUALQUER asset falhar e, com isso, o SW novo
    // nunca ativa (ficando preso numa versão antiga). Aqui cada asset é
    // best-effort: um CDN fora do ar não bloqueia a atualização do app.
    // Assets do proprio app sao criticos: se um falhar, a instalacao falha e
    // o SW antigo continua (melhor que ativar PWA incompleto). CDN e opcional.
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => Promise.all([
                cache.addAll(APP_ASSETS),
                ...CDN_ASSETS.map((asset) => cache.add(asset).catch(() => null))
            ]))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((k) => k !== CACHE_NAME && k !== CACHE_OCR).map((k) => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

function ehUrlLeitorNota(url) {
    return (url.hostname === 'cdnjs.cloudflare.com' && url.pathname.startsWith('/ajax/libs/tesseract.js/5.1.1/'))
        || (url.hostname === 'cdn.jsdelivr.net' && (url.pathname.startsWith('/npm/tesseract.js@5.1.1/') || url.pathname.startsWith('/npm/tesseract.js-core@5.1.0/')))
        || (url.hostname === 'tessdata.projectnaptha.com' && url.pathname.startsWith('/4.0.0_fast/'));
}
function salvarNoCache(request, response) {
    if (!response || response.status !== 200) return Promise.resolve();
    const clone = response.clone();
    let nomeCache = CACHE_NAME;
    try { if (ehUrlLeitorNota(new URL(request.url))) nomeCache = CACHE_OCR; } catch (e) {}
    return caches.open(nomeCache)
        .then((cache) => cache.put(request, clone))
        .catch(() => null);
}

// Código e dados do app: rede primeiro, cache como reserva offline.
// Antes era cache-first para tudo, então uma correção publicada no GitHub
// Pages só chegava ao celular quando alguém lembrava de trocar o CACHE_NAME.
async function redePrimeiro(event) {
    const doCache = async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.destination === 'document') return caches.match('./index.html');
        return null;
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
        const response = await fetch(event.request, { cache: 'no-cache', signal: ctrl.signal });
        clearTimeout(timer);
        if (!response.ok) {
            const cached = await doCache();
            if (cached) return cached;
            return response;
        }
        event.waitUntil(salvarNoCache(event.request, response));
        return response;
    } catch (e) {
        clearTimeout(timer);
        const cached = await doCache();
        if (cached) return cached;
        throw new Error('Sem rede e sem cópia em cache: ' + event.request.url);
    }
}

// Ícones e bibliotecas de CDN mudam raramente: cache primeiro.
function cachePrimeiro(event) {
    return caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
            event.waitUntil(salvarNoCache(event.request, response));
            return response;
        });
    });
}

self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Só GET pode ir para o Cache Storage. POST (Overpass, upload no Drive
    // etc.) segue direto para a rede.
    if (request.method !== 'GET') return;

    let url;
    try {
        url = new URL(request.url);
    } catch (e) {
        return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // Requisição autenticada (Google Drive) nunca é cacheada: além de ficar
    // desatualizada, guardaria dados da conta no aparelho.
    if (request.headers.has('authorization')) return;

    if (url.origin === self.location.origin) {
        const ehCodigoOuDado = ['document', 'script', 'style', 'manifest'].includes(request.destination)
            || /\.(?:html|js|css|json)$/.test(url.pathname);
        event.respondWith(ehCodigoOuDado ? redePrimeiro(event) : cachePrimeiro(event));
        return;
    }

    // CDN estática conhecida (inclui fontes do Font Awesome e imagens do
    // Leaflet referenciadas pelos CSS). Qualquer outra origem é API
    // (FIPE, Overpass, Nominatim, OBDex, Google) e vai direto para a rede,
    // sem cache, para nunca exibir preço/posto/ficha desatualizados.
    const ehCdnEstatica = CDN_ASSETS.includes(url.href)
        || (url.hostname === 'cdnjs.cloudflare.com' && url.pathname.startsWith('/ajax/libs/font-awesome/'))
        || (url.hostname === 'unpkg.com' && url.pathname.startsWith('/leaflet@1.9.4/'))
        // Leitor de notas (Tesseract.js): biblioteca, worker, núcleo e
        // idioma português. NÃO é precacheado (são vários MB); fica em
        // cache depois do primeiro uso, para ler nota offline depois.
        // A foto nunca passa por aqui: a leitura é local no aparelho.
        || ehUrlLeitorNota(url);
    if (ehCdnEstatica) {
        event.respondWith(cachePrimeiro(event));
    }
});

// Toque na notificação "Parece que você abasteceu": foca a aba do app (e
// avisa para abrir o modal de confirmação) ou abre o app já no modal.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const destino = (event.notification.data && event.notification.data.url) || './?confirmar-abastecimento=1';
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((abas) => {
            for (const aba of abas) {
                if ('focus' in aba) {
                    aba.postMessage({ tipo: 'confirmar-abastecimento' });
                    return aba.focus();
                }
            }
            return self.clients.openWindow(destino);
        })
    );
});
