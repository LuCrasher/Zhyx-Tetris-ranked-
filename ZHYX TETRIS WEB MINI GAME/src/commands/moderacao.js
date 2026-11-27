'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const store = require('../store');
const config = require('../config');
const { embed, ephemeral } = require('../lib/util');
const { truncate, unixSeconds } = require('../lib/format');

async function modLog(guild, e) {
    const id = store.getGuild(guild.id).logChannelId;
    const channel = id ? guild.channels.cache.get(id) : null;
    if (channel && channel.isTextBased()) await channel.send({ embeds: [e] }).catch(() => {});
}

// Quem executa precisa ter cargo acima do alvo (ou ser o dono do servidor)
function canModerate(i, member) {
    if (!member) return true;
    if (i.guild.ownerId === i.user.id) return true;
    return i.member.roles.highest.position > member.roles.highest.position;
}

const reasonOption = (o) => o.setName('motivo').setDescription('Motivo (opcional)').setMaxLength(200);
const reasonOf = (i) => i.options.getString('motivo') ?? 'Sem motivo informado';

const ban = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bane um usuário do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('Quem banir').setRequired(true))
        .addStringOption(reasonOption),
    async execute(i) {
        const user = i.options.getUser('usuario');
        const member = i.options.getMember('usuario');
        if (user.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode banir a si mesmo.'));
        if (member && !member.bannable) return i.reply(ephemeral('❌ Não consigo banir essa pessoa (cargo acima do meu ou dono).'));
        if (!canModerate(i, member)) return i.reply(ephemeral('❌ O cargo dessa pessoa é igual ou maior que o seu.'));

        const reason = reasonOf(i);
        await i.guild.members.ban(user.id, { reason: `${i.user.username}: ${reason}` });
        await modLog(i.guild, embed('🔨 Banimento', `**Usuário:** ${user} (${user.id})\n**Por:** ${i.user}\n**Motivo:** ${reason}`, config.colors.error));
        return i.reply({ embeds: [embed('🔨 Banido', `${user} foi banido.\n**Motivo:** ${reason}`, config.colors.error)] });
    }
};

const kick = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Expulsa um usuário do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('Quem expulsar').setRequired(true))
        .addStringOption(reasonOption),
    async execute(i) {
        const member = i.options.getMember('usuario');
        if (!member) return i.reply(ephemeral('❌ Essa pessoa não está no servidor.'));
        if (member.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode expulsar a si mesmo.'));
        if (!member.kickable) return i.reply(ephemeral('❌ Não consigo expulsar essa pessoa (cargo acima do meu ou dono).'));
        if (!canModerate(i, member)) return i.reply(ephemeral('❌ O cargo dessa pessoa é igual ou maior que o seu.'));

        const reason = reasonOf(i);
        await member.kick(`${i.user.username}: ${reason}`);
        await modLog(i.guild, embed('👢 Expulsão', `**Usuário:** ${member} (${member.id})\n**Por:** ${i.user}\n**Motivo:** ${reason}`, config.colors.warn));
        return i.reply({ embeds: [embed('👢 Expulso', `${member} foi expulso.\n**Motivo:** ${reason}`, config.colors.warn)] });
    }
};

const timeout = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Silencia um usuário por um tempo (0 remove o silêncio)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('Quem silenciar').setRequired(true))
        .addIntegerOption((o) => o.setName('minutos').setDescription('Duração em minutos (máx. 40320 = 28 dias)').setMinValue(0).setMaxValue(40320).setRequired(true))
        .addStringOption(reasonOption),
    async execute(i) {
        const member = i.options.getMember('usuario');
        const minutes = i.options.getInteger('minutos');
        if (!member) return i.reply(ephemeral('❌ Essa pessoa não está no servidor.'));
        if (member.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode silenciar a si mesmo.'));
        if (!member.moderatable) return i.reply(ephemeral('❌ Não consigo silenciar essa pessoa (cargo acima do meu ou dono).'));
        if (!canModerate(i, member)) return i.reply(ephemeral('❌ O cargo dessa pessoa é igual ou maior que o seu.'));

        const reason = reasonOf(i);
        if (minutes === 0) {
            await member.timeout(null, `${i.user.username}: ${reason}`);
            return i.reply({ embeds: [embed('🔊 Silêncio removido', `${member} pode falar novamente.`, config.colors.ok)] });
        }
        await member.timeout(minutes * 60_000, `${i.user.username}: ${reason}`);
        await modLog(i.guild, embed('🔇 Timeout', `**Usuário:** ${member} (${member.id})\n**Duração:** ${minutes} min\n**Por:** ${i.user}\n**Motivo:** ${reason}`, config.colors.warn));
        return i.reply({ embeds: [embed('🔇 Silenciado', `${member} ficou em silêncio por **${minutes} min**.\n**Motivo:** ${reason}`, config.colors.warn)] });
    }
};

const limpar = {
    data: new SlashCommandBuilder()
        .setName('limpar')
        .setDescription('Apaga mensagens recentes do canal (até 100, com menos de 14 dias)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false)
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Quantas mensagens apagar (1 a 100)').setMinValue(1).setMaxValue(100).setRequired(true)),
    async execute(i) {
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const deleted = await i.channel.bulkDelete(i.options.getInteger('quantidade'), true);
        return i.editReply(`🧹 **${deleted.size}** mensagem(ns) apagada(s).`);
    }
};

const nuke = {
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('Apaga todas as mensagens recriando o canal do zero')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setDMPermission(false)
        .addStringOption(reasonOption),
    async execute(i) {
        if (!i.channel.isTextBased() || i.channel.isThread()) return i.reply(ephemeral('❌ Só é possível nukar um canal de texto (não threads).'));

        const reason = reasonOf(i);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const position = i.channel.position;
        const newChannel = await i.channel.clone({ reason: `${i.user.username}: ${reason}` });
        await newChannel.setPosition(position);
        await i.channel.delete(`${i.user.username}: ${reason}`);
        await newChannel.send({ embeds: [embed('💣 Canal nukado', `Este canal foi recriado por **${i.user}**.\n**Motivo:** ${reason}`, config.colors.error)] });
        await modLog(i.guild, embed('💣 Nuke', `**Canal:** ${newChannel} (${newChannel.id})\n**Por:** ${i.user}\n**Motivo:** ${reason}`, config.colors.error));
        return i.editReply(`💣 Canal recriado: **${newChannel}**`);
    }
};

const avisar = {
    data: new SlashCommandBuilder()
        .setName('avisar')
        .setDescription('Dá um aviso (warn) a um usuário')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('Quem avisar').setRequired(true))
        .addStringOption((o) => o.setName('motivo').setDescription('Motivo do aviso').setMaxLength(200).setRequired(true)),
    async execute(i) {
        const user = i.options.getUser('usuario');
        if (user.bot) return i.reply(ephemeral('🤖 Não dá para avisar bots.'));
        if (user.id === i.user.id) return i.reply(ephemeral('🙃 Você não pode avisar a si mesmo.'));

        const reason = i.options.getString('motivo');
        const m = store.getMember(i.guild.id, user.id);
        m.warns.push({ by: i.user.id, reason, at: Date.now() });
        store.save();

        await user.send(`⚠️ Você recebeu um aviso em **${i.guild.name}**.\n**Motivo:** ${reason}`).catch(() => {});
        await modLog(i.guild, embed('⚠️ Aviso', `**Usuário:** ${user} (${user.id})\n**Por:** ${i.user}\n**Motivo:** ${reason}\n**Total de avisos:** ${m.warns.length}`, config.colors.warn));
        return i.reply({ embeds: [embed('⚠️ Aviso registrado', `${user} agora tem **${m.warns.length}** aviso(s).\n**Motivo:** ${reason}`, config.colors.warn)] });
    }
};

const avisos = {
    data: new SlashCommandBuilder()
        .setName('avisos')
        .setDescription('Lista os avisos de um usuário')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver os avisos').setRequired(true)),
    async execute(i) {
        const user = i.options.getUser('usuario');
        const warns = store.getMember(i.guild.id, user.id).warns;
        if (!warns.length) return i.reply(ephemeral(`✅ ${user.username} não tem avisos.`));
        const lines = warns.slice(-10).map((w, idx) => `**${idx + 1}.** ${truncate(w.reason, 120)} — <@${w.by}> • <t:${unixSeconds(w.at)}:R>`);
        return i.reply({ embeds: [embed(`⚠️ Avisos de ${user.username} (${warns.length})`, lines.join('\n'), config.colors.warn)], flags: MessageFlags.Ephemeral });
    }
};

module.exports = [ban, kick, timeout, limpar, nuke, avisar, avisos];
