'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const crypto = require('node:crypto');
const store = require('../store');
const { embed, ephemeral } = require('../lib/util');
const { REGISTRO_EMOJIS } = require('../db');

const GENDER_LABELS = { masculino: 'Masculino', feminino: 'Feminino', outro: 'Outro' };
const AGE_LABELS = { '13-17': '13–17 anos', '18-24': '18–24 anos', '25-34': '25–34 anos', '35+': '35 anos ou mais' };
const CATEGORIES = [
    { key: 'genero', label: 'Gênero', labels: GENDER_LABELS },
    { key: 'idade', label: 'Idade', labels: AGE_LABELS }
];

function roleName(guild, roleId) {
    const role = guild.roles.cache.get(roleId);
    return role ? role.name : null;
}

const registro = {
    data: new SlashCommandBuilder()
        .setName('registro')
        .setDescription('Abre a enquete de registro por reações (gênero e idade)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('abrir').setDescription('Abre a enquete de registro no canal atual'))
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra os cargos configurados')),
    async execute(i) {
        const g = store.getGuild(i.guild.id);
        const sub = i.options.getSubcommand() || 'abrir';

        if (sub === 'ver') {
            const e = embed('📝 Registro — cargos configurados', 'Configure com **/config registro** e abra a enquete com **/registro abrir**.');
            for (const cat of CATEGORIES) {
                const map = g.registro[cat.key] || {};
                const lines = Object.entries(map)
                    .filter(([, c]) => c && c.roleId)
                    .map(([k, c]) => `**${cat.labels[k] || k}:** ${c.emoji || REGISTRO_EMOJIS[cat.key][k] || '✅'} <@&${c.roleId}>`)
                    .join('\n') || '*nenhum cargo configurado*';
                e.addFields({ name: cat.label, value: lines });
            }
            return i.reply({ embeds: [e], flags: MessageFlags.Ephemeral });
        }

        // abrir: monta as opções com as categorias (gênero e idade) configuradas
        const options = [];
        for (const cat of CATEGORIES) {
            for (const [key, conf] of Object.entries(g.registro[cat.key] || {})) {
                if (!conf || !conf.roleId || !roleName(i.guild, conf.roleId)) continue;
                options.push({
                    key: `${cat.key}:${key}`,
                    label: cat.labels[key] || key,
                    emoji: conf.emoji || REGISTRO_EMOJIS[cat.key][key] || '✅',
                    roleId: conf.roleId,
                    category: cat.key
                });
            }
        }
        if (!options.length) {
            return i.reply(ephemeral('❌ Nenhum cargo de registro configurado. Use **/config registro** (gênero e idade) primeiro.'));
        }

        const lines = options.map((o) => `${o.emoji} **${o.label}** → <@&${o.roleId}>`).join('\n');
        const e = embed('📝 Enquete de registro', `Reaja com o emoji para receber o cargo correspondente.\nRemova a reação para remover o cargo.\n\n${lines}`);
        const msg = await i.channel.send({ embeds: [e] });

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
            return i.reply(ephemeral('❌ Não consegui adicionar nenhuma reação (emojis inválidos?). Confira os emojis com **/registro ver**.'));
        }
        store.addPoll({
            id: crypto.randomUUID(),
            guildId: i.guild.id,
            channelId: i.channel.id,
            messageId: msg.id,
            type: 'registro',
            title: 'Registro',
            options: added,
            createdAt: Date.now()
        });
        const warn = failed.length ? `\n⚠️ Emojis inválidos, ficaram fora da enquete: **${failed.join(', ')}**.` : '';
        return i.reply(ephemeral(`✅ Enquete de registro criada neste canal com **${added.length}** opção(ões).${warn}`));
    }
};

module.exports = [registro];
module.exports.GENDER_LABELS = GENDER_LABELS;
module.exports.AGE_LABELS = AGE_LABELS;
module.exports.DEFAULT_EMOJIS = REGISTRO_EMOJIS;