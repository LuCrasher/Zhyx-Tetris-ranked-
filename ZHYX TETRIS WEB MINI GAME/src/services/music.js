'use strict';
// Serviço de música estilo "m!p": fila de reprodução em canal de voz.
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus } = require('@discordjs/voice');
const play = require('play-dl');
const ffmpegPath = require('ffmpeg-static');
const config = require('../config');
const { embed } = require('../lib/util');
const { formatDuration } = require('../lib/format');

if (ffmpegPath) process.env.FFMPEG_PATH = ffmpegPath;

const states = new Map(); // guildId -> { player, connection, textChannel, queue, current, busy }

function getState(guildId) {
    let s = states.get(guildId);
    if (s) return s;
    const player = createAudioPlayer();
    s = { player, connection: null, textChannel: null, queue: [], current: null, busy: false };
    player.on(AudioPlayerStatus.Idle, () => advance(guildId));
    player.on('error', (err) => {
        console.error(`[musica/${guildId}] erro no player:`, err);
        advance(guildId);
    });
    states.set(guildId, s);
    return s;
}

function advance(guildId) {
    const s = states.get(guildId);
    if (!s) return;
    s.busy = false;
    if (s.queue.length) {
        s.busy = true;
        playNext(guildId);
    } else {
        const ch = s.textChannel;
        leave(guildId);
        ch?.send({ content: '🎶 Fila vazia! Use **/musica play** para pedir outra.' }).catch(() => {});
    }
}

async function playNext(guildId) {
    const s = states.get(guildId);
    if (!s) return;
    const item = s.queue.shift();
    if (!item) return advance(guildId);
    s.current = item;
    try {
        const { stream, type } = await play.stream(item.url, { discordPlayerCompatibility: true });
        s.player.play(createAudioResource(stream, { inputType: type }));
        const dur = item.duration ? ` · ${formatDuration(item.duration * 1000)}` : '';
        s.textChannel?.send({ embeds: [embed('🎵 Tocando agora', `**${item.title}**${dur}`, config.colors.main)] }).catch(() => {});
    } catch (err) {
        console.error(`[musica/${guildId}] falha ao reproduzir "${item.title}":`, err);
        s.textChannel?.send({ content: `❌ Não consegui reproduzir **${item.title}**. Pulando...` }).catch(() => {});
        advance(guildId);
    }
}

// Adiciona uma música à fila. Retorna a posição dela (1 = já buscando/tocando).
function enqueue(guildId, song) {
    const s = getState(guildId);
    s.queue.push(song);
    if (!s.busy) {
        s.busy = true;
        playNext(guildId);
    }
    return s.queue.length;
}

// Garante que o bot está no canal de voz informado.
function connect(guildId, voiceChannel, textChannel) {
    const s = getState(guildId);
    s.textChannel = textChannel;
    const same = s.connection && s.connection.state.status !== VoiceConnectionStatus.Destroyed && s.connection.joinConfig?.channelId === voiceChannel.id;
    if (same) return s.connection;
    if (s.connection) {
        try { s.connection.destroy(); } catch {}
        s.connection = null;
    }
    const conn = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId,
        adapterCreator: voiceChannel.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: false
    });
    s.connection = conn;
    conn.on(VoiceConnectionStatus.Disconnected, () => {
        try { conn.destroy(); } catch {}
        if (states.get(guildId)?.connection === conn) states.delete(guildId);
    });
    return conn;
}

// Sai do canal de voz e limpa o estado do servidor.
function leave(guildId) {
    const s = states.get(guildId);
    if (!s) return;
    if (s.connection) {
        try { s.connection.destroy(); } catch {}
    }
    states.delete(guildId);
}

function skip(guildId) {
    const s = states.get(guildId);
    if (!s) return;
    s.player.stop();
}

function stop(guildId) {
    const s = states.get(guildId);
    if (!s) return;
    s.queue = [];
    s.player.stop();
    leave(guildId);
}

module.exports = { getState, enqueue, connect, leave, skip, stop, advance, playNext };