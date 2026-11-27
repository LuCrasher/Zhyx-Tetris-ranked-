'use strict';
// /habbo — consulta a API pública oficial do Habbo (mesma base usada pelo Habbid)
// e mostra se o usuário está online, último login, motto e avatar.
const { SlashCommandBuilder } = require('discord.js');
const config = require('../config');
const { embed } = require('../lib/util');

const HOTELS = {
    'com.br': { base: 'https://www.habbo.com.br', label: 'Habbo.com.br 🇧🇷' },
    com: { base: 'https://www.habbo.com', label: 'Habbo.com 🌎' }
};

const habbo = {
    data: new SlashCommandBuilder()
        .setName('habbo')
        .setDescription('Veja se um usuário do Habbo está online (API oficial)')
        .addStringOption((o) =>
            o.setName('usuario').setDescription('Nome do usuário no Habbo').setRequired(true))
        .addStringOption((o) =>
            o.setName('hotel')
                .setDescription('Hotel do Habbo (padrão: com.br)')
                .addChoices(
                    { name: 'Habbo.com.br', value: 'com.br' },
                    { name: 'Habbo.com', value: 'com' }
                )),
    async execute(i) {
        const name = i.options.getString('usuario').trim();
        if (!name) return i.reply({ embeds: [embed('Habbo', 'Digite um nome de usuário.', config.colors.warn)] });

        const hotelKey = i.options.getString('hotel') || config.habbo.hotel;
        const hotel = HOTELS[hotelKey] || HOTELS['com.br'];
        const url = `${hotel.base}/api/public/users?name=${encodeURIComponent(name)}`;

        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
            if (res.status === 404) {
                return i.reply({ embeds: [embed(`👤 ${name}`, 'Usuário não encontrado no Habbo. Verifique o nome.', config.colors.warn)] });
            }
            if (!res.ok) {
                return i.reply({ embeds: [embed('Habbo', `A API do Habbo falhou (status ${res.status}). Tente de novo em instantes.`, config.colors.error)] });
            }
            const u = await res.json();
            const online = u.online === true;
            const loginTs = u.lastLoginTime ? Math.floor(new Date(u.lastLoginTime).getTime() / 1000) : null;

            const e = embed(
                `${online ? '🟢' : '🔴'} ${u.name} ${online ? 'está online' : 'está offline'}`,
                u.motto ? `*"${u.motto}"*` : undefined,
                online ? config.colors.ok : config.colors.warn
            )
                .setThumbnail(`https://www.habbo.com/habbo-imaging/avatarimage?figure=${u.figure || ''}&size=m`)
                .addFields(
                    { name: 'Status', value: online ? '🟢 Online agora' : '🔴 Offline', inline: true },
                    { name: 'Último login', value: loginTs ? `<t:${loginTs}:R>` : '—', inline: true },
                    { name: 'Hotel', value: hotel.label, inline: true }
                );
            return i.reply({ embeds: [e] });
        } catch (err) {
            return i.reply({ embeds: [embed('Habbo', `Não consegui falar com a API do Habbo: ${err.message}`, config.colors.error)] });
        }
    }
};

module.exports = [habbo];