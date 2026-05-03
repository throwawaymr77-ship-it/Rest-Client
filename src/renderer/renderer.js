var api = window.api;

let currentCollection = null;
let currentRequest = null;
let collections = [];
let history = [];
let oauthConfigs = [];

const methodColors = {
    GET: '#61AFFE',
    POST: '#49CC90',
    PUT: '#FCA130',
    DELETE: '#F93E3F',
    PATCH: '#9B59F6',
    HEAD: '#0D5AA7',
    OPTIONS: '#0D5AA7'
};

document.addEventListener('DOMContentLoaded', async () => {
    await loadCollections();
    await loadHistory();
    await loadOauthConfigs();
    setupEventListeners();
    setupTabs();
    setupSidebarTabs();
    setupKvEditors();
    setupAuthTypeSelector();
});

async function loadCollections() {
    try {
        collections = await api.getCollections();
        renderCollections();
    } catch (error) {
        console.error('Failed to load collections:', error);
    }
}

async function loadHistory() {
    try {
        history = await api.getHistory(100);
        renderHistory();
    } catch (error) {
        console.error('Failed to load history:', error);
    }
}

async function loadOauthConfigs() {
    try {
        oauthConfigs = await api.getOauthConfigs();
        renderOauthConfigs();
    } catch (error) {
        console.error('Failed to load OAuth configs:', error);
    }
}

function renderCollections() {
    const container = document.getElementById('collections-tree');
    if (!container) return;

    if (collections.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="currentColor">
                    <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                </svg>
                <p>No collections yet</p>
                <button class="btn btn-small" onclick="createNewCollection()">Create Collection</button>
            </div>
        `;
        return;
    }

    container.innerHTML = collections.map(collection => `
        <div class="collection-item collection-folder" data-id="${collection.id}" data-type="collection">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
            </svg>
            <span>${escapeHtml(collection.name)}</span>
        </div>
    `).join('');

    container.querySelectorAll('.collection-folder').forEach(item => {
        item.addEventListener('click', () => selectCollection(parseInt(item.dataset.id)));
    });
}

function renderHistory() {
    const container = document.getElementById('history-list');
    if (!container) return;

    if (history.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>No history yet</p>
            </div>
        `;
        return;
    }

    container.innerHTML = history.map(item => `
        <div class="history-item" data-id="${item.id}">
            <span class="method-badge ${item.method}">${item.method}</span>
            <span class="history-url">${escapeHtml(item.url)}</span>
        </div>
    `).join('');

    container.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => loadHistoryItem(parseInt(item.dataset.id)));
    });
}

function renderOauthConfigs() {
    const keycloakContainer = document.getElementById('keycloak-configs');
    const entraidContainer = document.getElementById('entraid-configs');

    const keycloakConfigs = oauthConfigs.filter(c => c.provider === 'keycloak');
    const entraidConfigs = oauthConfigs.filter(c => c.provider === 'entraid' || c.provider === 'adfs');

    if (keycloakContainer) {
        keycloakContainer.innerHTML = keycloakConfigs.map(config => `
            <div class="oauth-config-item" data-id="${config.id}">
                <strong>${escapeHtml(config.name)}</strong>
            </div>
        `).join('') || '<p class="empty-state">No configurations</p>';
    }

    if (entraidContainer) {
        entraidContainer.innerHTML = entraidConfigs.map(config => `
            <div class="oauth-config-item" data-id="${config.id}">
                <strong>${escapeHtml(config.name)}</strong>
            </div>
        `).join('') || '<p class="empty-state">No configurations</p>';
    }
}

function setupEventListeners() {
    const sendBtn = document.getElementById('send-btn');
    const methodSelect = document.getElementById('method-select');
    const urlInput = document.getElementById('url-input');

    if (sendBtn) {
        sendBtn.addEventListener('click', sendRequest);
    }

    if (methodSelect) {
        methodSelect.addEventListener('change', () => {
            methodSelect.style.color = methodColors[methodSelect.value] || '#CDD6F4';
        });
    }

    if (urlInput) {
        urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendRequest();
            }
        });
    }

    const newCollectionBtn = document.getElementById('new-collection-btn');
    if (newCollectionBtn) {
        newCollectionBtn.addEventListener('click', createNewCollection);
    }

    const addKeycloakBtn = document.getElementById('add-keycloak-btn');
    if (addKeycloakBtn) {
        addKeycloakBtn.addEventListener('click', () => showOauthModal('keycloak'));
    }

    const addEntraidBtn = document.getElementById('add-entraid-btn');
    if (addEntraidBtn) {
        addEntraidBtn.addEventListener('click', () => showOauthModal('entraid'));
    }

    const formatJsonBtn = document.getElementById('format-json-btn');
    if (formatJsonBtn) {
        formatJsonBtn.addEventListener('click', formatResponseJson);
    }

    const copyResponseBtn = document.getElementById('copy-response-btn');
    if (copyResponseBtn) {
        copyResponseBtn.addEventListener('click', copyResponse);
    }

    api.onMenuAction((action) => {
        switch (action) {
            case 'new-request':
                newRequest();
                break;
            case 'new-collection':
                createNewCollection();
                break;
            case 'configure-keycloak':
                showOauthModal('keycloak');
                break;
            case 'configure-entraid':
                showOauthModal('entraid');
                break;
        }
    });
}

function setupTabs() {
    document.querySelectorAll('.tabs .tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const panel = tab.dataset.panel;
            tab.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const content = tab.closest('.request-panel, .response-panel');
            if (content) {
                content.querySelectorAll('.tab-panel, .response-panel-content').forEach(p => p.classList.remove('active'));
                const targetPanels = content.querySelectorAll(`[id$="-panel"]`);
                targetPanels.forEach(p => {
                    if (p.id === `${panel}-panel`) {
                        p.classList.add('active');
                    }
                });
            }
        });
    });
}

function setupSidebarTabs() {
    document.querySelectorAll('.sidebar-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.tab;
            tab.parentElement.querySelectorAll('.sidebar-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            document.querySelectorAll('.sidebar-panel').forEach(panel => {
                panel.classList.remove('active');
                if (panel.id === `${tabName}-panel`) {
                    panel.classList.add('active');
                }
            });
        });
    });
}

function setupKvEditors() {
    document.querySelectorAll('.add-row-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const editor = btn.previousElementSibling;
            if (editor && editor.classList.contains('kv-editor')) {
                addKvRow(editor);
            }
        });
    });

    ['params-editor', 'headers-editor'].forEach(editorId => {
        const editor = document.getElementById(editorId);
        if (editor && editor.children.length === 0) {
            for (let i = 0; i < 3; i++) {
                addKvRow(editor);
            }
        }
    });
}

function addKvRow(container) {
    const row = document.createElement('div');
    row.className = 'kv-row';
    row.innerHTML = `
        <input type="checkbox" checked>
        <input type="text" placeholder="Key">
        <input type="text" placeholder="Value">
        <button class="btn-icon" title="Delete">
            <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
        </button>
    `;
    row.querySelector('.btn-icon').addEventListener('click', () => row.remove());
    container.appendChild(row);
}

function setupAuthTypeSelector() {
    const authTypeSelect = document.getElementById('auth-type-select');
    if (authTypeSelect) {
        authTypeSelect.addEventListener('change', updateAuthConfig);
        updateAuthConfig();
    }
}

function updateAuthConfig() {
    const authTypeSelect = document.getElementById('auth-type-select');
    const container = document.getElementById('auth-config-container');
    if (!container || !authTypeSelect) return;

    const type = authTypeSelect.value;
    let html = '';

    switch (type) {
        case 'none':
            html = '<p class="empty-state">No authentication</p>';
            break;
        case 'bearer':
            html = `
                <div class="auth-fields">
                    <div class="auth-field">
                        <label>Token</label>
                        <input type="text" id="bearer-token" placeholder="Enter bearer token">
                    </div>
                </div>
            `;
            break;
        case 'basic':
            html = `
                <div class="auth-fields">
                    <div class="auth-field">
                        <label>Username</label>
                        <input type="text" id="basic-username" placeholder="Username">
                    </div>
                    <div class="auth-field">
                        <label>Password</label>
                        <input type="password" id="basic-password" placeholder="Password">
                    </div>
                </div>
            `;
            break;
        case 'apikey':
            html = `
                <div class="auth-fields">
                    <div class="auth-field">
                        <label>Key</label>
                        <input type="text" id="apikey-key" placeholder="API Key name">
                    </div>
                    <div class="auth-field">
                        <label>Value</label>
                        <input type="text" id="apikey-value" placeholder="API Key value">
                    </div>
                    <div class="auth-field">
                        <label>Add to</label>
                        <select id="apikey-location">
                            <option value="header">Header</option>
                            <option value="query">Query Params</option>
                        </select>
                    </div>
                </div>
            `;
            break;
        case 'oauth2':
            html = `
                <div class="auth-fields">
                    <div class="auth-field">
                        <label>OAuth Configuration</label>
                        <select id="oauth-config-select">
                            <option value="">Select configuration...</option>
                        </select>
                    </div>
                    <button class="btn btn-small" id="get-oauth-token-btn">Get New Access Token</button>
                </div>
            `;
            break;
    }

    container.innerHTML = html;

    if (type === 'oauth2') {
        const oauthSelect = document.getElementById('oauth-config-select');
        if (oauthSelect) {
            oauthConfigs.forEach(config => {
                const option = document.createElement('option');
                option.value = config.id;
                option.textContent = config.name;
                oauthSelect.appendChild(option);
            });
        }

        const getTokenBtn = document.getElementById('get-oauth-token-btn');
        if (getTokenBtn) {
            getTokenBtn.addEventListener('click', performOAuthFlow);
        }
    }
}

async function sendRequest() {
    const method = document.getElementById('method-select').value;
    let url = document.getElementById('url-input').value.trim();

    if (!url) {
        showError('Please enter a URL');
        return;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }

    const sendBtn = document.getElementById('send-btn');
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';

    try {
        const headers = getHeaders();
        const body = getBody();
        const authHeaders = await getAuthHeaders();

        const startTime = Date.now();

        const response = await fetch(url, {
            method,
            headers: { ...headers, ...authHeaders },
            body: body && method !== 'GET' && method !== 'HEAD' ? body : undefined
        });

        const responseTime = Date.now() - startTime;
        const responseBody = await response.text();
        const responseHeaders = {};
        response.headers.forEach((value, key) => {
            responseHeaders[key] = value;
        });

        displayResponse({
            status: response.status,
            statusText: response.statusText,
            headers: responseHeaders,
            body: responseBody,
            time: responseTime
        });

        await addHistoryEntry({
            method,
            url,
            headers,
            body,
            responseStatus: response.status,
            responseHeaders: JSON.stringify(responseHeaders),
            responseBody,
            responseTime
        });

    } catch (error) {
        displayResponse({
            status: 0,
            statusText: 'Error',
            headers: {},
            body: error.message,
            time: 0
        });
        showError(error.message);
    } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send';
    }
}

function getHeaders() {
    const headers = {};
    const container = document.getElementById('headers-editor');
    if (!container) return headers;

    container.querySelectorAll('.kv-row').forEach(row => {
        const checkbox = row.querySelector('input[type="checkbox"]');
        if (checkbox && checkbox.checked) {
            const inputs = row.querySelectorAll('input[type="text"]');
            const key = inputs[0]?.value?.trim();
            const value = inputs[1]?.value?.trim();
            if (key) {
                headers[key] = value;
            }
        }
    });

    return headers;
}

function getBody() {
    const bodyType = document.querySelector('input[name="body-type"]:checked')?.value;
    if (!bodyType || bodyType === 'none') return null;

    const bodyEditor = document.getElementById('body-editor');
    return bodyEditor?.value;
}

async function getAuthHeaders() {
    const authType = document.getElementById('auth-type-select').value;
    const headers = {};

    switch (authType) {
        case 'bearer':
            const token = document.getElementById('bearer-token')?.value;
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }
            break;
        case 'basic':
            const username = document.getElementById('basic-username')?.value;
            const password = document.getElementById('basic-password')?.value;
            if (username && password) {
                const encoded = btoa(`${username}:${password}`);
                headers['Authorization'] = `Basic ${encoded}`;
            }
            break;
        case 'apikey':
            const key = document.getElementById('apikey-key')?.value;
            const value = document.getElementById('apikey-value')?.value;
            const location = document.getElementById('apikey-location')?.value;
            if (key && value && location === 'header') {
                headers[key] = value;
            }
            break;
    }

    return headers;
}

function displayResponse(response) {
    const statusEl = document.getElementById('response-status');
    const timeEl = document.getElementById('response-time');
    const sizeEl = document.getElementById('response-size');
    const bodyEl = document.getElementById('response-body');
    const headersEl = document.getElementById('response-headers');
    const cookiesEl = document.getElementById('response-cookies');

    if (statusEl) {
        const isSuccess = response.status >= 200 && response.status < 300;
        statusEl.textContent = `${response.status} ${response.statusText}`;
        statusEl.className = `response-status ${isSuccess ? 'success' : 'error'}`;
    }

    if (timeEl) {
        timeEl.textContent = `Time: ${response.time}ms`;
    }

    if (sizeEl) {
        const size = new Blob([response.body]).size;
        sizeEl.textContent = `Size: ${formatSize(size)}`;
    }

    if (bodyEl) {
        bodyEl.innerHTML = highlightJson(response.body);
    }

    if (headersEl) {
        headersEl.textContent = formatHeaders(response.headers);
    }

    if (cookiesEl) {
        const cookies = response.headers['set-cookie'] || '';
        cookiesEl.textContent = cookies;
    }
}

function highlightJson(text) {
    try {
        if (typeof text !== 'string') {
            text = JSON.stringify(text);
        }
        const parsed = JSON.parse(text);
        const formatted = JSON.stringify(parsed, null, 2);
        return escapeHtml(formatted)
            .replace(/"([^"]+)":/g, '<span class="json-key">"$1"</span>:')
            .replace(/: "([^"]*)"/g, ': <span class="json-string">"$1"</span>')
            .replace(/: (\d+)/g, ': <span class="json-number">$1</span>')
            .replace(/: (true|false)/g, ': <span class="json-boolean">$1</span>')
            .replace(/: (null)/g, ': <span class="json-null">$1</span>');
    } catch {
        return escapeHtml(text);
    }
}

function formatHeaders(headers) {
    return Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join('\n');
}

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatResponseJson() {
    const bodyEl = document.getElementById('response-body');
    if (bodyEl) {
        try {
            const parsed = JSON.parse(bodyEl.textContent);
            bodyEl.innerHTML = highlightJson(JSON.stringify(parsed, null, 2));
        } catch {
        }
    }
}

function copyResponse() {
    const bodyEl = document.getElementById('response-body');
    if (bodyEl) {
        navigator.clipboard.writeText(bodyEl.textContent);
    }
}

async function addHistoryEntry(entry) {
    try {
        await api.addHistory(entry);
        await loadHistory();
    } catch (error) {
        console.error('Failed to add history:', error);
    }
}

async function loadHistoryItem(id) {
    const item = history.find(h => h.id === id);
    if (!item) return;

    document.getElementById('method-select').value = item.method;
    document.getElementById('method-select').style.color = methodColors[item.method];
    document.getElementById('url-input').value = item.url;

    try {
        const headers = JSON.parse(item.headers || '[]');
        const container = document.getElementById('headers-editor');
        container.innerHTML = '';
        headers.forEach(h => addKvRow(container));
    } catch {
    }
}

function selectCollection(id) {
    currentCollection = collections.find(c => c.id === id);
    if (!currentCollection) return;

    document.querySelectorAll('.collection-item').forEach(item => {
        item.classList.remove('selected');
        if (parseInt(item.dataset.id) === id) {
            item.classList.add('selected');
        }
    });
}

function newRequest() {
    document.getElementById('method-select').value = 'GET';
    document.getElementById('method-select').style.color = methodColors['GET'];
    document.getElementById('url-input').value = '';
    document.getElementById('body-editor').value = '';
}

async function createNewCollection() {
    const name = prompt('Enter collection name:');
    if (!name) return;

    try {
        await api.createCollection(name, '');
        await loadCollections();
    } catch (error) {
        showError('Failed to create collection: ' + error.message);
    }
}

function showError(message) {
    console.error(message);
}

function showOauthModal(provider) {
    const modalHtml = `
        <div class="modal-overlay">
            <div class="modal">
                <div class="modal-header">
                    <h3>Configure ${provider === 'keycloak' ? 'Keycloak' : 'EntraID / ADFS'}</h3>
                    <button class="modal-close" onclick="closeModal()">
                        <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Configuration Name</label>
                        <input type="text" id="oauth-config-name" placeholder="My ${provider === 'keycloak' ? 'Keycloak' : 'EntraID'} Config">
                    </div>
                    ${provider === 'keycloak' ? `
                        <div class="form-group">
                            <label>Auth URL</label>
                            <input type="text" id="kc-auth-url" placeholder="https://keycloak.example.com/realms/{realm}/protocol/openid-connect/auth">
                        </div>
                        <div class="form-group">
                            <label>Token URL</label>
                            <input type="text" id="kc-token-url" placeholder="https://keycloak.example.com/realms/{realm}/protocol/openid-connect/token">
                        </div>
                        <div class="form-group">
                            <label>Client ID</label>
                            <input type="text" id="kc-client-id" placeholder="client-id">
                        </div>
                        <div class="form-group">
                            <label>Client Secret</label>
                            <input type="password" id="kc-client-secret" placeholder="client-secret">
                        </div>
                        <div class="form-group">
                            <label>Realm</label>
                            <input type="text" id="kc-realm" placeholder="my-realm">
                        </div>
                        <div class="form-group">
                            <label>Scope (space separated)</label>
                            <input type="text" id="kc-scope" placeholder="openid profile email" value="openid profile">
                        </div>
                    ` : `
                        <div class="form-group">
                            <label>Tenant ID / Authority</label>
                            <input type="text" id="ea-tenant-id" placeholder="https://login.microsoftonline.com/{tenant-id}/v2.0">
                        </div>
                        <div class="form-group">
                            <label>Client ID</label>
                            <input type="text" id="ea-client-id" placeholder="client-id">
                        </div>
                        <div class="form-group">
                            <label>Client Secret</label>
                            <input type="password" id="ea-client-secret" placeholder="client-secret">
                        </div>
                        <div class="form-group">
                            <label>Scope (space separated)</label>
                            <input type="text" id="ea-scope" placeholder="https://graph.microsoft.com/.default" value="https://graph.microsoft.com/.default">
                        </div>
                    `}
                </div>
                <div class="modal-footer">
                    <button class="btn" onclick="closeModal()">Cancel</button>
                    <button class="btn btn-primary" onclick="saveOauthConfig('${provider}')">Save</button>
                </div>
            </div>
        </div>
    `;

    const container = document.getElementById('modals-container');
    container.innerHTML = modalHtml;
}

window.closeModal = function() {
    const container = document.getElementById('modals-container');
    container.innerHTML = '';
};

window.saveOauthConfig = async function(provider) {
    const config = {
        name: document.getElementById('oauth-config-name')?.value || 'Unnamed',
        provider
    };

    if (provider === 'keycloak') {
        config.config = {
            authUrl: document.getElementById('kc-auth-url')?.value,
            tokenUrl: document.getElementById('kc-token-url')?.value,
            clientId: document.getElementById('kc-client-id')?.value,
            clientSecret: document.getElementById('kc-client-secret')?.value,
            realm: document.getElementById('kc-realm')?.value,
            scope: document.getElementById('kc-scope')?.value || 'openid profile'
        };
    } else {
        config.config = {
            authority: document.getElementById('ea-tenant-id')?.value,
            clientId: document.getElementById('ea-client-id')?.value,
            clientSecret: document.getElementById('ea-client-secret')?.value,
            scope: document.getElementById('ea-scope')?.value || 'https://graph.microsoft.com/.default'
        };
    }

    try {
        await api.saveOauthConfig(config);
        await loadOauthConfigs();
        closeModal();
    } catch (error) {
        showError('Failed to save OAuth config: ' + error.message);
    }
};

async function performOAuthFlow() {
    const oauthSelect = document.getElementById('oauth-config-select');
    const configId = parseInt(oauthSelect?.value);
    if (!configId) {
        showError('Please select an OAuth configuration');
        return;
    }

    const config = oauthConfigs.find(c => c.id === configId);
    if (!config) return;

    try {
        if (config.provider === 'keycloak') {
            await performKeycloakFlow(config.config);
        } else {
            await performEntraIdFlow(config.config);
        }
    } catch (error) {
        showError('OAuth flow failed: ' + error.message);
    }
}

async function performKeycloakFlow(config) {
    const redirectUri = 'http://127.0.0.1:3456/oauth/callback-keycloak';
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);

    const authUrl = new URL(config.authUrl);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', config.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('scope', config.scope);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');

    await api.openExternal(authUrl.toString());

    const tokenData = await api.getOauthToken();

    if (tokenData.code) {
        const tokenResponse = await fetch(config.tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: config.clientId,
                client_secret: config.clientSecret,
                code: tokenData.code,
                redirect_uri: redirectUri,
                code_verifier: codeVerifier
            })
        });

        const tokens = await tokenResponse.json();
        console.log('Received tokens:', tokens);
    }
}

async function performEntraIdFlow(config) {
    const redirectUri = 'http://127.0.0.1:3456/oauth/callback';
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);

    const authUrl = new URL(config.authority.replace('/v2.0', '') + '/oauth2/v2.0/authorize');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', config.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('scope', config.scope);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');

    await api.openExternal(authUrl.toString());

    const tokenData = await api.getOauthToken();

    if (tokenData.code) {
        const tokenUrl = new URL(config.authority.replace('/v2.0', '') + '/oauth2/v2.0/token');
        const tokenResponse = await fetch(tokenUrl.toString(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: config.clientId,
                client_secret: config.clientSecret,
                code: tokenData.code,
                redirect_uri: redirectUri,
                code_verifier: codeVerifier
            })
        });

        const tokens = await tokenResponse.json();
        console.log('Received tokens:', tokens);
    }
}

function generateCodeVerifier() {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

async function generateCodeChallenge(verifier) {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function escapeHtml(text) {
    if (typeof text !== 'string') return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}