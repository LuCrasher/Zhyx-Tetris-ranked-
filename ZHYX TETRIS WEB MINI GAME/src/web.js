'use strict';
// Painel web de administração — servidor HTTP na porta 80 (acessível pelo subdomínio).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { ChannelType } = require('discord.js');

const PORT = Number(process.env.PORT || 80);
const PASSWORD = process.env.DASHBOARD_PASSWORD || '';
const COOKIE_NAME = 'zhyx_auth';
const startedAt = Date.now();

let app = { client: null, store: null };
let server = null;

const isAuthed = (req) => {
    if (!PASSWORD) return true;
    const m = /(?:^|;\s*)zhyx_auth=([^;]+)/.exec(req.headers.cookie || '');
    return m && decodeURIComponent(m[1]) === PASSWORD;
};

const send = (res, status, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { 'Content-Type': type });
    res.end(body);
};

const readBody = (req) => new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
        data += chunk;
        if (data.length > 100_000) reject(new Error('Corpo grande demais.'));
    });
    req.on('end', () => {
        try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('JSON inválido.')); }
    });
    req.on('error', reject);
});

const apiStatus = () => {
    const c = app.client;
    return {
        ok: true,
        bot: c.user ? { tag: c.user.tag, id: c.user.id } : null,
        ready: c.isReady(),
        uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        guilds: c.guilds.cache.size,
        members: c.guilds.cache.reduce((a, g) => a + (g.memberCount || 0), 0),
        commands: c.commands ? c.commands.size : 0,
        db: {
            users: Object.keys(app.store.data.users).length,
            members: Object.keys(app.store.data.members).length,
            guilds: Object.keys(app.store.data.guilds).length
        }
    };
};

const apiGuilds = () => {
    const list = [];
    for (const g of app.client.guilds.cache.values()) {
        const cfg = app.store.getGuild(g.id);
        const channels = g.channels.cache
            .filter((ch) => ch.type === ChannelType.GuildText)
            .map((ch) => ({ id: ch.id, name: ch.name }));
        list.push({
            id: g.id,
            name: g.name,
            memberCount: g.memberCount || 0,
            channels,
            config: {
                welcome: cfg.welcome.channelId,
                goodbye: cfg.goodbye.channelId,
                autoroleId: cfg.autoroleId,
                logChannelId: cfg.logChannelId,
                liveChannelId: cfg.liveChannelId,
                features: cfg.features,
                streamerName: cfg.streamerName,
                streamers: cfg.streamers.length
            }
        });
    }
    return { ok: true, guilds: list };
};

const apiTop = (guildId) => ({
    ok: true,
    users: app.store.rankUsersByBalance(10),
    xp: guildId ? app.store.rankMembersByXp(guildId, 10) : null,
    guildId
});

async function announce(body) {
    const c = app.client;
    if (!c || !c.isReady()) return { ok: false, error: 'O bot não está conectado ao Discord.' };
    const { guildId, channelId, message } = body || {};
    if (!guildId || !channelId || typeof message !== 'string' || !message.trim()) return { ok: false, error: 'Preencha servidor, canal e mensagem.' };
    if (message.length > 2000) return { ok: false, error: 'Mensagem muito longa (máx. 2000 caracteres).' };
    const channel = await c.channels.fetch(channelId);
    if (!channel || channel.guildId !== guildId) return { ok: false, error: 'Canal inválido para esse servidor.' };
    await channel.send(message);
    return { ok: true };
}

async function login(req, res) {
    const body = await readBody(req);
    if (body && body.password && body.password === PASSWORD) {
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': `${COOKIE_NAME}=${encodeURIComponent(PASSWORD)}; Path=/; Max-Age=86400`
        });
        res.end(JSON.stringify({ ok: true }));
    } else {
        send(res, 401, JSON.stringify({ ok: false, error: 'Senha incorreta.' }));
    }
}

const serveDashboard = (res) => {
    try {
        const html = fs.readFileSync(path.join(__dirname, 'dashboard.html'));
        send(res, 200, html, 'text/html; charset=utf-8');
    } catch (err) {
        send(res, 500, 'Erro ao carregar o painel.', 'text/plain; charset=utf-8');
    }
};

const handler = async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    try {
        if (req.method === 'GET' && p === '/') return serveDashboard(res);
        if (req.method === 'POST' && p === '/login') return login(req, res);

        if (!isAuthed(req)) return send(res, 401, JSON.stringify({ ok: false, error: 'Não autorizado. Faça login.' }));

        if (req.method === 'GET' && p === '/api/status') return send(res, 200, JSON.stringify(apiStatus()));
        if (req.method === 'GET' && p === '/api/guilds') return send(res, 200, JSON.stringify(apiGuilds()));
        if (req.method === 'GET' && p === '/api/top') return send(res, 200, JSON.stringify(apiTop(url.searchParams.get('guild'))));
        if (req.method === 'POST' && p === '/api/flush') {
            app.store.flush();
            return send(res, 200, JSON.stringify({ ok: true }));
        }
        if (req.method === 'POST' && p === '/api/announce') {
            const body = await readBody(req);
            return send(res, 200, JSON.stringify(await announce(body)));
        }
        send(res, 404, JSON.stringify({ ok: false, error: 'Não encontrado.' }));
    } catch (err) {
        send(res, 500, JSON.stringify({ ok: false, error: err.message }));
    }
};

function start(refs) {
    app = refs;
    if (server) return;
    server = http.createServer(handler);
    server.on('error', (err) => console.error('[web] Erro no servidor HTTP:', err.message));
    server.listen(PORT, '0.0.0.0', () => console.log(`🌐 Painel web de administração em http://0.0.0.0:${PORT}`));
}

function stop() {
    if (server) { server.close(); server = null; }
}

module.exports = { start, stop };