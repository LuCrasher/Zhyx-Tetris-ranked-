'use strict';
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_WELCOME = '👋 Bem-vindo(a) ao **{server}**, {user}! Agora somos **{count}** membros.';
const DEFAULT_GOODBYE = '😢 **{username}** saiu do servidor. Até mais!';

const defaultUser = () => ({
    name: '', balance: 0, lastDaily: 0, streak: 0, rep: 0, lastRep: 0, about: '', marriedTo: null,
    privacy: { gamer: true, spotify: true, online: true, streamer: true }
});

const defaultGuild = () => ({
    welcome: { channelId: null, message: DEFAULT_WELCOME },
    goodbye: { channelId: null, message: DEFAULT_GOODBYE },
    autoroleId: null,
    registro: { genero: {}, idade: {} },
    logChannelId: null,
    liveChannelId: null,
    features: { gamer: true, spotify: true, online: true, streamer: true, niveis: true },
    streamerName: '',
    links: {},
    streamers: [],
    deals: {}
});

// Banco de dados simples em arquivo JSON (gravação atômica). Ótimo para centenas de servidores pequenos.
class Store {
    constructor(dir) {
        this.dir = dir;
        this.file = path.join(dir, 'db.json');
        this.timer = null;
        this.data = { users: {}, members: {}, guilds: {}, alerts: [], liveAnnounced: {}, polls: [] };
        this.load();
    }

    load() {
        fs.mkdirSync(this.dir, { recursive: true });
        let raw;
        try {
            raw = fs.readFileSync(this.file, 'utf8');
        } catch (err) {
            if (err.code === 'ENOENT') return;
            throw err;
        }
        try {
            this.data = { ...this.data, ...JSON.parse(raw) };
        } catch (_) {
            const backup = path.join(this.dir, `db.corrupt.${Date.now()}.json`);
            fs.renameSync(this.file, backup);
            console.error(`[db] db.json ilegível. Copiado para ${backup}; começando um banco novo.`);
        }
    }

    getUser(id) {
        const u = this.data.users[id] ?? (this.data.users[id] = defaultUser());
        u.privacy = { ...defaultUser().privacy, ...(u.privacy || {}) };
        return u;
    }

    getMember(guildId, userId) {
        const key = `${guildId}:${userId}`;
        return this.data.members[key] ?? (this.data.members[key] = { xp: 0, lastXpAt: 0, warns: [] });
    }

    getGuild(id) {
        const g = this.data.guilds[id] ?? (this.data.guilds[id] = defaultGuild());
        const d = defaultGuild();
        g.welcome = { ...d.welcome, ...(g.welcome || {}) };
        g.goodbye = { ...d.goodbye, ...(g.goodbye || {}) };
        g.features = { ...d.features, ...(g.features || {}) };
        g.registro = { genero: {}, idade: {}, ...(g.registro || {}) };
        g.registro.genero = g.registro.genero || {};
        g.registro.idade = g.registro.idade || {};
        for (const cat of ['genero', 'idade']) {
            for (const [k, v] of Object.entries(g.registro[cat])) {
                if (typeof v === 'string') g.registro[cat][k] = { roleId: v, emoji: REGISTRO_EMOJIS[cat][k] || '✅' };
            }
        }
        g.links = g.links || {};
        g.streamers = g.streamers || [];
        return g;
    }

    rankUsersByBalance(limit = 10) {
        return Object.entries(this.data.users)
            .map(([id, u]) => ({ id, name: u.name, balance: u.balance || 0 }))
            .filter((u) => u.balance > 0)
            .sort((a, b) => b.balance - a.balance)
            .slice(0, limit);
    }

    rankMembersByXp(guildId, limit = 10) {
        const prefix = `${guildId}:`;
        return Object.entries(this.data.members)
            .filter(([key]) => key.startsWith(prefix))
            .map(([key, m]) => ({ id: key.slice(prefix.length), xp: m.xp || 0 }))
            .filter((m) => m.xp > 0)
            .sort((a, b) => b.xp - a.xp)
            .slice(0, limit);
    }

    positionInGuildXp(guildId, userId) {
        const all = this.rankMembersByXp(guildId, Number.MAX_SAFE_INTEGER);
        const idx = all.findIndex((m) => m.id === userId);
        return idx === -1 ? null : idx + 1;
    }

    getPolls(guildId = null) {
        return this.data.polls.filter((p) => !guildId || p.guildId === guildId);
    }

    findPollByMessage(messageId) {
        return this.data.polls.find((p) => p.messageId === messageId) || null;
    }

    addPoll(poll) {
        this.data.polls.push(poll);
        this.save();
    }

    removePoll(pollId) {
        const before = this.data.polls.length;
        this.data.polls = this.data.polls.filter((p) => p.id !== pollId);
        if (this.data.polls.length !== before) this.save();
    }

    removePollsByMessage(messageId) {
        const before = this.data.polls.length;
        this.data.polls = this.data.polls.filter((p) => p.messageId !== messageId);
        if (this.data.polls.length !== before) this.save();
    }

    save() {
        if (this.timer) return;
        this.timer = setTimeout(() => this.flush(), 300);
        if (this.timer.unref) this.timer.unref();
    }

    flush() {
        if (this.timer) { clearTimeout(this.timer); this.timer = null; }
        const tmp = `${this.file}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(this.data));
        fs.renameSync(tmp, this.file);
    }
}

const REGISTRO_EMOJIS = {
    genero: { masculino: '♂️', feminino: '♀️', outro: '⚧️' },
    idade: { '13-17': '🧒', '18-24': '🧑', '25-34': '🧔', '35+': '👴' }
};

module.exports = { Store, DEFAULT_WELCOME, DEFAULT_GOODBYE, REGISTRO_EMOJIS };
