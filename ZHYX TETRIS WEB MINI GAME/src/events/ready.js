'use strict';
const { Events, ActivityType } = require('discord.js');
const { startTwitchPolling } = require('../services/twitch');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        console.log(`✅ Online como ${client.user.tag} em ${client.guilds.cache.size} servidor(es).`);
        client.user.setPresence({ activities: [{ name: '/ajuda • Block Zhyx', type: ActivityType.Playing }], status: 'online' });

        // Carrega os membros para os comandos de jogo/Spotify/online enxergarem todo mundo
        for (const guild of client.guilds.cache.values()) {
            if (guild.memberCount > 5000) continue;
            guild.members.fetch().catch((err) => console.warn(`[membros] ${guild.name}: ${err.message}`));
        }
        startTwitchPolling(client);
    }
};
