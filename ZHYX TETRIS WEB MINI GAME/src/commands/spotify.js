'use strict';
const { SlashCommandBuilder, ActivityType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const { embed, ephemeral, isPrivacyAllowed, isGuildFeatureOn } = require('../lib/util');
const { formatClock, trackBar, truncate } = require('../lib/format');

const getSpotify = (presence) =>
    (presence?.activities || []).find((a) => a.type === ActivityType.Listening && a.name === 'Spotify') || null;

function blocked(i) {
    if (!isGuildFeatureOn(i.guild.id, 'spotify')) {
        i.reply(ephemeral('⛔ O recurso Spotify está desativado neste servidor. Um admin pode ligar com `/config recurso`.'));
        return true;
    }
    return false;
}

const spotify = {
    data: new SlashCommandBuilder()
        .setName('spotify')
        .setDescription('Veja o que alguém está ouvindo no Spotify agora 🎧')
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver (padrão: você)')),
    async execute(i) {
        if (blocked(i)) return;
        const member = i.options.getMember('usuario') ?? i.member;
        const isSelf = member.id === i.user.id;
        if (!isSelf && !isPrivacyAllowed(member.id, 'spotify')) {
            return i.reply(ephemeral(`🔒 **${member.displayName}** escolheu não mostrar o que está ouvindo.`));
        }

        const a = getSpotify(member.presence);
        if (!a) {
            return i.reply(ephemeral(`🎧 **${member.displayName}** não está ouvindo Spotify agora.\n*Dica: no Discord, ligue Configurações > Conexões > Spotify > "Exibir Spotify como seu status".*`));
        }

        const artists = String(a.state || '').split(';').map((s) => s.trim()).filter(Boolean).join(', ') || 'Artista desconhecido';
        const e = embed(`🎧 ${truncate(a.details || 'Música desconhecida', 200)}`, `por **${truncate(artists, 200)}**${a.assets?.largeText ? `\nno álbum **${truncate(a.assets.largeText, 150)}**` : ''}`, config.colors.spotify)
            .setAuthor({ name: `${member.displayName} está ouvindo`, iconURL: member.displayAvatarURL({ size: 64 }) });

        const cover = a.assets?.largeImageURL?.({ size: 256 });
        if (cover) e.setThumbnail(cover);

        const start = a.timestamps?.start?.getTime();
        const end = a.timestamps?.end?.getTime();
        if (start && end && end > start) {
            const total = end - start;
            const pos = Math.min(total, Math.max(0, Date.now() - start));
            e.addFields({ name: 'Progresso', value: `${trackBar(pos, total)}\n${formatClock(pos)} / ${formatClock(total)}` });
        }
        e.setFooter({ text: 'O Discord compartilha isso no perfil. Para ocultar, use /privacidade.' });

        const payload = { embeds: [e] };
        if (a.syncId) {
            payload.components = [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setLabel('Abrir no Spotify').setStyle(ButtonStyle.Link).setURL(`https://open.spotify.com/track/${a.syncId}`)
            )];
        }
        return i.reply(payload);
    }
};

const spotifyServidor = {
    data: new SlashCommandBuilder()
        .setName('spotify-servidor')
        .setDescription('Veja quem está ouvindo Spotify neste servidor agora')
        .setDMPermission(false),
    async execute(i) {
        if (blocked(i)) return;
        const lines = [];
        for (const member of i.guild.members.cache.values()) {
            if (member.user.bot || !isPrivacyAllowed(member.id, 'spotify')) continue;
            const a = getSpotify(member.presence);
            if (!a) continue;
            const artist = String(a.state || '').split(';')[0].trim();
            lines.push(`🎧 **${truncate(member.displayName, 30)}** — ${truncate(a.details || '?', 50)}${artist ? ` · ${truncate(artist, 30)}` : ''}`);
        }
        if (!lines.length) return i.reply(ephemeral('🔇 Ninguém está ouvindo Spotify agora (ou todos preferiram ocultar).'));
        return i.reply({
            embeds: [embed(`🎧 Ouvindo agora (${lines.length})`, lines.slice(0, 20).join('\n'), config.colors.spotify)
                .setFooter({ text: 'Quer ficar de fora? Use /privacidade' })]
        });
    }
};

module.exports = [spotify, spotifyServidor];
module.exports.getSpotify = getSpotify;
