'use strict';
const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');
const config = require('../config');
const { embed, ephemeral, touch, cooldown } = require('../lib/util');
const { dailyReward, levelFromXp } = require('../lib/rules');
const { formatNumber, formatDuration } = require('../lib/format');

const money = (n) => `${config.currency.emoji} **${formatNumber(n)}** ${config.currency.name}`;
const MEDALS = ['🥇', '🥈', '🥉'];

const daily = {
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('Pegue sua recompensa diária de PTS (dias seguidos dão bônus!)'),
    async execute(i) {
        const user = touch(i.user);
        const now = Date.now();
        const r = dailyReward(user, now);
        if (!r.ok) {
            return i.reply(ephemeral(`⏳ Você já pegou o daily de hoje! Volte em **${formatDuration(r.remainingMs)}**.`));
        }
        user.balance += r.reward;
        user.lastDaily = now;
        user.streak = r.streak;
        store.save();
        return i.reply({
            embeds: [embed('🎁 Daily coletado!', `Você ganhou ${money(r.reward)}!\n🔥 Sequência: **${r.streak}** dia(s)\n💰 Saldo: ${money(user.balance)}`, config.colors.ok)]
        });
    }
};

const saldo = {
    data: new SlashCommandBuilder()
        .setName('saldo')
        .setDescription('Veja quantos PTS você (ou outra pessoa) tem')
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver o saldo')),
    async execute(i) {
        const target = i.options.getUser('usuario') ?? i.user;
        const u = store.getUser(target.id);
        return i.reply({ embeds: [embed(`💰 Saldo de ${target.globalName || target.username}`, money(u.balance))] });
    }
};

const pagar = {
    data: new SlashCommandBuilder()
        .setName('pagar')
        .setDescription('Envie PTS para outra pessoa')
        .addUserOption((o) => o.setName('usuario').setDescription('Quem vai receber').setRequired(true))
        .addIntegerOption((o) => o.setName('quantia').setDescription('Quantos PTS enviar').setMinValue(1).setRequired(true)),
    async execute(i) {
        const target = i.options.getUser('usuario');
        const amount = i.options.getInteger('quantia');
        if (target.bot) return i.reply(ephemeral('🤖 Bots não precisam de PTS.'));
        if (target.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode enviar PTS para si mesmo.'));

        const from = touch(i.user);
        if (from.balance < amount) return i.reply(ephemeral(`💸 Saldo insuficiente! Você tem ${money(from.balance)}.`));

        const to = touch(target);
        from.balance -= amount;
        to.balance += amount;
        store.save();
        return i.reply({ embeds: [embed('💸 Pagamento enviado', `${i.user} enviou ${money(amount)} para ${target}.`, config.colors.ok)] });
    }
};

const apostar = {
    data: new SlashCommandBuilder()
        .setName('apostar')
        .setDescription('Cara ou coroa valendo PTS: 50% de chance de dobrar!')
        .addIntegerOption((o) => o.setName('quantia').setDescription('Quanto apostar (máx. 50.000)').setMinValue(1).setMaxValue(50000).setRequired(true)),
    async execute(i) {
        const wait = cooldown(`apostar:${i.user.id}`, 5000);
        if (wait) return i.reply(ephemeral(`⏳ Calma! Aguarde ${formatDuration(wait)} para apostar de novo.`));

        const amount = i.options.getInteger('quantia');
        const user = touch(i.user);
        if (user.balance < amount) return i.reply(ephemeral(`💸 Saldo insuficiente! Você tem ${money(user.balance)}.`));

        const won = Math.random() < 0.5;
        user.balance += won ? amount : -amount;
        store.save();
        return i.reply({
            embeds: [embed(
                won ? '🪙 Deu CARA… você GANHOU!' : '🪙 Deu COROA… você perdeu.',
                `${won ? '🎉 +' : '💔 -'}${money(amount)}\n💰 Saldo: ${money(user.balance)}`,
                won ? config.colors.ok : config.colors.error
            )]
        });
    }
};

const ranking = {
    data: new SlashCommandBuilder()
        .setName('ranking')
        .setDescription('Veja o top 10 de PTS ou de XP do servidor')
        .addStringOption((o) => o.setName('tipo').setDescription('O que ranquear')
            .addChoices({ name: 'PTS (riqueza)', value: 'pts' }, { name: 'XP (nível)', value: 'xp' })),
    async execute(i) {
        const tipo = i.options.getString('tipo') ?? 'pts';
        if (tipo === 'xp') {
            if (!i.guild) return i.reply(ephemeral('Esse ranking só existe dentro de servidores.'));
            const top = store.rankMembersByXp(i.guild.id, 10);
            if (!top.length) return i.reply(ephemeral('Ninguém ganhou XP ainda. Bora conversar! 💬'));
            const lines = top.map((m, idx) => {
                const name = store.getUser(m.id).name || `<@${m.id}>`;
                return `${MEDALS[idx] ?? `**${idx + 1}.**`} ${name} — nível **${levelFromXp(m.xp)}** (${formatNumber(m.xp)} XP)`;
            });
            return i.reply({ embeds: [embed(`🏆 Top XP — ${i.guild.name}`, lines.join('\n'))] });
        }

        const top = store.rankUsersByBalance(10);
        if (!top.length) return i.reply(ephemeral('Ninguém tem PTS ainda. Use **/daily**! 🎁'));
        const lines = top.map((u, idx) => `${MEDALS[idx] ?? `**${idx + 1}.**`} ${u.name || `<@${u.id}>`} — ${money(u.balance)}`);
        return i.reply({ embeds: [embed('🏆 Top PTS', lines.join('\n'))] });
    }
};

module.exports = [daily, saldo, pagar, apostar, ranking];
