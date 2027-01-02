// =============================================
// drive-sync.js — Sincronização com Google Drive
// =============================================

// Client ID oficial do app (projeto Google do desenvolvedor). Identifica o
// APLICATIVO, não uma conta: cada usuário autoriza o acesso ao Drive dele e
// o backup fica na pasta oculta appData da conta dele. Não é segredo.
// Preencher após criar o projeto no Google Cloud Console e verificar o app;
// enquanto vazio, vale o Client ID manual que o usuário cadastrar.
const GDRIVE_CLIENT_ID_OFICIAL = '48349926491-3g27udhfj44mjtgo0oj3c1f0favpgalf.apps.googleusercontent.com';

const GDRIVE_CONFIG = {
    CLIENT_ID: localStorage.getItem('gdrive_client_id') || GDRIVE_CLIENT_ID_OFICIAL,
    // appdata: pasta oculta do app no Drive do usuário (destino novo).
    // drive.file: mantém acesso ao backup antigo na pasta visível AutoGestaoX.
    SCOPES: 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file',
    FILE_NAME: 'autogestaox_backup.json',
    FOLDER_NAME: 'AutoGestaoX',
    SYNC_INTERVAL_MS: 5 * 60 * 1000 // 5 minutos
};

let gdriveToken = null;
let gdriveFileId = null;
let gdriveSyncInterval = null;
let gdriveConnected = false;
let gdriveTokenExpiraEm = 0;

function sessaoDriveExpirada() {
    gdriveToken = null;
    gdriveConnected = false;
    gdriveTokenExpiraEm = 0;
    pararAutoSync();
    atualizarUIDrive();
    showToast('Sessão do Google Drive expirou. Toque em Conectar para renovar.', 'warning', 8000);
}
function tokenDriveValido() {
    return !!gdriveToken && Date.now() < gdriveTokenExpiraEm;
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

function initGoogleDrive() {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => { console.log('[GDRIVE] Google Identity Services loaded'); tentarReconectarDriveSilencioso(); };
    script.onerror = () => console.warn('[GDRIVE] Falha ao carregar Google Identity Services');
    document.head.appendChild(script);
    atualizarUIDrive();
}

// ==========================================
// AUTENTICAÇÃO
// ==========================================

function conectarGoogleDrive() {
    if (gdriveConnected) { desconectarGoogleDrive(); return; }

    if (!GDRIVE_CONFIG.CLIENT_ID) {
        mostrarAssistenteConfig();
        return;
    }

    if (!window.google || !window.google.accounts) {
        showToast('Biblioteca Google ainda carregando. Aguarde...', 'warning');
        return;
    }

    showToast('Abrindo autenticação Google...', 'info');

    const client = google.accounts.oauth2.initTokenClient({
        client_id: GDRIVE_CONFIG.CLIENT_ID,
        scope: GDRIVE_CONFIG.SCOPES,
        callback: (resp) => {
            if (resp.error) {
                showToast('Erro na autenticação: ' + resp.error, 'error');
                return;
            }
            gdriveToken = resp.access_token;
            gdriveTokenExpiraEm = Date.now() + ((resp.expires_in || 3600) * 1000) - 60000;
            gdriveConnected = true;
            localStorage.setItem('gdrive_connected', 'true');
            showToast('Google Drive conectado!', 'success');
            atualizarUIDrive();
            iniciarAutoSync();
            sincronizarComDrive();
        },
        error_callback: () => showToast('Erro ao conectar com Google Drive.', 'error')
    });

    client.requestAccessToken();
}

// Reconexao silenciosa: se o usuario ja conectou antes e a sessao Google
// do navegador continua valida, renova o token sem popup (prompt:'none').
// Se o Google exigir interacao, falha em silencio e o botao continua la.
function tentarReconectarDriveSilencioso() {
    if (localStorage.getItem('gdrive_connected') !== 'true') return;
    if (!GDRIVE_CONFIG.CLIENT_ID || !window.google || !window.google.accounts) return;
    const client = google.accounts.oauth2.initTokenClient({
        client_id: GDRIVE_CONFIG.CLIENT_ID,
        scope: GDRIVE_CONFIG.SCOPES,
        prompt: 'none',
        callback: (resp) => {
            if (resp.error || !resp.access_token) return;
            gdriveToken = resp.access_token;
            gdriveTokenExpiraEm = Date.now() + ((resp.expires_in || 3600) * 1000) - 60000;
            gdriveConnected = true;
            atualizarUIDrive();
            iniciarAutoSync();
            sincronizarComDrive();
        },
        error_callback: () => {}
    });
    try { client.requestAccessToken({ prompt: 'none' }); } catch (e) {}
}

function desconectarGoogleDrive() {
    if (gdriveToken && window.google && window.google.accounts) {
        google.accounts.oauth2.revoke(gdriveToken);
    }
    gdriveToken = null;
    gdriveFileId = null;
    gdriveConnected = false;
    pararAutoSync();
    localStorage.removeItem('gdrive_connected');
    localStorage.removeItem('gdrive_file_id');
    atualizarUIDrive();
    showToast('Google Drive desconectado.', 'info');
}

// ==========================================
// ASSISTENTE DE CONFIGURAÇÃO (5 passos)
// ==========================================

function mostrarAssistenteConfig() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'modal-gdrive-setup';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Configurar Google Drive');
    modal.innerHTML = `
        <div class="modal-content glass-card" style="max-width:420px; max-height:85vh; overflow-y:auto;">
            <div style="text-align:center; margin-bottom:15px;">
                <i class="fab fa-google-drive" style="font-size:2rem; color:var(--accent);"></i>
                <h4 style="margin:8px 0 0; color:var(--accent);">Configurar Google Drive</h4>
                <p style="font-size:11px; color:#94a3b8; margin:5px 0 0;">Siga os passos abaixo (leva ~3 minutos)</p>
            </div>

            <div style="font-size:12px; color:var(--text); line-height:1.6;">

                <div style="background:rgba(0,242,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:8px;">
                    <strong style="color:var(--accent);">Passo 1</strong> — Acesse o Google Cloud<br>
                    <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;">console.cloud.google.com</a><br>
                    <small style="color:#94a3b8;">Faça login com sua conta Google</small>
                </div>

                <div style="background:rgba(0,242,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:8px;">
                    <strong style="color:var(--accent);">Passo 2</strong> — Crie um projeto<br>
                    <small style="color:#94a3b8;">No menu superior, clique em "Selecionar projeto" → "Novo projeto"<br>
                    Nome: <code style="background:rgba(0,0,0,0.3); padding:2px 5px; border-radius:3px;">AutoGestaoX</code> → Clique em "Criar"</small>
                </div>

                <div style="background:rgba(0,242,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:8px;">
                    <strong style="color:var(--accent);">Passo 3</strong> — Ative a Google Drive API<br>
                    <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;">Clique aqui para abrir direto</a><br>
                    <small style="color:#94a3b8;">Clique em "Ativar"</small>
                </div>

                <div style="background:rgba(0,242,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:8px;">
                    <strong style="color:var(--accent);">Passo 4</strong> — Crie as credenciais<br>
                    <small style="color:#94a3b8;">Vá em "Credenciais" (menu lateral) → "Criar credenciais" → "ID do cliente OAuth 2.0"<br><br>
                    <strong>Tipo:</strong> Aplicativo da Web<br>
                    <strong>Nome:</strong> AutoGestaoX<br>
                    <strong>Origens autorizadas:</strong> adicione:<br>
                    <code style="background:rgba(0,0,0,0.3); padding:2px 5px; border-radius:3px; display:inline-block; margin:3px 0;">https://originalrj.github.io</code><br>
                    Clique em "Criar" e copie o <strong>Client ID</strong></small>
                </div>

                <div style="background:rgba(0,242,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
                    <strong style="color:var(--accent);">Passo 5</strong> — Cole o Client ID aqui<br>
                    <small style="color:#94a3b8;">Cole o Client ID que você copiou no campo abaixo</small><br>
                    <input type="text" id="gdrive-input-clientid" placeholder="Ex: 123456789-abc...apps.googleusercontent.com"
                        style="width:100%; margin-top:6px; padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.15);
                        background:var(--glass); color:var(--text); font-size:11px; box-sizing:border-box;">
                </div>

            </div>

            <div style="display:flex; gap:10px;">
                <button class="btn-main" style="flex:1; background:var(--glass); color:var(--text); border:1px solid rgba(255,255,255,0.1);"
                    onclick="fecharAssistenteDrive()">Cancelar</button>
                <button class="btn-main" style="flex:1;" onclick="salvarClientIdEConectar()">
                    <i class="fas fa-check"></i> Salvar e Conectar
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function fecharAssistenteDrive() {
    const m = document.getElementById('modal-gdrive-setup');
    if (m) m.remove();
}

function salvarClientIdEConectar() {
    const input = document.getElementById('gdrive-input-clientid');
    const clientId = input ? input.value.trim() : '';

    if (!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(clientId)) {
        showToast('Client ID inválido. Cole o ID completo.', 'error');
        return;
    }

    GDRIVE_CONFIG.CLIENT_ID = clientId;
    localStorage.setItem('gdrive_client_id', clientId);
    fecharAssistenteDrive();
    showToast('Client ID salvo! Conectando...', 'success');

    setTimeout(() => conectarGoogleDrive(), 500);
}

// ==========================================
// OPERAÇÕES DO GOOGLE DRIVE
// ==========================================

async function buscarArquivoBackup() {
    if (!gdriveToken) return null;
    try {
        const resp = await fetch(
            `https://www.googleapis.com/drive/v3/files?q=name='${GDRIVE_CONFIG.FILE_NAME}' and trashed=false&spaces=appDataFolder,drive&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size,parents)`,
            { headers: { 'Authorization': `Bearer ${gdriveToken}` } }
        );
        if (resp.status === 401) { sessaoDriveExpirada(); throw new Error('Sessão expirada'); }
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        const files = data.files || [];
        if (!files.length) return null;
        const conhecido = localStorage.getItem('gdrive_file_id');
        return files.find(f => f.id === conhecido) || files[0];
    } catch (e) {
        console.error('[GDRIVE] Erro ao buscar arquivo:', e);
        return null;
    }
}

async function buscarOuCriarPasta() {
    if (!gdriveToken) return null;
    try {
        let resp = await fetch(
            `https://www.googleapis.com/drive/v3/files?q=name='${GDRIVE_CONFIG.FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false&fields=files(id)`,
            { headers: { 'Authorization': `Bearer ${gdriveToken}` } }
        );
        let data = await resp.json();
        if (data.files && data.files.length > 0) return data.files[0].id;

        resp = await fetch('https://www.googleapis.com/drive/v3/files', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${gdriveToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: GDRIVE_CONFIG.FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
        });
        data = await resp.json();
        return data.id;
    } catch (e) {
        console.error('[GDRIVE] Erro ao buscar/criar pasta:', e);
        return null;
    }
}

async function uploadBackup(dados) {
    if (!gdriveToken) return false;
    try {
        const conteudo = JSON.stringify(dados, null, 2);
        const blob = new Blob([conteudo], { type: 'application/json' });

        if (gdriveFileId) {
            const resp = await fetch(
                `https://www.googleapis.com/upload/drive/v3/files/${gdriveFileId}?uploadType=media`,
                { method: 'PATCH', headers: { 'Authorization': `Bearer ${gdriveToken}` }, body: blob }
            );
            if (resp.status === 401) { sessaoDriveExpirada(); return false; }
            if (!resp.ok) throw new Error(`Update: ${resp.status}`);
        } else {
            // Backup novo vai para a pasta oculta appData do usuário:
            // não polui o Drive dele e só este app enxerga o arquivo.
            const metadata = { name: GDRIVE_CONFIG.FILE_NAME, mimeType: 'application/json', parents: ['appDataFolder'] };

            const form = new FormData();
            form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
            form.append('file', blob);

            const resp = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${gdriveToken}` },
                body: form
            });
            if (resp.status === 401) { sessaoDriveExpirada(); return false; }
            if (!resp.ok) throw new Error(`Create: ${resp.status}`);
            const result = await resp.json();
            gdriveFileId = result.id;
        }

        localStorage.setItem('gdrive_file_id', gdriveFileId);
        return true;
    } catch (e) {
        console.error('[GDRIVE] Erro no upload:', e);
        return false;
    }
}

async function downloadBackup() {
    if (!gdriveToken || !gdriveFileId) return null;
    try {
        const resp = await fetch(
            `https://www.googleapis.com/drive/v3/files/${gdriveFileId}?alt=media`,
            { headers: { 'Authorization': `Bearer ${gdriveToken}` } }
        );
        if (resp.status === 401) { sessaoDriveExpirada(); return null; }
        if (!resp.ok) throw new Error(`Download: ${resp.status}`);
        return await resp.json();
    } catch (e) {
        console.error('[GDRIVE] Erro no download:', e);
        return null;
    }
}

// ==========================================
// SINCRONIZAÇÃO INTELIGENTE
// ==========================================

function backupTemDadosReais(dados) {
    if (!dados) return false;
    if (Array.isArray(dados.abastecimentos) && dados.abastecimentos.length) return true;
    if (Array.isArray(dados.registrosManutencao) && dados.registrosManutencao.length) return true;
    if (dados.veiculo && (dados.veiculo.marca || dados.veiculo.modelo || dados.veiculo.placa)) return true;
    const porVeiculo = dados.dadosPorVeiculo || {};
    return Object.values(porVeiculo).some(d => d &&
        ((d.abastecimentos || []).length || (d.registrosManutencao || []).length));
}
async function sincronizarComDrive() {
    if (!gdriveConnected || !gdriveToken) return;
    if (!tokenDriveValido()) { sessaoDriveExpirada(); return; }

    const statusEl = document.getElementById('gdrive-status');
    const btnSync = document.getElementById('btn-gdrive-sync');
    if (btnSync) { btnSync.innerHTML = '<i class="fas fa-sync fa-spin"></i> Sincronizando...'; btnSync.disabled = true; }

    try {
        const arquivo = await buscarArquivoBackup();
        const dadosLocais = coletarDadosCompletos();
        let sincronizado = false;

        if (arquivo) {
            gdriveFileId = arquivo.id;
            localStorage.setItem('gdrive_file_id', arquivo.id);

            const dadosRemotos = await downloadBackup();
            if (dadosRemotos) {
                // Compara quando os DADOS mudaram, não quando foram coletados
                // para exportar (coletar é sempre "agora" e vencia sempre).
                const dataLocal = new Date(dadosLocais.atualizadoEm || dadosLocais.exportadoEm || 0);
                const dataRemota = new Date(dadosRemotos.atualizadoEm || dadosRemotos.exportadoEm || 0);
                const ultimaSync = new Date(localStorage.getItem('gdrive_last_sync') || 0);
                const remotoMudouDesdeSync = arquivo.modifiedTime && new Date(arquivo.modifiedTime) > ultimaSync;

                if (backupTemDadosReais(dadosRemotos) && !backupTemDadosReais(dadosLocais)) {
                    // Aparelho novo/vazio: importa sem perguntar e nunca
                    // sobrescreve o backup real com dados vazios.
                    await importarDadosDoDrive(dadosRemotos);
                    sincronizado = true;
                    showToast('Dados importados do Google Drive!', 'success');
                } else if (dataRemota > dataLocal) {
                    if (confirm('O Google Drive tem dados mais recentes.\n\n' +
                        `Drive: ${dataRemota.toLocaleString('pt-BR')}\nLocal: ${dataLocal.toLocaleString('pt-BR')}\n\n` +
                        'Deseja importar os dados do Drive?')) {
                        await importarDadosDoDrive(dadosRemotos);
                        sincronizado = true;
                        showToast('Dados importados do Google Drive!', 'success');
                    } else {
                        sincronizado = await uploadBackup(dadosLocais);
                        if (sincronizado) showToast('Dados locais enviados ao Drive.', 'info');
                    }
                } else if (dataLocal > dataRemota) {
                    if (remotoMudouDesdeSync && ultimaSync.getTime() > 0 &&
                        !confirm('O arquivo do Drive também mudou desde a última sincronização (outro aparelho?).\n\nEnviar os dados locais por cima pode apagar essas alterações. Continuar?')) {
                        sincronizado = false;
                    } else {
                        sincronizado = await uploadBackup(dadosLocais);
                        if (sincronizado) showToast('Backup enviado ao Drive (mais recente).', 'success');
                    }
                } else {
                    sincronizado = true; // já em sincronia (sem alterações)
                }
            } else {
                sincronizado = await uploadBackup(dadosLocais);
            }
        } else {
            sincronizado = await uploadBackup(dadosLocais);
            if (sincronizado) showToast('Primeiro backup criado no Google Drive!', 'success');
        }

        if (sincronizado) {
            if (statusEl) {
                statusEl.innerHTML = `<i class="fas fa-check-circle" style="color:var(--success)"></i> Sincronizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
            }
            localStorage.setItem('gdrive_last_sync', new Date().toISOString());
        } else {
            if (statusEl) {
                statusEl.innerHTML = '<i class="fas fa-exclamation-triangle" style="color:var(--warning)"></i> Falha ao enviar (verifique a conexão)';
            }
            showToast('Não foi possível enviar o backup ao Google Drive. Verifique a conexão e tente novamente.', 'error');
        }

    } catch (e) {
        console.error('[GDRIVE] Erro na sincronização:', e);
        if (statusEl) statusEl.innerHTML = '<i class="fas fa-exclamation-triangle" style="color:var(--warning)"></i> Erro na sincronização';
    } finally {
        if (btnSync) { btnSync.innerHTML = '<i class="fas fa-sync-alt"></i> Sincronizar Agora'; btnSync.disabled = false; }
    }
}

async function importarDadosDoDrive(dados) {
    const norm = (typeof normalizarBackup === 'function') ? normalizarBackup(dados) : null;
    if (!norm) {
        showToast('Backup do Drive em formato inválido — nada foi importado.', 'error');
        return;
    }
    aplicarBackupNormalizado(norm);
}

// ==========================================
// AUTO-SYNC
// ==========================================

function iniciarAutoSync() {
    pararAutoSync();
    gdriveSyncInterval = setInterval(sincronizarComDrive, GDRIVE_CONFIG.SYNC_INTERVAL_MS);
}

function pararAutoSync() {
    if (gdriveSyncInterval) { clearInterval(gdriveSyncInterval); gdriveSyncInterval = null; }
}

// ==========================================
// UI
// ==========================================

function atualizarUIDrive() {
    const btn = document.getElementById('btn-gdrive');
    const btnSync = document.getElementById('btn-gdrive-sync');
    const status = document.getElementById('gdrive-status');
    if (!btn) return;

    const hasClientId = !!GDRIVE_CONFIG.CLIENT_ID;

    if (gdriveConnected) {
        btn.innerHTML = '<i class="fas fa-cloud"></i> Desconectar';
        btn.style.borderColor = 'rgba(34,197,94,0.3)';
        btn.style.color = 'var(--success)';
        if (btnSync) { btnSync.style.opacity = '1'; btnSync.style.pointerEvents = 'auto'; }
        if (status) {
            const lastSync = localStorage.getItem('gdrive_last_sync');
            status.innerHTML = lastSync
                ? `<i class="fas fa-check-circle" style="color:var(--success)"></i> Conectado`
                : '<i class="fas fa-check-circle" style="color:var(--success)"></i> Conectado';
            status.style.color = 'var(--success)';
        }
    } else if (hasClientId) {
        btn.innerHTML = '<i class="fas fa-cloud"></i> Conectar Google Drive';
        btn.style.borderColor = 'rgba(255,255,255,0.1)';
        btn.style.color = 'var(--text)';
        if (btnSync) { btnSync.style.opacity = '0.5'; btnSync.style.pointerEvents = 'none'; }
        if (status) { status.innerHTML = '<i class="fas fa-cloud" style="color:#94a3b8"></i> Não conectado'; status.style.color = '#94a3b8'; }
    } else {
        btn.innerHTML = '<i class="fas fa-cog"></i> Configurar Google Drive';
        btn.style.borderColor = 'rgba(234,179,8,0.3)';
        btn.style.color = 'var(--warning)';
        if (btnSync) { btnSync.style.opacity = '0.5'; btnSync.style.pointerEvents = 'none'; }
        if (status) { status.innerHTML = '<i class="fas fa-info-circle" style="color:var(--warning)"></i> Primeira vez? Configure abaixo'; status.style.color = 'var(--warning)'; }
    }
}
