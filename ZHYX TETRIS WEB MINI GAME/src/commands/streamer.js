'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const store = require('../store');
const config = require('../config');
const { embed, ephemeral, isGuildFeatureOn } = require('../lib/util');
const { normalizeLink, DEFAULT_LIVE_TEMPLATE } = require('../lib/template');

const MAX_STREAMERS = 10;
const PLATFORMS = [
    ['twitch', '🟣 Twitch'], ['youtube', '🔴 YouTube'], ['instagram', '📸 Instagram'], ['tiktok', '🎵 TikTok'], ['kick', '🟢 Kick']
];
const channelOption = (o) => o.setName('canal').setDescription('Canal de texto para os avisos').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true);

const streamer = {
    data: new SlashCommandBuilder()
        .setName('streamer')
        .setDescription('Divulgação de streamers e avisos de live')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('adicionar').setDescription('Avisa no canal quando esse canal da Twitch entrar ao vivo')
            .addStringOption((o) => o.setName('twitch').setDescription('Nome do canal na Twitch (ex.: 4sh)').setRequired(true))
            .addChannelOption(channelOption)
            .addStringOption((o) => o.setName('mensagem').setDescription('Texto com {streamer} {game} {title} {url} {role}').setMaxLength(400))
            .addRoleOption((o) => o.setName('cargo').setDescription('Cargo que será mencionado (opcional)')))
        .addSubcommand((s) => s.setName('remover').setDescription('Para de avisar sobre um canal da Twitch')
            .addStringOption((o) => o.setName('twitch').setDescription('Nome do canal na Twitch').setRequired(true)))
        .addSubcommand((s) => s.setName('lista').setDescription('Lista os streamers acompanhados'))
        .addSubcommand((s) => s.setName('canal-live').setDescription('Canal onde avisar quando um membro iniciar uma live (detectado pelo status do Discord)')
            .addChannelOption(channelOption))
        .addSubcommand((s) => s.setName('redes').setDescription('Define as redes sociais usadas no /divulgar')
            .addStringOption((o) => o.setName('nome').setDescription('Nome do streamer').setMaxLength(40))
            .addStringOption((o) => o.setName('twitch').setDescription('Usuário ou link'))
            .addStringOption((o) => o.setName('youtube').setDescription('Usuário ou link'))
            .addStringOption((o) => o.setName('instagram').setDescription('Usuário ou link'))
            .addStringOption((o) => o.setName('tiktok').setDescription('Usuário ou link'))
            .addStringOption((o) => o.setName('kick').setDescription('Usuário ou link'))),
    async execute(i) {
        const g = store.getGuild(i.guild.id);
        const sub = i.options.getSubcommand();

        if (sub === 'adicionar') {
            const login = i.options.getString('twitch').trim().replace(/^@/, '').toLowerCase();
            if (!/^[a-z0-9_]{3,25}$/.test(login)) return i.reply(ephemeral('❌ Nome da Twitch inválido (use de 3 a 25 letras, números ou _).'));
            if (g.streamers.some((s) => s.login === login)) return i.reply(ephemeral('Esse canal já está na lista. Use **/streamer remover** para trocar.'));
            if (g.streamers.length >= MAX_STREAMERS) return i.reply(ephemeral(`Limite de ${MAX_STREAMERS} streamers por servidor.`));

            const channel = i.options.getChannel('canal');
            const role = i.options.getRole('cargo');
            g.streamers.push({ login, channelId: channel.id, message: i.options.getString('mensagem') || null, roleId: role ? role.id : null, lastStreamId: null });
            store.save();
            const warn = config.twitch.clientId ? '' : '\n⚠️ O bot ainda não tem as chaves da Twitch (`TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` no `.env`), então este aviso só funcionará depois de configurá-las.';
            return i.reply(ephemeral(`✅ Vou avisar em ${channel} quando **${login}** entrar ao vivo na Twitch.${warn}`));
        }

        if (sub === 'remover') {
            const login = i.options.getString('twitch').trim().replace(/^@/, '').toLowerCase();
            const before = g.streamers.length;
            g.streamers = g.streamers.filter((s) => s.login !== login);
            store.save();
            return i.reply(ephemeral(g.streamers.length < before ? `🗑️ **${login}** removido.` : 'Esse canal não estava na lista.'));
        }

        if (sub === 'lista') {
            if (!g.streamers.length) return i.reply(ephemeral('Nenhum streamer cadastrado. Use **/streamer adicionar**.'));
            const lines = g.streamers.map((s) => `🟣 **${s.login}** → <#${s.channelId}>${s.roleId ? ` (menciona <@&${s.roleId}>)` : ''}`);
            return i.reply({ embeds: [embed('🔴 Streamers acompanhados', lines.join('\n'))], flags: 64 });
        }

        if (sub === 'canal-live') {
            const channel = i.options.getChannel('canal');
            g.liveChannelId = channel.id;
            store.save();
            return i.reply(ephemeral(`✅ Quando um membro iniciar uma live (status "Transmitindo" no Discord), aviso em ${channel}.\nCada pessoa pode desativar com **/privacidade definir streamer desativar**.`));
        }

        // redes
        const name = i.options.getString('nome');
        if (name) g.streamerName = name.trim();
        let changed = 0;
        for (const [key] of PLATFORMS) {
            const raw = i.options.getString(key);
            if (raw === null) continue;
            const link = normalizeLink(key, raw);
            if (link) { g.links[key] = link; changed++; } else { delete g.links[key]; }
        }
        store.save();
        const lines = PLATFORMS.filter(([k]) => g.links[k]).map(([k, label]) => `${label}: ${g.links[k]}`);
        return i.reply(ephemeral(`✅ Redes salvas (${changed} atualizada(s)).\n${lines.join('\n') || '*nenhuma rede cadastrada*'}\n\nUse **/divulgar** para postar o convite.`));
    }
};

const divulgar = {
    data: new SlashCommandBuilder()
        .setName('divulgar')
        .setDescription('Divulga o streamer do servidor com botões para as redes 📣')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addStringOption((o) => o.setName('mensagem').setDescription('Mensagem de chamada (opcional)').setMaxLength(300)),
    async execute(i) {
        if (!isGuildFeatureOn(i.guild.id, 'streamer')) return i.reply(ephemeral('⛔ O recurso streamer está desativado neste servidor.'));
        const g = store.getGuild(i.guild.id);
        const buttons = PLATFORMS.filter(([k]) => g.links[k]).map(([k, label]) => {
            const [emoji, ...rest] = label.split(' ');
            return new ButtonBuilder().setLabel(rest.join(' ')).setEmoji(emoji).setStyle(ButtonStyle.Link).setURL(g.links[k]);
        });
        if (!buttons.length) return i.reply(ephemeral('Cadastre as redes primeiro com **/streamer redes**.'));

        const name = g.streamerName || i.guild.name;
        const e = embed(`📣 Siga ${name}!`, i.options.getString('mensagem') || `Acompanhe **${name}** nas redes e não perca nenhuma live!`, config.colors.twitch);
        return i.reply({ embeds: [e], components: [new ActionRowBuilder().addComponents(buttons.slice(0, 5))] });
    }
};

module.exports = [streamer, divulgar];
