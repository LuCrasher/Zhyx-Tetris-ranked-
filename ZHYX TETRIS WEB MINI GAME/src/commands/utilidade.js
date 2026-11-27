'use strict';
const { SlashCommandBuilder } = require('discord.js');
const config = require('../config');
const { embed, ephemeral } = require('../lib/util');
const { unixSeconds } = require('../lib/format');

const ping = {
    data: new SlashCommandBuilder().setName('ping').setDescription('Veja a latência do bot'),
    async execute(i) {
        return i.reply(`🏓 Pong! **${Math.round(i.client.ws.ping)}ms**`);
    }
};

const avatar = {
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('Veja o avatar de alguém em tamanho grande')
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver o avatar')),
    async execute(i) {
        const user = i.options.getUser('usuario') ?? i.user;
        const url = user.displayAvatarURL({ size: 1024 });
        return i.reply({ embeds: [embed(`🖼️ Avatar de ${user.globalName || user.username}`).setImage(url).setURL(url)] });
    }
};

const userinfo = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Informações sobre um usuário')
        .addUserOption((o) => o.setName('usuario').setDescription('Sobre quem')),
    async execute(i) {
        const user = i.options.getUser('usuario') ?? i.user;
        const member = i.guild ? (i.options.getMember('usuario') ?? (user.id === i.user.id ? i.member : null)) : null;
        const e = embed(`ℹ️ ${user.globalName || user.username}`)
            .setThumbnail(user.displayAvatarURL({ size: 256 }))
            .addFields(
                { name: 'ID', value: user.id, inline: true },
                { name: 'Bot?', value: user.bot ? 'Sim' : 'Não', inline: true },
                { name: 'Conta criada', value: `<t:${unixSeconds(user.createdTimestamp)}:D>`, inline: true }
            );
        if (member && member.joinedTimestamp) {
            e.addFields(
                { name: 'Entrou no servidor', value: `<t:${unixSeconds(member.joinedTimestamp)}:D>`, inline: true },
                { name: 'Cargos', value: String(Math.max(0, member.roles.cache.size - 1)), inline: true }
            );
        }
        return i.reply({ embeds: [e] });
    }
};

const serverinfo = {
    data: new SlashCommandBuilder().setName('serverinfo').setDescription('Informações sobre este servidor').setDMPermission(false),
    async execute(i) {
        const g = i.guild;
        const e = embed(`🏰 ${g.name}`)
            .setThumbnail(g.iconURL({ size: 256 }))
            .addFields(
                { name: 'Dono', value: `<@${g.ownerId}>`, inline: true },
                { name: 'Membros', value: String(g.memberCount), inline: true },
                { name: 'Canais', value: String(g.channels.cache.size), inline: true },
                { name: 'Cargos', value: String(g.roles.cache.size), inline: true },
                { name: 'Boosts', value: String(g.premiumSubscriptionCount ?? 0), inline: true },
                { name: 'Criado em', value: `<t:${unixSeconds(g.createdTimestamp)}:D>`, inline: true }
            );
        return i.reply({ embeds: [e] });
    }
};

const zhyx = {
    data: new SlashCommandBuilder().setName('zhyx').setDescription('Jogue o Block Zhyx! 🎮'),
    async execute(i) {
        if (!config.gameUrl) return i.reply(ephemeral('O link do jogo ainda não foi configurado (GAME_URL no .env).'));
        return i.reply({ embeds: [embed('🎮 BLOCK ZHYX', `Tetris online com ranks, clãs e duelos!\n\n▶️ **Jogar agora:** ${config.gameUrl}`)] });
    }
};

const ajuda = {
    data: new SlashCommandBuilder().setName('ajuda').setDescription('Veja todos os comandos do bot'),
    async execute(i) {
        const e = embed('📖 Comandos do Zhyx Bot', 'Use `/` para ver as opções de cada comando.')
            .addFields(
                { name: '💰 Economia', value: '`/daily` `/saldo` `/pagar` `/apostar` `/ranking`' },
                { name: '👤 Perfil e social', value: '`/perfil` `/sobremim` `/rep` `/casar` `/divorciar` `/rank`' },
                { name: '🎉 Diversão', value: '`/ship` `/bola8` `/dado` `/moeda` `/abracar` `/beijar` `/tapa` `/cafune`' },
                { name: '🛡️ Moderação', value: '`/ban` `/kick` `/timeout` `/limpar` `/avisar` `/avisos`' },
                { name: '🔴 Streamer', value: '`/streamer` `/divulgar`' },
                { name: '🎮 Gamer', value: '`/jogando` `/quemjoga` `/atividade` `/online` `/avisar-online`' },
                { name: '🎧 Spotify', value: '`/spotify` `/spotify-servidor`' },
                { name: '🛒 Loja Zhyx', value: '`/zhyx-store` — serviços, combos e negociação' },
                { name: '🔒 Privacidade', value: '`/privacidade` — escolha o que o bot pode mostrar sobre você' },
                { name: '⚙️ Servidor e utilidades', value: '`/config` `/habbo` `/avatar` `/userinfo` `/serverinfo` `/ping` `/zhyx`' }
            );
        return i.reply({ embeds: [e] });
    }
};

module.exports = [ping, avatar, userinfo, serverinfo, zhyx, ajuda];
