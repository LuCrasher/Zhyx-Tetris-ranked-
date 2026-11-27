'use strict';
const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const store = require('../store');
const config = require('../config');
const { embed, ephemeral, touch, cooldown } = require('../lib/util');
const { levelProgress } = require('../lib/rules');
const { formatNumber, formatDuration, progressBar, truncate } = require('../lib/format');

const perfil = {
    data: new SlashCommandBuilder()
        .setName('perfil')
        .setDescription('Veja o seu perfil (ou de outra pessoa)')
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver o perfil')),
    async execute(i) {
        const target = i.options.getUser('usuario') ?? i.user;
        const u = touch(target);
        const m = i.guild ? store.getMember(i.guild.id, target.id) : { xp: 0 };
        const lvl = levelProgress(m.xp);

        const e = embed(`👤 Perfil de ${target.globalName || target.username}`, u.about || '*Nenhum "sobre mim" ainda. Use /sobremim.*')
            .setThumbnail(target.displayAvatarURL({ size: 256 }))
            .addFields(
                { name: `${config.currency.emoji} PTS`, value: formatNumber(u.balance), inline: true },
                { name: '⭐ Nível', value: `${lvl.level}\n${progressBar(lvl.fraction)} ${formatNumber(lvl.current)}/${formatNumber(lvl.needed)} XP`, inline: true },
                { name: '👍 Reputação', value: String(u.rep || 0), inline: true },
                { name: '🔥 Sequência diária', value: `${u.streak || 0} dia(s)`, inline: true },
                { name: '💍 Casamento', value: u.marriedTo ? `<@${u.marriedTo}>` : 'Solteiro(a)', inline: true }
            );
        return i.reply({ embeds: [e] });
    }
};

const sobremim = {
    data: new SlashCommandBuilder()
        .setName('sobremim')
        .setDescription('Defina o texto "sobre mim" do seu perfil')
        .addStringOption((o) => o.setName('texto').setDescription('Até 200 caracteres').setMaxLength(200).setRequired(true)),
    async execute(i) {
        const u = touch(i.user);
        u.about = truncate(i.options.getString('texto').trim(), 200);
        store.save();
        return i.reply(ephemeral('✅ Seu "sobre mim" foi atualizado! Veja em **/perfil**.'));
    }
};

const rep = {
    data: new SlashCommandBuilder()
        .setName('rep')
        .setDescription('Dê +1 de reputação para alguém (1 vez a cada 24h)')
        .addUserOption((o) => o.setName('usuario').setDescription('Quem merece a reputação').setRequired(true)),
    async execute(i) {
        const target = i.options.getUser('usuario');
        if (target.bot) return i.reply(ephemeral('🤖 Bots não coletam reputação.'));
        if (target.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode dar reputação para si mesmo.'));

        const giver = touch(i.user);
        const DAY = 24 * 60 * 60 * 1000;
        const left = (giver.lastRep || 0) + DAY - Date.now();
        if (left > 0) return i.reply(ephemeral(`⏳ Você já deu reputação hoje. Volte em **${formatDuration(left)}**.`));

        const receiver = touch(target);
        receiver.rep = (receiver.rep || 0) + 1;
        giver.lastRep = Date.now();
        store.save();
        return i.reply(`👍 ${i.user} deu **+1 de reputação** para ${target}! (total: **${receiver.rep}**)`);
    }
};

const casar = {
    data: new SlashCommandBuilder()
        .setName('casar')
        .setDescription('Peça alguém em casamento 💍')
        .addUserOption((o) => o.setName('usuario').setDescription('Com quem casar').setRequired(true)),
    async execute(i) {
        const target = i.options.getUser('usuario');
        if (target.bot) return i.reply(ephemeral('🤖 Bots não se casam (ainda).'));
        if (target.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode casar com você mesmo.'));

        const me = touch(i.user);
        const other = touch(target);
        if (me.marriedTo) return i.reply(ephemeral('💍 Você já é casado(a)! Use **/divorciar** primeiro.'));
        if (other.marriedTo) return i.reply(ephemeral('💔 Essa pessoa já é casada.'));

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('casar_sim').setLabel('Aceitar 💍').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('casar_nao').setLabel('Recusar').setStyle(ButtonStyle.Danger)
        );
        await i.reply({ content: `💍 ${target}, **${i.user.globalName || i.user.username}** pediu você em casamento! Você tem 60 segundos para responder.`, components: [row] });
        const msg = await i.fetchReply();

        let click;
        try {
            click = await msg.awaitMessageComponent({ filter: (b) => b.user.id === target.id, time: 60_000 });
        } catch (_) {
            return i.editReply({ content: '⌛ O pedido de casamento expirou sem resposta.', components: [] });
        }

        if (click.customId === 'casar_nao') {
            return click.update({ content: `💔 ${target} recusou o pedido de ${i.user}.`, components: [] });
        }
        // Reconfere (alguém pode ter casado enquanto esperava)
        if (me.marriedTo || other.marriedTo) {
            return click.update({ content: '💔 Alguém já se casou nesse meio tempo. Pedido cancelado.', components: [] });
        }
        me.marriedTo = target.id;
        other.marriedTo = i.user.id;
        store.save();
        return click.update({ content: `🎉💒 ${i.user} e ${target} agora estão **casados**! Felicidades ao casal!`, components: [] });
    }
};

const divorciar = {
    data: new SlashCommandBuilder().setName('divorciar').setDescription('Termine o seu casamento 💔'),
    async execute(i) {
        const me = touch(i.user);
        if (!me.marriedTo) return i.reply(ephemeral('Você não está casado(a).'));
        const exId = me.marriedTo;
        const ex = store.getUser(exId);
        if (ex.marriedTo === i.user.id) ex.marriedTo = null;
        me.marriedTo = null;
        store.save();
        return i.reply(`💔 ${i.user} e <@${exId}> se divorciaram.`);
    }
};

module.exports = [perfil, sobremim, rep, casar, divorciar];
