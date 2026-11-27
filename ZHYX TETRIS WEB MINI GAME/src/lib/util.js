'use strict';
const { EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config');
const store = require('../store');

const cooldowns = new Map();

// Retorna 0 se liberado (e inicia o cooldown) ou quantos ms faltam
function cooldown(key, ms) {
    const now = Date.now();
    const until = cooldowns.get(key) || 0;
    if (until > now) return until - now;
    cooldowns.set(key, now + ms);
    return 0;
}

function embed(title, description, color = config.colors.main) {
    const e = new EmbedBuilder().setColor(color);
    if (title) e.setTitle(title);
    if (description) e.setDescription(description);
    return e;
}

const ephemeral = (content) => ({ content, flags: MessageFlags.Ephemeral });

// Guarda o nome para os rankings sem precisar buscar o usuário de novo
function touch(user) {
    const u = store.getUser(user.id);
    u.name = user.globalName || user.username || u.name;
    return u;
}

const isPrivacyAllowed = (userId, feature) => store.getUser(userId).privacy[feature] !== false;
const isGuildFeatureOn = (guildId, feature) => store.getGuild(guildId).features[feature] !== false;

module.exports = { cooldown, embed, ephemeral, touch, isPrivacyAllowed, isGuildFeatureOn };
