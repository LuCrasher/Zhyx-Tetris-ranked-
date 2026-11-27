'use strict';
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const { embed } = require('../lib/util');
const { truncate } = require('../lib/format');
const { fillLive, DEFAULT_LIVE_TEMPLATE } = require('../lib/template');

// d: { name, url, title?, game?, viewers?, image?, avatar?, roleId?, template? }
async function sendLiveAnnouncement(channel, d) {
    const text = fillLive(d.template || DEFAULT_LIVE_TEMPLATE, {
        streamer: d.name,
        game: d.game || '—',
        title: d.title || '',
        url: d.url,
        role: d.roleId ? `<@&${d.roleId}>` : ''
    }).trim();

    const e = embed(`🔴 ${d.name} está AO VIVO!`, d.title ? `**${truncate(d.title, 200)}**` : null, config.colors.twitch).setURL(d.url);
    if (d.game) e.addFields({ name: 'Jogando', value: truncate(d.game, 100), inline: true });
    if (d.viewers != null) e.addFields({ name: 'Espectadores', value: String(d.viewers), inline: true });
    if (d.image) e.setImage(d.image);
    if (d.avatar) e.setThumbnail(d.avatar);

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setLabel('Assistir agora').setStyle(ButtonStyle.Link).setURL(d.url)
    );
    await channel.send({
        content: text,
        embeds: [e],
        components: [row],
        allowedMentions: d.roleId ? { roles: [d.roleId] } : { parse: [] }
    });
}

module.exports = { sendLiveAnnouncement };
