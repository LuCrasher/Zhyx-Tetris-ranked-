'use strict';
const config = require('../config');
const store = require('../store');
const { sendLiveAnnouncement } = require('./live');

let token = null;
let tokenExpiresAt = 0;
let running = false;

async function getToken() {
    if (token && Date.now() < tokenExpiresAt - 60_000) return token;
    const res = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            client_id: config.twitch.clientId,
            client_secret: config.twitch.clientSecret,
            grant_type: 'client_credentials'
        })
    });
    if (!res.ok) throw new Error(`Não consegui o token da Twitch (HTTP ${res.status}). Confira TWITCH_CLIENT_ID/SECRET.`);
    const json = await res.json();
    token = json.access_token;
    tokenExpiresAt = Date.now() + json.expires_in * 1000;
    return token;
}

async function fetchStreams(logins) {
    const out = [];
    for (let k = 0; k < logins.length; k += 100) {
        const qs = logins.slice(k, k + 100).map((l) => `user_login=${encodeURIComponent(l)}`).join('&');
        const request = async () => fetch(`https://api.twitch.tv/helix/streams?${qs}`, {
            headers: { 'Client-Id': config.twitch.clientId, Authorization: `Bearer ${await getToken()}` }
        });
        let res = await request();
        if (res.status === 401) { token = null; res = await request(); }
        if (!res.ok) throw new Error(`A Twitch respondeu HTTP ${res.status}.`);
        out.push(...(await res.json()).data);
    }
    return out;
}

async function poll(client) {
    if (running) return;
    running = true;
    try {
        const entries = [];
        for (const [guildId, g] of Object.entries(store.data.guilds)) {
            if (g.features && g.features.streamer === false) continue;
            for (const s of g.streamers || []) entries.push({ guildId, s });
        }
        if (!entries.length) return;

        const logins = [...new Set(entries.map((e) => e.s.login.toLowerCase()))];
        const live = new Map((await fetchStreams(logins)).map((st) => [st.user_login.toLowerCase(), st]));

        for (const { s } of entries) {
            const stream = live.get(s.login.toLowerCase());
            if (!stream || s.lastStreamId === stream.id) continue;
            const channel = client.channels.cache.get(s.channelId);
            if (!channel || !channel.isTextBased()) continue;
            try {
                await sendLiveAnnouncement(channel, {
                    name: stream.user_name,
                    url: `https://twitch.tv/${stream.user_login}`,
                    title: stream.title,
                    game: stream.game_name,
                    viewers: stream.viewer_count,
                    image: `${stream.thumbnail_url.replace('{width}', '1280').replace('{height}', '720')}?t=${Date.now()}`,
                    roleId: s.roleId,
                    template: s.message
                });
                s.lastStreamId = stream.id; // só marca depois de enviar com sucesso
                store.save();
            } catch (err) {
                console.warn(`[twitch] não consegui avisar em ${s.channelId}: ${err.message}`);
            }
        }
    } catch (err) {
        console.error('[twitch]', err.message);
    } finally {
        running = false;
    }
}

function startTwitchPolling(client) {
    if (!config.twitch.clientId || !config.twitch.clientSecret) {
        console.log('[twitch] Sem TWITCH_CLIENT_ID/SECRET: avisos pela API da Twitch desativados (o aviso pelo status do Discord continua).');
        return;
    }
    poll(client);
    setInterval(() => poll(client), config.twitch.pollMs).unref();
}

module.exports = { startTwitchPolling };
