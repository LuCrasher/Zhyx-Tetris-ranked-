'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const crypto = require('node:crypto');
const store = require('../store');
const { embed, ephemeral } = require('../lib/util');
const { normalizeEmoji } = require('../lib/emoji');

// Cria uma enquete de cadastro genérica: cada reação dá um cargo ao membro.
const cadastro = {
    data: new SlashCommandBuilder()
        .setName('cadastro')
        .setDescription('Cria uma enquete de cadastro por reações (reagir dá o cargo)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addStringOption((o) => o.setName('titulo').setDescription('Título da enquete').setMaxLength(80).setRequired(true))
        .addStringOption((o) => o.setName('o1_nome').setDescription('Opção 1: nome').setMaxLength(40).setRequired(true))
        .addStringOption((o) => o.setName('o1_emoji').setDescription('Opção 1: emoji da reação').setMaxLength(40).setRequired(true))
        .addRoleOption((o) => o.setName('o1_cargo').setDescription('Opção 1: cargo').setRequired(true))
        .addStringOption((o) => o.setName('descricao').setDescription('Texto de apoio (opcional)').setMaxLength(500))
        .addChannelOption((o) => o.setName('canal').setDescription('Canal da enquete (padrão: este canal)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
        .addStringOption((o) => o.setName('o2_nome').setDescription('Opção 2: nome').setMaxLength(40))
        .addStringOption((o) => o.setName('o2_emoji').setDescription('Opção 2: emoji da reação').setMaxLength(40))
        .addRoleOption((o) => o.setName('o2_cargo').setDescription('Opção 2: cargo'))
        .addStringOption((o) => o.setName('o3_nome').setDescription('Opção 3: nome').setMaxLength(40))
        .addStringOption((o) => o.setName('o3_emoji').setDescription('Opção 3: emoji da reação').setMaxLength(40))
        .addRoleOption((o) => o.setName('o3_cargo').setDescription('Opção 3: cargo'))
        .addStringOption((o) => o.setName('o4_nome').setDescription('Opção 4: nome').setMaxLength(40))
        .addStringOption((o) => o.setName('o4_emoji').setDescription('Opção 4: emoji da reação').setMaxLength(40))
        .addRoleOption((o) => o.setName('o4_cargo').setDescription('Opção 4: cargo')),
    async execute(i) {
        const titulo = i.options.getString('titulo');
        const descricao = i.options.getString('descricao') || '';
        const channel = i.options.getChannel('canal') || i.channel;

        const options = [];
        for (let n = 1; n <= 4; n++) {
            const nome = i.options.getString(`o${n}_nome`);
            const emojiRaw = i.options.getString(`o${n}_emoji`);
            const cargo = i.options.getRole(`o${n}_cargo`);
            if (!nome && !emojiRaw && !cargo) continue;
            if (!nome || !emojiRaw || !cargo) {
                return i.reply(ephemeral(`❌ Opção ${n} incompleta: preencha nome, emoji e cargo juntos.`));
            }
            options.push({ key: `o${n}`, label: nome, emoji: normalizeEmoji(emojiRaw), roleId: cargo.id, category: null });
        }
        if (!options.length) {
            return i.reply(ephemeral('❌ Informe pelo menos a opção 1 (nome, emoji e cargo).'));
        }

        const lines = options.map((o) => `${o.emoji} **${o.label}** → <@&${o.roleId}>`).join('\n');
        const e = embed(titulo, `Reaja com o emoji para receber o cargo correspondente.\nRemova a reação para remover o cargo.\n\n${descricao ? `${descricao}\n\n` : ''}${lines}`);
        const msg = await channel.send({ embeds: [e] });

        const added = [];
        const failed = [];
        for (const o of options) {
            try {
                await msg.react(o.emoji);
                added.push(o);
            } catch (_) {
                failed.push(o.label);
            }
        }
        if (!added.length) {
            await msg.delete().catch(() => {});
            return i.reply(ephemeral('❌ Não consegui adicionar nenhuma reação (emojis inválidos?). Tente de novo com emojis válidos.'));
        }
        store.addPoll({
            id: crypto.randomUUID(),
            guildId: i.guild.id,
            channelId: channel.id,
            messageId: msg.id,
            type: 'cadastro',
            title: titulo,
            options: added,
            createdAt: Date.now()
        });
        const warn = failed.length ? `\n⚠️ Emojis inválidos, ficaram fora: **${failed.join(', ')}**.` : '';
        return i.reply(ephemeral(`✅ Enquete criada em ${channel} com **${added.length}** opção(ões).${warn}`));
    }
};

module.exports = [cadastro];