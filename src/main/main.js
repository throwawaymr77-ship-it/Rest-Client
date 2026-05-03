const { app, BrowserWindow, ipcMain, shell, Menu, Tray, dialog, nativeTheme } = require('electron');
const path = require('path');
const logger = require('./logger');
const database = require('./database');
const oauthServer = require('./oauth-server');

let mainWindow = null;
let tray = null;

process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    dialog.showErrorBox('Error', `An unexpected error occurred: ${error.message}`);
    app.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

function createWindow() {
    logger.info('Creating main window...');
    
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 700,
        backgroundColor: '#1E1E2E',
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../preload/preload.js'),
            devTools: true
        }
    });

    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        logger.info('Main window displayed');
    });

    mainWindow.on('close', (event) => {
        if (tray) {
            event.preventDefault();
            mainWindow.hide();
            logger.info('Window hidden to tray');
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    createMenu();
}

function createMenu() {
    const template = [
        {
            label: 'File',
            submenu: [
                {
                    label: 'New Request',
                    accelerator: 'CmdOrCtrl+N',
                    click: () => mainWindow?.webContents.send('menu-action', 'new-request')
                },
                {
                    label: 'New Collection',
                    accelerator: 'CmdOrCtrl+Shift+N',
                    click: () => mainWindow?.webContents.send('menu-action', 'new-collection')
                },
                { type: 'separator' },
                {
                    label: 'Import Collection',
                    click: () => importCollection()
                },
                {
                    label: 'Export Collection',
                    click: () => mainWindow?.webContents.send('menu-action', 'export-collection')
                },
                { type: 'separator' },
                { role: 'quit' }
            ]
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' },
                { role: 'selectAll' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        {
            label: 'Collections',
            submenu: [
                {
                    label: 'Manage Collections',
                    click: () => mainWindow?.webContents.send('menu-action', 'manage-collections')
                }
            ]
        },
        {
            label: 'OAuth',
            submenu: [
                {
                    label: 'Configure Keycloak',
                    click: () => mainWindow?.webContents.send('menu-action', 'configure-keycloak')
                },
                {
                    label: 'Configure EntraID',
                    click: () => mainWindow?.webContents.send('menu-action', 'configure-entraid')
                },
                { type: 'separator' },
                {
                    label: 'Manage OAuth Configs',
                    click: () => mainWindow?.webContents.send('menu-action', 'manage-oauth')
                }
            ]
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'About',
                    click: () => {
                        dialog.showMessageBox(mainWindow, {
                            type: 'info',
                            title: 'About RestClient Desktop',
                            message: 'RestClient Desktop v1.0.0',
                            detail: 'A full-featured REST API client with OAuth2.0 support'
                        });
                    }
                }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

function createTray() {
    try {
        const iconPath = path.join(__dirname, '../assets/tray-icon.png');
        tray = new Tray(iconPath);
        
        const contextMenu = Menu.buildFromTemplate([
            {
                label: 'Show',
                click: () => {
                    mainWindow?.show();
                }
            },
            {
                label: 'Quit',
                click: () => {
                    tray = null;
                    app.quit();
                }
            }
        ]);
        
        tray.setToolTip('RestClient Desktop');
        tray.setContextMenu(contextMenu);
        
        tray.on('double-click', () => {
            mainWindow?.show();
        });
        
        logger.info('System tray created');
    } catch (error) {
        logger.warn('Could not create tray:', error.message);
    }
}

async function importCollection() {
    const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Import Collection',
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
        properties: ['openFile']
    });

    if (!result.canceled && result.filePaths.length > 0) {
        mainWindow?.webContents.send('import-collection', result.filePaths[0]);
    }
}

function setupIpcHandlers() {
    ipcMain.handle('db:get-collections', async () => {
        return database.getCollections();
    });

    ipcMain.handle('db:create-collection', async (event, name, description) => {
        return database.createCollection(name, description);
    });

    ipcMain.handle('db:update-collection', async (event, id, name, description) => {
        return database.updateCollection(id, name, description);
    });

    ipcMain.handle('db:delete-collection', async (event, id) => {
        return database.deleteCollection(id);
    });

    ipcMain.handle('db:get-requests', async (event, collectionId) => {
        return database.getRequests(collectionId);
    });

    ipcMain.handle('db:save-request', async (event, request) => {
        return database.saveRequest(request);
    });

    ipcMain.handle('db:update-request', async (event, request) => {
        return database.updateRequest(request);
    });

    ipcMain.handle('db:delete-request', async (event, id) => {
        return database.deleteRequest(id);
    });

    ipcMain.handle('db:get-history', async (event, limit = 100) => {
        return database.getHistory(limit);
    });

    ipcMain.handle('db:add-history', async (event, entry) => {
        return database.addHistory(entry);
    });

    ipcMain.handle('db:clear-history', async () => {
        return database.clearHistory();
    });

    ipcMain.handle('db:get-oauth-configs', async () => {
        return database.getOauthConfigs();
    });

    ipcMain.handle('db:save-oauth-config', async (event, config) => {
        return database.saveOauthConfig(config);
    });

    ipcMain.handle('db:delete-oauth-config', async (event, id) => {
        return database.deleteOauthConfig(id);
    });

    ipcMain.handle('oauth:start-server', async (event, port) => {
        return oauthServer.start(port);
    });

    ipcMain.handle('oauth:stop-server', async () => {
        return oauthServer.stop();
    });

    ipcMain.handle('oauth:get-token', async () => {
        return oauthServer.getToken();
    });

    ipcMain.handle('shell:open-external', async (event, url) => {
        return shell.openExternal(url);
    });

    ipcMain.handle('dialog:show-save-dialog', async (event, options) => {
        return dialog.showSaveDialog(mainWindow, options);
    });

    ipcMain.handle('dialog:show-open-dialog', async (event, options) => {
        return dialog.showOpenDialog(mainWindow, options);
    });

    logger.info('IPC handlers registered');
}

app.whenReady().then(async () => {
    logger.info('Application starting...');
    
    try {
        await database.initialize();
        logger.info('Database initialized');
        
        await oauthServer.start(3456);
        logger.info('OAuth callback server started on port 3456');
        
        createWindow();
        setupIpcHandlers();
        
        if (process.platform === 'darwin') {
            app.dock.hide();
        }
        
        logger.info('Application started successfully');
    } catch (error) {
        logger.error('Failed to start application:', error);
        dialog.showErrorBox('Startup Error', error.message);
        app.exit(1);
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

app.on('before-quit', () => {
    oauthServer.stop();
    if (tray) {
        tray.destroy();
        tray = null;
    }
});