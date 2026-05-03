const log = require('electron-log');
const path = require('path');
const { app } = require('electron');

const logPath = path.join(app.getPath('userData'), 'logs');

log.transports.file.resolvePathFn = () => path.join(logPath, 'restclient.log');
log.transports.file.maxSize = 5 * 1024 * 1024;
log.transports.console.level = 'debug';
log.transports.file.level = 'info';

module.exports = {
    info: (...args) => log.info(args.join(' ')),
    warn: (...args) => log.warn(args.join(' ')),
    error: (...args) => log.error(args.join(' ')),
    debug: (...args) => log.debug(args.join(' '))
};