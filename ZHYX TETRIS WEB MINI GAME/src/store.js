'use strict';
const { Store } = require('./db');
const config = require('./config');

module.exports = new Store(config.dataDir);
