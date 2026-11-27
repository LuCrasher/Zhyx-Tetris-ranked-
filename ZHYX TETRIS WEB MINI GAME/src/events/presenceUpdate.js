'use strict';
const { Events, ActivityType } = require('discord.js');
const store = require('../store');
const { isPrivacyAllowed, isGuildFeatureOn } = require('../lib/util');
const { sendLiveAnnouncement } = require('../services/live');

const SIX_HOURS = 6 * 60 * 60 * 1000;

// 1) Avisos "me avise quando ficar online"  2) Aviso de live pelo status "Transmitindo" do Discord
async function handleOnlineAlerts(oldP, newP, guild, user) {
    const wasOffline = !oldP || oldP.status === 'offline';
    const isOnline = newP.status && newP.status !== 'offline';
    if (!wasOffline || !isOnline) return;

    const hits = store.data.alerts.filter((a) => a.targetId === user.id && a.guildId === guild.id);
    if (!hits.length) return;
    if (!isPrivacyAllowed(user.id, 'online') || !isGuildFeatureOn(guild.id, 'online')) return;

    for (const a of hits) {
        const watcher = await newP.client.users.fetch(a.watcherId).catch(() => null);
        if (watcher) await watcher.send(`🟢 **${user.globalName || user.username}** ficou online em **${guild.name}**!`).catch(() => {});
    }
    store.data.alerts = store.data.alerts.filter((a) => !hits.includes(a));
    store.save();
}

async function handleStreaming(oldP, newP, guild, user) {
    const streaming = (newP.activities || []).find((a) => a.type === ActivityType.Streaming && a.url);
    if (!streaming) return;
    const wasStreaming = (oldP?.activities || []).some((a) => a.type === ActivityType.Streaming && a.url === streaming.url);
    if (wasStreaming) return;

    const g = store.getGuild(guild.id);
    if (!g.liveChannelId || g.features.streamer === false || !isPrivacyAllowed(user.id, 'streamer')) return;

    const key = `${guild.id}:${user.id}`;
    if (Date.now() - (store.data.liveAnnounced[key] || 0) < SIX_HOURS) return; // no máximo 1 aviso a cada 6h por pessoa
    const channel = guild.channels.cache.get(g.liveChannelId);
    if (!channel || !channel.isTextBased()) return;

    try {
        await sendLiveAnnouncement(channel, {
            name: newP.member?.displayName || user.globalName || user.username,
            url: streaming.url,
            title: streaming.details || null,
            game: streaming.state || null,
            avatar: user.displayAvatarURL({ size: 128 })
        });
        store.data.liveAnnounced[key] = Date.now();
        store.save();
    } catch (err) {
        console.warn(`[live] não consegui avisar em ${guild.name}: ${err.message}`);
    }
}

module.exports = {
    name: Events.PresenceUpdate,
    async execute(oldPresence, newPresence) {
        const guild = newPresence.guild;
        const user = newPresence.user;
        if (!guild || !user || user.bot) return;
        await handleOnlineAlerts(oldPresence, newPresence, guild, user);
        await handleStreaming(oldPresence, newPresence, guild, user);
    }
};
