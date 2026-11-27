'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const store = require('../store');
const { embed, ephemeral } = require('../lib/util');
const { normalizeEmoji } = require('../lib/emoji');
const { REGISTRO_EMOJIS } = require('../db');

const FEATURE_LABELS = {
    gamer: '🎮 Gamer (/jogando, /quemjoga, /atividade, /online)',
    spotify: '🎧 Spotify (/spotify)',
    online: '🟢 Online (/avisar-online)',
    streamer: '🔴 Streamer (avisos de live)',
    niveis: '⭐ Aviso de subida de nível'
};

const channelOption = (o) => o.setName('canal').setDescription('Canal de texto').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true);
const messageOption = (o) => o.setName('mensagem').setDescription('Texto com {user} {username} {server} {count}').setMaxLength(500);

const config = {
    data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Configurações do servidor (precisa de "Gerenciar Servidor")')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('boas-vindas').setDescription('Define o canal e a mensagem de boas-vindas').addChannelOption(channelOption).addStringOption(messageOption))
        .addSubcommand((s) => s.setName('saida').setDescription('Define o canal e a mensagem de despedida').addChannelOption(channelOption).addStringOption(messageOption))
        .addSubcommand((s) => s.setName('autorole').setDescription('Cargo dado automaticamente a quem entra (deixe vazio para remover)')
            .addRoleOption((o) => o.setName('cargo').setDescription('Cargo automático')))
        .addSubcommand((s) => s.setName('logs').setDescription('Canal onde aparecem os registros de moderação').addChannelOption(channelOption))
        .addSubcommand((s) => s.setName('recurso').setDescription('Liga ou desliga um recurso do bot neste servidor')
            .addStringOption((o) => o.setName('nome').setDescription('Qual recurso').setRequired(true)
                .addChoices(...Object.keys(FEATURE_LABELS).map((k) => ({ name: k, value: k }))))
            .addStringOption((o) => o.setName('estado').setDescription('Ativar ou desativar').setRequired(true)
                .addChoices({ name: 'ativar', value: 'on' }, { name: 'desativar', value: 'off' })))
        .addSubcommandGroup((grp) => grp.setName('registro').setDescription('Cargos do modo registro (gênero e idade)')
            .addSubcommand((s) => s.setName('genero').setDescription('Define o cargo de um gênero (sem cargo, remove)')
                .addStringOption((o) => o.setName('opcao').setDescription('Gênero').setRequired(true)
                    .addChoices(
                        { name: 'Masculino', value: 'masculino' },
                        { name: 'Feminino', value: 'feminino' },
                        { name: 'Outro', value: 'outro' }))
                .addRoleOption((o) => o.setName('cargo').setDescription('Cargo para esse gênero (omitir remove)'))
                .addStringOption((o) => o.setName('emoji').setDescription('Emoji da reação (padrão: automático)').setMaxLength(40)))
            .addSubcommand((s) => s.setName('idade').setDescription('Define o cargo de uma faixa de idade (sem cargo, remove)')
                .addStringOption((o) => o.setName('faixa').setDescription('Faixa de idade').setRequired(true)
                    .addChoices(
                        { name: '13–17 anos', value: '13-17' },
                        { name: '18–24 anos', value: '18-24' },
                        { name: '25–34 anos', value: '25-34' },
                        { name: '35 anos ou mais', value: '35+' }))
                .addRoleOption((o) => o.setName('cargo').setDescription('Cargo para essa faixa (omitir remove)'))
                .addStringOption((o) => o.setName('emoji').setDescription('Emoji da reação (padrão: automático)').setMaxLength(40)))
            .addSubcommand((s) => s.setName('ver').setDescription('Mostra os cargos configurados')))
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra as configurações atuais')),
    async execute(i) {
        const g = store.getGuild(i.guild.id);
        const sub = i.options.getSubcommand();
        const group = i.options.getSubcommandGroup();

        if (group === 'registro') {
            const { GENDER_LABELS, AGE_LABELS } = require('./registro');
            if (sub === 'genero' || sub === 'idade') {
                const labels = sub === 'genero' ? GENDER_LABELS : AGE_LABELS;
                const key = sub === 'genero' ? i.options.getString('opcao') : i.options.getString('faixa');
                const role = i.options.getRole('cargo');
                if (role) {
                    const botHighest = i.guild.members.me.roles.highest;
                    if (!role.editable || role.position >= botHighest.position) {
                        return i.reply(ephemeral(`❌ Não consigo aplicar o cargo **${role.name}**: ele precisa estar **abaixo** do meu cargo (e não ser gerenciado).`));
                    }
                    g.registro[sub][key] = {
                        roleId: role.id,
                        emoji: normalizeEmoji(i.options.getString('emoji')) || REGISTRO_EMOJIS[sub][key] || '✅'
                    };
                    store.save();
                    return i.reply(ephemeral(`✅ **${labels[key]}** → cargo **${role.name}** definido (emoji ${g.registro[sub][key].emoji}).\nAbra a enquete com **/registro abrir**.`));
                }
                delete g.registro[sub][key];
                store.save();
                return i.reply(ephemeral(`🗑️ Cargo de **${labels[key]}** removido.`));
            }
            const fmt = (map, labels) => Object.entries(map)
                .filter(([, c]) => c && c.roleId)
                .map(([k, c]) => `**${labels[k] || k}:** ${c.emoji || '✅'} <@&${c.roleId}>`)
                .join('\n') || '*nenhum cargo configurado*';
            const e = embed('📝 Registro — cargos configurados')
                .setDescription('Os membros escolhem gênero e idade com **/registro**.')
                .addFields(
                    { name: 'Gênero', value: fmt(g.registro.genero, GENDER_LABELS) },
                    { name: 'Idade', value: fmt(g.registro.idade, AGE_LABELS) }
                );
            return i.reply({ embeds: [e], flags: 64 });
        }

        if (sub === 'boas-vindas' || sub === 'saida') {
            const channel = i.options.getChannel('canal');
            const message = i.options.getString('mensagem');
            const target = sub === 'saida' ? g.goodbye : g.welcome;
            target.channelId = channel.id;
            if (message) target.message = message;
            store.save();
            return i.reply(ephemeral(`✅ Mensagem de ${sub === 'saida' ? 'despedida' : 'boas-vindas'} ligada em ${channel}.\n> ${target.message}`));
        }
        if (sub === 'autorole') {
            const role = i.options.getRole('cargo');
            g.autoroleId = role ? role.id : null;
            store.save();
            return i.reply(ephemeral(role ? `✅ Quem entrar receberá o cargo ${role}. (Meu cargo precisa estar acima dele!)` : '✅ Cargo automático removido.'));
        }
        if (sub === 'logs') {
            const channel = i.options.getChannel('canal');
            g.logChannelId = channel.id;
            store.save();
            return i.reply(ephemeral(`✅ Registros de moderação serão enviados em ${channel}.`));
        }
        if (sub === 'recurso') {
            const name = i.options.getString('nome');
            const on = i.options.getString('estado') === 'on';
            g.features[name] = on;
            store.save();
            return i.reply(ephemeral(`${on ? '✅ Ativado' : '⛔ Desativado'}: ${FEATURE_LABELS[name]}`));
        }

        const ch = (id) => (id ? `<#${id}>` : '*não definido*');
        const features = Object.entries(FEATURE_LABELS).map(([k, label]) => `${g.features[k] ? '✅' : '⛔'} ${label}`).join('\n');
        const e = embed('⚙️ Configurações do servidor')
            .addFields(
                { name: 'Boas-vindas', value: `${ch(g.welcome.channelId)}\n${g.welcome.message}` },
                { name: 'Despedida', value: `${ch(g.goodbye.channelId)}\n${g.goodbye.message}` },
                { name: 'Cargo automático', value: g.autoroleId ? `<@&${g.autoroleId}>` : '*não definido*', inline: true },
                { name: 'Logs de moderação', value: ch(g.logChannelId), inline: true },
                { name: 'Canal de lives (Discord)', value: ch(g.liveChannelId), inline: true },
                { name: 'Registro', value: `${Object.values(g.registro.genero).filter(Boolean).length} gênero(s) • ${Object.values(g.registro.idade).filter(Boolean).length} faixa(s) de idade`, inline: true },
                { name: 'Recursos', value: features }
            );
        return i.reply({ embeds: [e], flags: 64 });
    }
};

module.exports = [config];
