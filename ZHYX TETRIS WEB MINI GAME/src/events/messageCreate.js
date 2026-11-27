'use strict';
const { Events } = require('discord.js');
const store = require('../store');
const { levelFromXp } = require('../lib/rules');

const XP_COOLDOWN_MS = 60_000;

module.exports = {
    name: Events.MessageCreate,
    async execute(message) {
        if (!message.guild || message.author.bot) return;
        const m = store.getMember(message.guild.id, message.author.id);
        const now = Date.now();
        if (now - m.lastXpAt < XP_COOLDOWN_MS) return;

        const before = levelFromXp(m.xp);
        m.xp += 15 + Math.floor(Math.random() * 11);
        m.lastXpAt = now;
        const after = levelFromXp(m.xp);
        const u = store.getUser(message.author.id);
        u.name = message.author.globalName || message.author.username || u.name;
        store.save();

        if (after > before && store.getGuild(message.guild.id).features.niveis) {
            message.channel.send({ content: `🎉 ${message.author} subiu para o **nível ${after}**!`, allowedMentions: { users: [message.author.id] } }).catch(() => {});
        }
    }
};
