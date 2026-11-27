'use strict';

// Troca {user} {username} {server} {count} nas mensagens de boas-vindas/saída
function fillTemplate(text, { userId, username, server, count }) {
    return String(text)
        .replace(/\{user\}/g, userId ? `<@${userId}>` : username)
        .replace(/\{username\}/g, username)
        .replace(/\{server\}/g, server)
        .replace(/\{count\}/g, String(count));
}

// Troca {streamer} {game} {title} {url} {role} nos avisos de live
function fillLive(text, vars) {
    return String(text).replace(/\{(streamer|game|title|url|role)\}/g, (_, key) => vars[key] ?? '');
}

const DEFAULT_LIVE_TEMPLATE = '🔴 **{streamer}** está **AO VIVO**! {role}\n{url}';

const PLATFORM_URLS = {
    twitch: (h) => `https://twitch.tv/${h}`,
    youtube: (h) => `https://youtube.com/@${h}`,
    instagram: (h) => `https://instagram.com/${h}`,
    tiktok: (h) => `https://tiktok.com/@${h}`,
    kick: (h) => `https://kick.com/${h}`
};

// Aceita "@usuario", "usuario" ou um link https completo. Retorna null se for inválido.
function normalizeLink(platform, raw) {
    const v = String(raw ?? '').trim();
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) {
        try { return new URL(v).toString().slice(0, 200); } catch (_) { return null; }
    }
    const handle = v.replace(/^@/, '').replace(/[^\w.\-]/g, '').slice(0, 50);
    return handle ? PLATFORM_URLS[platform](handle) : null;
}

module.exports = { fillTemplate, fillLive, DEFAULT_LIVE_TEMPLATE, PLATFORM_URLS, normalizeLink };
