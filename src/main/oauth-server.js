const express = require('express');
const http = require('http');
const { URL } = require('url');
const logger = require('./logger');

let server = null;
let app = null;
let tokenData = null;
let tokenPromise = null;
let tokenResolve = null;

async function start(port = 3456) {
    if (server) {
        await stop();
    }
    
    app = express();
    
    app.get('/oauth/callback', handleCallback);
    app.get('/oauth/callback-keycloak', handleKeycloakCallback);
    app.get('/health', (req, res) => res.json({ status: 'ok' }));
    
    return new Promise((resolve, reject) => {
        server = http.createServer(app);
        server.listen(port, '127.0.0.1', () => {
            logger.info(`OAuth callback server started on port ${port}`);
            resolve(port);
        });
        
        server.on('error', (error) => {
            logger.error('OAuth server error:', error);
            reject(error);
        });
    });
}

function handleCallback(req, res) {
    const { code, state, error, error_description } = req.query;
    
    if (error) {
        logger.error('OAuth callback error:', error, error_description);
        tokenData = { error, error_description };
        if (tokenResolve) {
            tokenResolve(tokenData);
            tokenResolve = null;
        }
        res.send(`
            <html>
            <body>
                <h2 style="color: #F38BA8;">Authentication Failed</h2>
                <p>${error}: ${error_description}</p>
                <p>You can close this window and return to the application.</p>
                <script>setTimeout(() => window.close(), 3000)</script>
            </body>
            </html>
        `);
        return;
    }
    
    logger.info('OAuth callback received with code');
    tokenData = { code, state };
    
    if (tokenResolve) {
        tokenResolve(tokenData);
        tokenResolve = null;
    }
    
    res.send(`
        <html>
        <body>
            <h2 style="color: #A6E3A1;">Authentication Successful</h2>
            <p>You can close this window and return to the application.</p>
            <script>setTimeout(() => window.close(), 2000)</script>
        </body>
        </html>
    `);
}

function handleKeycloakCallback(req, res) {
    const { code, state, session_state, error, error_description } = req.query;
    
    if (error) {
        logger.error('Keycloak callback error:', error, error_description);
        tokenData = { error, error_description };
        if (tokenResolve) {
            tokenResolve(tokenData);
            tokenResolve = null;
        }
        res.send(`
            <html>
            <body>
                <h2 style="color: #F38BA8;">Authentication Failed</h2>
                <p>${error}: ${error_description}</p>
                <p>You can close this window and return to the application.</p>
                <script>setTimeout(() => window.close(), 3000)</script>
            </body>
            </html>
        `);
        return;
    }
    
    logger.info('Keycloak callback received');
    tokenData = { code, state, session_state };
    
    if (tokenResolve) {
        tokenResolve(tokenData);
        tokenResolve = null;
    }
    
    res.send(`
        <html>
        <body>
            <h2 style="color: #A6E3A1;">Authentication Successful</h2>
            <p>You can close this window and return to the application.</p>
            <script>setTimeout(() => window.close(), 2000)</script>
        </body>
        </html>
    `);
}

function getToken() {
    return new Promise((resolve) => {
        tokenResolve = resolve;
        tokenPromise = tokenResolve;
        
        setTimeout(() => {
            if (tokenResolve) {
                tokenResolve({ error: 'timeout', error_description: 'Authentication timed out' });
                tokenResolve = null;
            }
        }, 120000);
    });
}

async function stop() {
    return new Promise((resolve) => {
        if (server) {
            server.close(() => {
                logger.info('OAuth callback server stopped');
                server = null;
                app = null;
                resolve();
            });
        } else {
            resolve();
        }
    });
}

function getTokenData() {
    return tokenData;
}

module.exports = {
    start,
    stop,
    getToken,
    getTokenData
};