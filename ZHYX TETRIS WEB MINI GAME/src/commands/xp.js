'use strict';
const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');
const { embed, ephemeral } = require('../lib/util');
const { levelProgress } = require('../lib/rules');
const { formatNumber, progressBar } = require('../lib/format');

const rank = {
    data: new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Veja seu nível e XP neste servidor')
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver o nível')),
    async execute(i) {
        if (!i.guild) return i.reply(ephemeral('Esse comando só funciona dentro de servidores.'));
        const target = i.options.getUser('usuario') ?? i.user;
        const m = store.getMember(i.guild.id, target.id);
        const p = levelProgress(m.xp);
        const pos = store.positionInGuildXp(i.guild.id, target.id);

        const e = embed(`⭐ Nível de ${target.globalName || target.username}`)
            .setThumbnail(target.displayAvatarURL({ size: 256 }))
            .addFields(
                { name: 'Nível', value: String(p.level), inline: true },
                { name: 'XP total', value: formatNumber(m.xp), inline: true },
                { name: 'Posição', value: pos ? `#${pos}` : '—', inline: true },
                { name: 'Próximo nível', value: `${progressBar(p.fraction, 14)}\n${formatNumber(p.current)} / ${formatNumber(p.needed)} XP` }
            );
        return i.reply({ embeds: [e] });
    }
};

module.exports = [rank];
