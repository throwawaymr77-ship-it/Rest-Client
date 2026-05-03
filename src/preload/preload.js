const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    getCollections: () => ipcRenderer.invoke('db:get-collections'),
    createCollection: (name, description) => ipcRenderer.invoke('db:create-collection', name, description),
    updateCollection: (id, name, description) => ipcRenderer.invoke('db:update-collection', id, name, description),
    deleteCollection: (id) => ipcRenderer.invoke('db:delete-collection', id),
    getRequests: (collectionId) => ipcRenderer.invoke('db:get-requests', collectionId),
    saveRequest: (request) => ipcRenderer.invoke('db:save-request', request),
    updateRequest: (request) => ipcRenderer.invoke('db:update-request', request),
    deleteRequest: (id) => ipcRenderer.invoke('db:delete-request', id),
    getHistory: (limit) => ipcRenderer.invoke('db:get-history', limit),
    addHistory: (entry) => ipcRenderer.invoke('db:add-history', entry),
    clearHistory: () => ipcRenderer.invoke('db:clear-history'),
    getOauthConfigs: () => ipcRenderer.invoke('db:get-oauth-configs'),
    saveOauthConfig: (config) => ipcRenderer.invoke('db:save-oauth-config', config),
    deleteOauthConfig: (id) => ipcRenderer.invoke('db:delete-oauth-config', id),
    startOauthServer: (port) => ipcRenderer.invoke('oauth:start-server', port),
    stopOauthServer: () => ipcRenderer.invoke('oauth:stop-server'),
    getOauthToken: () => ipcRenderer.invoke('oauth:get-token'),
    openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
    showSaveDialog: (options) => ipcRenderer.invoke('dialog:show-save-dialog', options),
    showOpenDialog: (options) => ipcRenderer.invoke('dialog:show-open-dialog', options),
    onMenuAction: (callback) => ipcRenderer.on('menu-action', (event, action) => callback(action)),
    onImportCollection: (callback) => ipcRenderer.on('import-collection', (event, path) => callback(path))
});