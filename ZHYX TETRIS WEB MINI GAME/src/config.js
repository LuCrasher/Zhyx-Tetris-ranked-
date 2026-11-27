'use strict';
const path = require('node:path');
require('dotenv').config();

const required = (name) => {
    const value = process.env[name];
    if (!value) throw new Error(`Falta a variável ${name} no arquivo .env`);
    return value;
};

module.exports = {
    token: () => required('DISCORD_TOKEN'),
    clientId: () => required('CLIENT_ID'),
    guildId: process.env.GUILD_ID || null,
    twitch: {
        clientId: process.env.TWITCH_CLIENT_ID || null,
        clientSecret: process.env.TWITCH_CLIENT_SECRET || null,
        pollMs: 60_000
    },
    gameUrl: process.env.GAME_URL || '',
    habbo: { hotel: process.env.HABBO_HOTEL || 'com.br' },
    dataDir: path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data')),
    currency: { name: 'PTS', emoji: '💎' },
    colors: { main: 0x8b5cf6, ok: 0x22c55e, warn: 0xf59e0b, error: 0xef4444, spotify: 0x1db954, twitch: 0x9146ff }
};
