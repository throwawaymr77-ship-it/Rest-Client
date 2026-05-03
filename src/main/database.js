const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');
const logger = require('./logger');

let db = null;

function getDbPath() {
    const userDataPath = app.getPath('userData');
    return path.join(userDataPath, 'restclient.db');
}

function initialize() {
    const dbPath = getDbPath();
    const dbDir = path.dirname(dbPath);
    
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }
    
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    
    createTables();
    logger.info('Database initialized at:', dbPath);
}

function createTables() {
    db.exec(`
        CREATE TABLE IF NOT EXISTS collections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS folders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            collection_id INTEGER REFERENCES collections(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            parent_folder_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            collection_id INTEGER REFERENCES collections(id) ON DELETE CASCADE,
            folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
            name TEXT NOT NULL,
            method TEXT NOT NULL DEFAULT 'GET',
            url TEXT NOT NULL DEFAULT '',
            headers TEXT DEFAULT '[]',
            body TEXT DEFAULT '',
            body_type TEXT DEFAULT 'none',
            pre_request_script TEXT DEFAULT '',
            test_script TEXT DEFAULT '',
            auth_type TEXT DEFAULT 'none',
            auth_config TEXT DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            method TEXT NOT NULL,
            url TEXT NOT NULL,
            headers TEXT DEFAULT '[]',
            body TEXT DEFAULT '',
            response_status INTEGER DEFAULT 0,
            response_headers TEXT DEFAULT '{}',
            response_body TEXT DEFAULT '',
            response_time INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS oauth_configs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            provider TEXT NOT NULL,
            config TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
    `);
}

function getCollections() {
    return db.prepare('SELECT * FROM collections ORDER BY name').all();
}

function createCollection(name, description = '') {
    const stmt = db.prepare('INSERT INTO collections (name, description) VALUES (?, ?)');
    const result = stmt.run(name, description);
    return { id: result.lastInsertRowid, name, description };
}

function updateCollection(id, name, description = '') {
    const stmt = db.prepare('UPDATE collections SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    stmt.run(name, description, id);
    return { id, name, description };
}

function deleteCollection(id) {
    db.prepare('DELETE FROM collections WHERE id = ?').run(id);
    return { success: true };
}

function getRequests(collectionId) {
    if (collectionId) {
        return db.prepare('SELECT * FROM requests WHERE collection_id = ? ORDER BY name').all(collectionId);
    }
    return db.prepare('SELECT * FROM requests ORDER BY updated_at DESC').all();
}

function saveRequest(request) {
    const stmt = db.prepare(`
        INSERT INTO requests (collection_id, folder_id, name, method, url, headers, body, body_type, pre_request_script, test_script, auth_type, auth_config)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
        request.collectionId || null,
        request.folderId || null,
        request.name,
        request.method || 'GET',
        request.url || '',
        JSON.stringify(request.headers || []),
        request.body || '',
        request.bodyType || 'none',
        request.preRequestScript || '',
        request.testScript || '',
        request.authType || 'none',
        JSON.stringify(request.authConfig || {})
    );
    return { id: result.lastInsertRowid, ...request };
}

function updateRequest(request) {
    const stmt = db.prepare(`
        UPDATE requests SET 
            collection_id = ?, folder_id = ?, name = ?, method = ?, url = ?, 
            headers = ?, body = ?, body_type = ?, pre_request_script = ?, test_script = ?,
            auth_type = ?, auth_config = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `);
    stmt.run(
        request.collectionId || null,
        request.folderId || null,
        request.name,
        request.method,
        request.url,
        JSON.stringify(request.headers || []),
        request.body || '',
        request.bodyType || 'none',
        request.preRequestScript || '',
        request.testScript || '',
        request.authType || 'none',
        JSON.stringify(request.authConfig || {}),
        request.id
    );
    return request;
}

function deleteRequest(id) {
    db.prepare('DELETE FROM requests WHERE id = ?').run(id);
    return { success: true };
}

function getHistory(limit = 100) {
    return db.prepare('SELECT * FROM history ORDER BY created_at DESC LIMIT ?').all(limit);
}

function addHistory(entry) {
    const stmt = db.prepare(`
        INSERT INTO history (method, url, headers, body, response_status, response_headers, response_body, response_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
        entry.method,
        entry.url,
        JSON.stringify(entry.headers || []),
        entry.body || '',
        entry.responseStatus || 0,
        JSON.stringify(entry.responseHeaders || {}),
        entry.responseBody || '',
        entry.responseTime || 0
    );
    return { id: result.lastInsertRowid, ...entry };
}

function clearHistory() {
    db.prepare('DELETE FROM history').run();
    return { success: true };
}

function getOauthConfigs() {
    const rows = db.prepare('SELECT * FROM oauth_configs ORDER BY name').all();
    return rows.map(row => ({
        ...row,
        config: JSON.parse(row.config)
    }));
}

function saveOauthConfig(config) {
    if (config.id) {
        const stmt = db.prepare(`
            UPDATE oauth_configs SET name = ?, provider = ?, config = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `);
        stmt.run(config.name, config.provider, JSON.stringify(config.config), config.id);
        return config;
    } else {
        const stmt = db.prepare(`
            INSERT INTO oauth_configs (name, provider, config) VALUES (?, ?, ?)
        `);
        const result = stmt.run(config.name, config.provider, JSON.stringify(config.config));
        return { ...config, id: result.lastInsertRowid };
    }
}

function deleteOauthConfig(id) {
    db.prepare('DELETE FROM oauth_configs WHERE id = ?').run(id);
    return { success: true };
}

function getSetting(key) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : null;
}

function setSetting(key, value) {
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

function close() {
    if (db) {
        db.close();
        db = null;
    }
}

module.exports = {
    initialize,
    getCollections,
    createCollection,
    updateCollection,
    deleteCollection,
    getRequests,
    saveRequest,
    updateRequest,
    deleteRequest,
    getHistory,
    addHistory,
    clearHistory,
    getOauthConfigs,
    saveOauthConfig,
    deleteOauthConfig,
    getSetting,
    setSetting,
    close
};