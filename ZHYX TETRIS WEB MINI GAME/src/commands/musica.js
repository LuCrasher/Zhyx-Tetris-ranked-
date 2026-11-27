'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { AudioPlayerStatus } = require('@discordjs/voice');
const play = require('play-dl');
const music = require('../services/music');
const { embed, ephemeral } = require('../lib/util');
const { formatDuration } = require('../lib/format');
const config = require('../config');

async function resolveVideo(query) {
    if (/^https?:\/\//i.test(query)) {
        const info = await play.video_info(query);
        const v = info.video_details;
        if (!v) return null;
        return { title: v.title, url: v.url, duration: v.durationInSec };
    }
    const results = await play.search(query, { limit: 1 });
    const v = results[0];
    if (!v) return null;
    return { title: v.title, url: v.url, duration: v.durationInSec };
}

async function playCmd(i) {
    const vc = i.member.voice?.channel;
    if (!vc || !vc.isVoiceBased()) return i.reply(ephemeral('🎤 Entra num canal de voz primeiro!'));
    const query = i.options.getString('musica');
    let song;
    try {
        song = await resolveVideo(query);
    } catch (err) {
        console.error('[/musica play]', err);
        return i.reply(ephemeral('❌ Não consegui buscar essa música. Tenta de novo em instantes.'));
    }
    if (!song) return i.reply(ephemeral(`🔍 Não encontrei nada para “${query}”.`));
    try {
        music.connect(i.guild.id, vc, i.channel);
    } catch (err) {
        console.error('[/musica play] conexão', err);
        return i.reply(ephemeral('❌ Não consegui entrar no canal de voz. Verifica se o bot tem permissão de Conectar/Falar.'));
    }
    const pos = music.enqueue(i.guild.id, song);
    return i.reply(pos > 1
        ? `➕ **${song.title}** adicionada à fila (posição ${pos}).`
        : `🎵 Tocando agora: **${song.title}**`);
}

const musica = {
    data: new SlashCommandBuilder()
        .setName('musica')
        .setDescription('🎶 Música no canal de voz — igual o m!p')
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('play')
            .setDescription('Reproduz uma música (nome ou link do YouTube)')
            .addStringOption((o) => o.setName('musica').setDescription('Nome da música ou link do YouTube').setRequired(true)))
        .addSubcommand((s) => s.setName('pular').setDescription('Pula para a próxima música da fila'))
        .addSubcommand((s) => s.setName('parar').setDescription('Limpa a fila e sai do canal de voz'))
        .addSubcommand((s) => s.setName('fila').setDescription('Mostra a fila de músicas'))
        .addSubcommand((s) => s.setName('agora').setDescription('Mostra o que está tocando agora')),
    async execute(i) {
        const sub = i.options.getSubcommand();
        if (sub === 'play') return playCmd(i);
        const s = music.getState(i.guild.id);
        const idle = s.player.state.status === AudioPlayerStatus.Idle;

        if (sub === 'pular') {
            if (idle) return i.reply(ephemeral('⏭ Não tem nada tocando para pular.'));
            music.skip(i.guild.id);
            return i.reply('⏭ Pulando para a próxima...');
        }
        if (sub === 'parar') {
            music.stop(i.guild.id);
            return i.reply('⏹ Música parada. Fila limpa e saí do canal de voz.');
        }
        if (sub === 'fila') {
            const lines = s.queue.map((m, idx) => `${idx + 1}. **${m.title}**${m.duration ? ` (${formatDuration(m.duration * 1000)})` : ''}`);
            const parts = [];
            if (s.current && !idle) parts.push(`**Tocando agora:** ${s.current.title}${s.current.duration ? ` (${formatDuration(s.current.duration * 1000)})` : ''}`);
            const list = lines.slice(0, 10).join('\n');
            if (list) parts.push(list);
            if (!parts.length) return i.reply(ephemeral('🎶 A fila está vazia. Use `/musica play`!'));
            const e = embed('🎶 Fila de músicas', parts.join('\n\n'), config.colors.main);
            if (lines.length > 10) e.setFooter({ text: `+${lines.length - 10} músicas a mais` });
            return i.reply({ embeds: [e] });
        }
        if (sub === 'agora') {
            if (idle || !s.current) return i.reply(ephemeral('🔇 Não tem nada tocando agora.'));
            return i.reply({
                embeds: [embed('🎵 Tocando agora', `**${s.current.title}**${s.current.duration ? ` · ${formatDuration(s.current.duration * 1000)}` : ''}`, config.colors.main)]
            });
        }
    }
};

module.exports = [musica];