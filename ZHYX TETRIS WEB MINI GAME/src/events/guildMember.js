'use strict';
const { Events } = require('discord.js');
const store = require('../store');
const { fillTemplate } = require('../lib/template');

const vars = (member) => ({
    userId: member.id,
    username: member.user?.username ?? 'alguém',
    server: member.guild.name,
    count: member.guild.memberCount
});

async function sendTo(guild, channelId, text) {
    const channel = channelId ? guild.channels.cache.get(channelId) : null;
    if (channel && channel.isTextBased()) await channel.send({ content: text, allowedMentions: { parse: ['users'] } }).catch(() => {});
}

const add = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        const g = store.getGuild(member.guild.id);
        if (g.autoroleId) await member.roles.add(g.autoroleId).catch((err) => console.warn(`[autorole] ${member.guild.name}: ${err.message}`));
        await sendTo(member.guild, g.welcome.channelId, fillTemplate(g.welcome.message, vars(member)));
    }
};

const remove = {
    name: Events.GuildMemberRemove,
    async execute(member) {
        const g = store.getGuild(member.guild.id);
        await sendTo(member.guild, g.goodbye.channelId, fillTemplate(g.goodbye.message, vars(member)));
    }
};

module.exports = [add, remove];
