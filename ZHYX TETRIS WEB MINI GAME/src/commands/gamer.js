'use strict';
const { SlashCommandBuilder, ActivityType } = require('discord.js');
const store = require('../store');
const { embed, ephemeral, isPrivacyAllowed, isGuildFeatureOn } = require('../lib/util');
const { formatDuration, truncate } = require('../lib/format');

const TYPE_LABEL = {
    [ActivityType.Playing]: '🎮 Jogando',
    [ActivityType.Streaming]: '🔴 Transmitindo',
    [ActivityType.Listening]: '🎧 Ouvindo',
    [ActivityType.Watching]: '📺 Assistindo',
    [ActivityType.Custom]: '💬 Status',
    [ActivityType.Competing]: '🏆 Competindo'
};
const STATUS_LABEL = { online: '🟢 Online', idle: '🌙 Ausente', dnd: '⛔ Não perturbe', offline: '⚫ Offline/invisível' };

// Jogo -> lista de nomes. Só entra quem está online e não desativou o recurso.
function collectPlayers(guild) {
    const games = new Map();
    for (const member of guild.members.cache.values()) {
        if (member.user.bot || !isPrivacyAllowed(member.id, 'gamer')) continue;
        const p = member.presence;
        if (!p || p.status === 'offline') continue;
        for (const a of p.activities || []) {
            if (a.type !== ActivityType.Playing) continue;
            if (!games.has(a.name)) games.set(a.name, []);
            games.get(a.name).push(member.displayName);
        }
    }
    return games;
}

const nameList = (names, max = 8) => truncate(names.slice(0, max).join(', ') + (names.length > max ? ` +${names.length - max}` : ''), 1000);

function blocked(i, feature) {
    if (!isGuildFeatureOn(i.guild.id, feature)) {
        i.reply(ephemeral('⛔ Esse recurso está desativado neste servidor. Um admin pode ligar com `/config recurso`.'));
        return true;
    }
    return false;
}

const jogando = {
    data: new SlashCommandBuilder().setName('jogando').setDescription('Veja quem está jogando o quê agora 🎮').setDMPermission(false),
    async execute(i) {
        if (blocked(i, 'gamer')) return;
        const games = [...collectPlayers(i.guild).entries()].sort((a, b) => b[1].length - a[1].length);
        if (!games.length) return i.reply(ephemeral('😴 Ninguém está jogando agora (ou todos preferiram ocultar).'));
        const e = embed('🎮 Jogando agora', `**${games.reduce((n, [, p]) => n + p.length, 0)}** jogador(es) em **${games.length}** jogo(s)`)
            .addFields(games.slice(0, 20).map(([game, names]) => ({ name: `${truncate(game, 200)} (${names.length})`, value: nameList(names) })))
            .setFooter({ text: 'Quer ficar de fora? Use /privacidade' });
        return i.reply({ embeds: [e] });
    }
};

const quemjoga = {
    data: new SlashCommandBuilder()
        .setName('quemjoga')
        .setDescription('Veja quem está jogando um jogo específico')
        .setDMPermission(false)
        .addStringOption((o) => o.setName('jogo').setDescription('Nome (ou parte do nome) do jogo').setRequired(true)),
    async execute(i) {
        if (blocked(i, 'gamer')) return;
        const q = i.options.getString('jogo').trim().toLowerCase();
        const matches = [...collectPlayers(i.guild).entries()].filter(([game]) => game.toLowerCase().includes(q));
        if (!matches.length) return i.reply(ephemeral(`🔎 Ninguém está jogando "${truncate(q, 50)}" agora.`));
        const e = embed(`🔎 Quem joga "${truncate(q, 40)}"`)
            .addFields(matches.slice(0, 10).map(([game, names]) => ({ name: `${truncate(game, 200)} (${names.length})`, value: nameList(names, 20) })));
        return i.reply({ embeds: [e] });
    }
};

const atividade = {
    data: new SlashCommandBuilder()
        .setName('atividade')
        .setDescription('Veja o status e o que alguém está fazendo agora')
        .setDMPermission(false)
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver (padrão: você)')),
    async execute(i) {
        if (blocked(i, 'gamer')) return;
        const member = i.options.getMember('usuario') ?? i.member;
        const isSelf = member.id === i.user.id;
        if (!isSelf && !isPrivacyAllowed(member.id, 'gamer')) {
            return i.reply(ephemeral(`🔒 **${member.displayName}** escolheu não mostrar suas atividades.`));
        }
        const p = member.presence;
        const status = STATUS_LABEL[p?.status ?? 'offline'];
        const lines = [];
        for (const a of p?.activities || []) {
            let line = `${TYPE_LABEL[a.type] ?? 'Atividade'}: **${truncate(a.type === ActivityType.Custom ? (a.state || a.name) : a.name, 100)}**`;
            if (a.type !== ActivityType.Custom) {
                if (a.details) line += `\n> ${truncate(a.details, 100)}`;
                if (a.state) line += `\n> ${truncate(a.state, 100)}`;
                if (a.timestamps?.start) line += `\n> ⏱️ há ${formatDuration(Date.now() - a.timestamps.start.getTime())}`;
            }
            lines.push(line);
        }
        const e = embed(`👀 ${member.displayName}`, `${status}\n\n${lines.join('\n\n') || '*Sem atividades no momento.*'}`)
            .setThumbnail(member.displayAvatarURL({ size: 256 }));
        return i.reply({ embeds: [e] });
    }
};

const online = {
    data: new SlashCommandBuilder().setName('online').setDescription('Veja quem está online agora 🟢').setDMPermission(false),
    async execute(i) {
        if (blocked(i, 'online')) return;
        const groups = { online: [], idle: [], dnd: [] };
        for (const member of i.guild.members.cache.values()) {
            if (member.user.bot || !isPrivacyAllowed(member.id, 'online')) continue;
            const s = member.presence?.status;
            if (groups[s]) groups[s].push(member.displayName);
        }
        const total = groups.online.length + groups.idle.length + groups.dnd.length;
        if (!total) return i.reply(ephemeral('😴 Ninguém online no momento (ou todos preferiram ocultar).'));
        const field = (label, names) => ({ name: `${label} (${names.length})`, value: names.length ? nameList(names, 25) : '—' });
        const e = embed('🟢 Quem está online', `**${total}** pessoa(s) por aqui`)
            .addFields(field('🟢 Online', groups.online), field('🌙 Ausente', groups.idle), field('⛔ Não perturbe', groups.dnd))
            .setFooter({ text: 'Quer ficar de fora? Use /privacidade' });
        return i.reply({ embeds: [e] });
    }
};

const MAX_ALERTS = 10;
const avisarOnline = {
    data: new SlashCommandBuilder()
        .setName('avisar-online')
        .setDescription('Receba uma DM quando alguém ficar online 🔔')
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('adicionar').setDescription('Me avise quando essa pessoa ficar online')
            .addUserOption((o) => o.setName('usuario').setDescription('Quem acompanhar').setRequired(true)))
        .addSubcommand((s) => s.setName('cancelar').setDescription('Cancela um aviso')
            .addUserOption((o) => o.setName('usuario').setDescription('Quem parar de acompanhar').setRequired(true)))
        .addSubcommand((s) => s.setName('listar').setDescription('Lista os seus avisos ativos')),
    async execute(i) {
        if (blocked(i, 'online')) return;
        const sub = i.options.getSubcommand();
        const mine = store.data.alerts.filter((a) => a.watcherId === i.user.id);

        if (sub === 'listar') {
            if (!mine.length) return i.reply(ephemeral('Você não tem avisos ativos.'));
            return i.reply(ephemeral(`🔔 Avisos ativos:\n${mine.map((a) => `• <@${a.targetId}>`).join('\n')}`));
        }

        const target = i.options.getUser('usuario');
        if (sub === 'cancelar') {
            store.data.alerts = store.data.alerts.filter((a) => !(a.watcherId === i.user.id && a.targetId === target.id));
            store.save();
            return i.reply(ephemeral(`🔕 Aviso sobre ${target} cancelado.`));
        }

        if (target.bot || target.id === i.user.id) return i.reply(ephemeral('🙃 Escolha outra pessoa.'));
        if (!isPrivacyAllowed(target.id, 'online')) return i.reply(ephemeral('🔒 Essa pessoa não permite avisos de online.'));
        if (mine.some((a) => a.targetId === target.id)) return i.reply(ephemeral('Você já está acompanhando essa pessoa.'));
        if (mine.length >= MAX_ALERTS) return i.reply(ephemeral(`Limite de ${MAX_ALERTS} avisos ativos. Cancele algum antes.`));

        store.data.alerts.push({ watcherId: i.user.id, targetId: target.id, guildId: i.guild.id, at: Date.now() });
        store.save();
        return i.reply(ephemeral(`🔔 Combinado! Vou te mandar uma DM quando ${target} ficar online. (Deixe suas DMs abertas para este servidor.)`));
    }
};

module.exports = [jogando, quemjoga, atividade, online, avisarOnline];
module.exports.collectPlayers = collectPlayers;
