const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const logger = require('./logger');

let db = null;
let SQL = null;

function getDbPath() {
    const userDataPath = app.getPath('userData');
    return path.join(userDataPath, 'restclient.db');
}

async function initialize() {
    const dbPath = getDbPath();
    const dbDir = path.dirname(dbPath);
    
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }
    
    const wasmPath = app.isPackaged 
        ? path.join(process.resourcesPath, 'sql-wasm.wasm')
        : path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm');
    
    SQL = await initSqlJs({
        locateFile: () => wasmPath
    });
    
    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        db = new SQL.Database(fileBuffer);
    } else {
        db = new SQL.Database();
    }
    
    createTables();
    saveDatabase();
    logger.info('Database initialized at:', dbPath);
}

function saveDatabase() {
    if (db) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(getDbPath(), buffer);
    }
}

function createTables() {
    db.run(`
        CREATE TABLE IF NOT EXISTS collections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    db.run(`
        CREATE TABLE IF NOT EXISTS folders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            collection_id INTEGER REFERENCES collections(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            parent_folder_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    db.run(`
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
        )
    `);
    
    db.run(`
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
        )
    `);
    
    db.run(`
        CREATE TABLE IF NOT EXISTS oauth_configs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            provider TEXT NOT NULL,
            config TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    db.run(`
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    `);
}

function queryAll(sql, params = []) {
    const stmt = db.prepare(sql);
    if (params.length > 0) {
        stmt.bind(params);
    }
    const results = [];
    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
}

function queryOne(sql, params = []) {
    const stmt = db.prepare(sql);
    if (params.length > 0) {
        stmt.bind(params);
    }
    let result = null;
    if (stmt.step()) {
        result = stmt.getAsObject();
    }
    stmt.free();
    return result;
}

function runQuery(sql, params = []) {
    db.run(sql, params);
    saveDatabase();
}

function getCollections() {
    return queryAll('SELECT * FROM collections ORDER BY name');
}

function createCollection(name, description = '') {
    runQuery('INSERT INTO collections (name, description) VALUES (?, ?)', [name, description]);
    const lastId = queryOne('SELECT last_insert_rowid() as id');
    return { id: lastId.id, name, description };
}

function updateCollection(id, name, description = '') {
    runQuery('UPDATE collections SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [name, description, id]);
    return { id, name, description };
}

function deleteCollection(id) {
    runQuery('DELETE FROM collections WHERE id = ?', [id]);
    return { success: true };
}

function getRequests(collectionId) {
    if (collectionId) {
        return queryAll('SELECT * FROM requests WHERE collection_id = ? ORDER BY name', [collectionId]);
    }
    return queryAll('SELECT * FROM requests ORDER BY updated_at DESC');
}

function saveRequest(request) {
    runQuery(`
        INSERT INTO requests (collection_id, folder_id, name, method, url, headers, body, body_type, pre_request_script, test_script, auth_type, auth_config)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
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
    ]);
    const lastId = queryOne('SELECT last_insert_rowid() as id');
    return { id: lastId.id, ...request };
}

function updateRequest(request) {
    runQuery(`
        UPDATE requests SET 
            collection_id = ?, folder_id = ?, name = ?, method = ?, url = ?, 
            headers = ?, body = ?, body_type = ?, pre_request_script = ?, test_script = ?,
            auth_type = ?, auth_config = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `, [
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
    ]);
    return request;
}

function deleteRequest(id) {
    runQuery('DELETE FROM requests WHERE id = ?', [id]);
    return { success: true };
}

function getHistory(limit = 100) {
    return queryAll('SELECT * FROM history ORDER BY created_at DESC LIMIT ?', [limit]);
}

function addHistory(entry) {
    runQuery(`
        INSERT INTO history (method, url, headers, body, response_status, response_headers, response_body, response_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
        entry.method,
        entry.url,
        JSON.stringify(entry.headers || []),
        entry.body || '',
        entry.responseStatus || 0,
        JSON.stringify(entry.responseHeaders || {}),
        entry.responseBody || '',
        entry.responseTime || 0
    ]);
    const lastId = queryOne('SELECT last_insert_rowid() as id');
    return { id: lastId.id, ...entry };
}

function clearHistory() {
    runQuery('DELETE FROM history');
    return { success: true };
}

function getOauthConfigs() {
    const rows = queryAll('SELECT * FROM oauth_configs ORDER BY name');
    return rows.map(row => ({
        ...row,
        config: JSON.parse(row.config)
    }));
}

function saveOauthConfig(config) {
    if (config.id) {
        runQuery(`
            UPDATE oauth_configs SET name = ?, provider = ?, config = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [config.name, config.provider, JSON.stringify(config.config), config.id]);
        return config;
    } else {
        runQuery(`
            INSERT INTO oauth_configs (name, provider, config) VALUES (?, ?, ?)
        `, [config.name, config.provider, JSON.stringify(config.config)]);
        const lastId = queryOne('SELECT last_insert_rowid() as id');
        return { ...config, id: lastId.id };
    }
}

function deleteOauthConfig(id) {
    runQuery('DELETE FROM oauth_configs WHERE id = ?', [id]);
    return { success: true };
}

function getSetting(key) {
    const row = queryOne('SELECT value FROM settings WHERE key = ?', [key]);
    return row ? row.value : null;
}

function setSetting(key, value) {
    runQuery('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

function close() {
    if (db) {
        saveDatabase();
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