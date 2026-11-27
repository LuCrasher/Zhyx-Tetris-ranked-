'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { embed, ephemeral } = require('../lib/util');
const { shipPercent } = require('../lib/rules');
const { progressBar } = require('../lib/format');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const ANSWERS = [
    '🟢 Com certeza!', '🟢 Sem dúvida alguma.', '🟢 Pode apostar que sim.', '🟢 Tudo indica que sim.',
    '🟡 Talvez… pergunte de novo mais tarde.', '🟡 Não consigo prever agora.', '🟡 Concentre-se e pergunte outra vez.',
    '🔴 Nem pensar.', '🔴 Minhas fontes dizem que não.', '🔴 Muito duvidoso.', '🔴 Não conte com isso.'
];

const ship = {
    data: new SlashCommandBuilder()
        .setName('ship')
        .setDescription('Descubra a compatibilidade entre duas pessoas 💘')
        .addUserOption((o) => o.setName('primeiro').setDescription('Primeira pessoa').setRequired(true))
        .addUserOption((o) => o.setName('segundo').setDescription('Segunda pessoa (padrão: você)')),
    async execute(i) {
        const a = i.options.getUser('primeiro');
        const b = i.options.getUser('segundo') ?? i.user;
        const pct = shipPercent(a.id, b.id);
        const verdict = pct >= 90 ? 'Almas gêmeas! 💞' : pct >= 70 ? 'Combinam muito! 💖' : pct >= 40 ? 'Tem potencial… 💛' : pct >= 15 ? 'Só amizade. 🤝' : 'Nem tentem. 💀';
        return i.reply({ embeds: [embed('💘 Ship', `${a} + ${b}\n\n${progressBar(pct / 100, 12)} **${pct}%**\n${verdict}`)] });
    }
};

const bola8 = {
    data: new SlashCommandBuilder()
        .setName('bola8')
        .setDescription('Faça uma pergunta para a bola 8 mágica 🎱')
        .addStringOption((o) => o.setName('pergunta').setDescription('Sua pergunta').setMaxLength(200).setRequired(true)),
    async execute(i) {
        return i.reply({ embeds: [embed('🎱 Bola 8', `**Pergunta:** ${i.options.getString('pergunta')}\n**Resposta:** ${pick(ANSWERS)}`)] });
    }
};

const dado = {
    data: new SlashCommandBuilder()
        .setName('dado')
        .setDescription('Role um dado 🎲')
        .addIntegerOption((o) => o.setName('lados').setDescription('Quantos lados (padrão 6)').setMinValue(2).setMaxValue(1000)),
    async execute(i) {
        const sides = i.options.getInteger('lados') ?? 6;
        return i.reply(`🎲 ${i.user} rolou um d${sides} e tirou **${1 + Math.floor(Math.random() * sides)}**!`);
    }
};

const moeda = {
    data: new SlashCommandBuilder().setName('moeda').setDescription('Cara ou coroa? 🪙'),
    async execute(i) {
        return i.reply(`🪙 Deu **${Math.random() < 0.5 ? 'CARA' : 'COROA'}**!`);
    }
};

function acao(name, description, verb, emoji) {
    return {
        data: new SlashCommandBuilder()
            .setName(name)
            .setDescription(description)
            .addUserOption((o) => o.setName('usuario').setDescription('Quem vai receber').setRequired(true)),
        async execute(i) {
            const target = i.options.getUser('usuario');
            if (target.id === i.user.id) return i.reply(ephemeral('🙃 Escolha outra pessoa!'));
            return i.reply(`${emoji} ${i.user} ${verb} ${target}!`);
        }
    };
}

module.exports = [
    ship, bola8, dado, moeda,
    acao('abracar', 'Dê um abraço em alguém', 'abraçou', '🤗'),
    acao('beijar', 'Dê um beijo em alguém', 'beijou', '😘'),
    acao('tapa', 'Dê um tapa em alguém (de brincadeira!)', 'deu um tapa em', '👋'),
    acao('cafune', 'Faça um cafuné em alguém', 'fez cafuné em', '🥰')
];
