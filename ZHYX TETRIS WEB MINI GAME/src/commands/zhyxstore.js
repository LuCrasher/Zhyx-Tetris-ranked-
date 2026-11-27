'use strict';
const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const store = require('../store');
const { embed, ephemeral } = require('../lib/util');

// Serviços oferecidos pela loja Zhyx
const SERVICES = {
    developer: { name: '💻 Developer', price: 'R$ 200+', desc: 'Bots, automações, APIs e integrações' },
    dashboard: { name: '📊 Dashboard', price: 'R$ 150+', desc: 'Painel de controle com gráficos e métricas' },
    site: { name: '🌐 Site', price: 'R$ 250+', desc: 'Landing page ou site completo' },
    'server-launcher': { name: '🚀 Server Launcher', price: 'R$ 180+', desc: 'Launcher para servidores de jogos' }
};

// Combos sugeridos entre os serviços
const COMBOS = [
    { items: ['developer', 'site'], name: '💻 Developer + 🌐 Site', off: '15% OFF', desc: 'Bot + site do projeto' },
    { items: ['site', 'dashboard'], name: '🌐 Site + 📊 Dashboard', off: '15% OFF', desc: 'Site com painel de métricas' },
    { items: ['developer', 'dashboard'], name: '💻 Developer + 📊 Dashboard', off: '10% OFF', desc: 'Automação com painel de controle' },
    { items: ['site', 'server-launcher'], name: '🌐 Site + 🚀 Launcher', off: '10% OFF', desc: 'Site + launcher do servidor de jogo' },
    { items: ['developer', 'server-launcher'], name: '💻 Developer + 🚀 Launcher', off: '15% OFF', desc: 'Launcher + integrações' },
    { items: ['dashboard', 'server-launcher'], name: '📊 Dashboard + 🚀 Launcher', off: '10% OFF', desc: 'Launcher com painel integrado' },
    { items: ['developer', 'dashboard', 'site', 'server-launcher'], name: '👑 Pacote Completo Zhyx', off: '25% OFF', desc: 'Todos os serviços em um só projeto' }
];

const serviceChoices = () => Object.keys(SERVICES).map((k) => ({ name: SERVICES[k].name, value: k }));

// /zhyx-store servicos <um ou mais serviços> → preços + combos
async function showQuote(i) {
    const selected = i.options.getString('servicos').split(',');
    const e = embed('🛒 Loja Zhyx — Orçamento')
        .setDescription('Preços base, negociáveis. Quer algo fora da lista ou um desconto maior? Use `/zhyx-store negociar`.');
    e.addFields({ name: '✅ Serviços selecionados', value: selected.map((k) => `${SERVICES[k].name} — **${SERVICES[k].price}**\n> ${SERVICES[k].desc}`).join('\n') });

    const lines = [];
    for (const combo of COMBOS) {
        const have = combo.items.filter((k) => selected.includes(k)).length;
        if (have === 0) continue;
        if (have === combo.items.length) {
            lines.push(`✅ **${combo.name}** — ${combo.off}\n> ${combo.desc} *(aplicável à sua seleção)*`);
        } else {
            const missing = combo.items.filter((k) => !selected.includes(k)).map((k) => SERVICES[k].name).join(' + ');
            lines.push(`➕ **${combo.name}** — ${combo.off}\n> ${combo.desc} — *adicione ${missing}*`);
        }
    }
    if (lines.length) e.addFields({ name: '💡 Combos sugeridos', value: lines.join('\n\n') });
    e.addFields({ name: '🤝 Quer negociar ou algo personalizado?', value: 'Use `/zhyx-store negociar` e criamos um canal privado só para a negociação.' });
    return i.reply({ embeds: [e] });
}

// /zhyx-store negociar → canal privado de negociação
async function openDeal(i) {
    const g = store.getGuild(i.guild.id);
    g.deals = g.deals || {};
    if (Object.values(g.deals).some((d) => d.ownerId === i.user.id)) {
        return i.reply(ephemeral('⛔ Você já tem uma negociação ativa neste servidor. Encerre-a com `/zhyx-store fechar` antes de criar outra.'));
    }
    const desc = i.options.getString('descricao') || 'Serviço personalizado (a definir na conversa)';
    const slug = (i.user.username || 'cliente').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'cliente';
    const channel = await i.guild.channels.create({
        name: `negociacao-${slug}`,
        type: ChannelType.GuildText,
        reason: 'Negociação /zhyx-store',
        permissionOverwrites: [
            { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: i.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
        ]
    });
    g.deals[channel.id] = { ownerId: i.user.id, desc, createdAt: Date.now() };
    store.save();
    await channel.send({
        embeds: [embed('🤝 Canal de negociação', `Olá, <@${i.user.id}>! Aqui vamos negociar o seguinte pedido:\n\n> ${desc}\n\nEste canal é **privado** — só você e o staff o veem.\nQuando o acordo for fechado, use \`/zhyx-store fechar\` aqui para excluir este canal.`)]
    });
    return i.reply(ephemeral(`✅ Canal privado criado: <#${channel.id}>. Combine os detalhes lá e, ao finalizar, use \`/zhyx-store fechar\`.`));
}

// /zhyx-store fechar → exclui o canal de negociação
async function closeDeal(i) {
    const g = store.getGuild(i.guild.id);
    const deals = g.deals || {};
    let channelId = i.channel ? i.channel.id : null;
    let deal = deals[channelId];
    if (!deal) {
        const found = Object.entries(deals).find(([, d]) => d.ownerId === i.user.id);
        if (found) { channelId = found[0]; deal = found[1]; }
    }
    if (!deal) return i.reply(ephemeral('Não encontrei nenhuma negociação ativa aqui. Crie uma com `/zhyx-store negociar`.'));
    const isOwner = deal.ownerId === i.user.id;
    const isStaff = i.member && i.member.permissions.has(PermissionFlagsBits.ManageChannels);
    if (!isOwner && !isStaff) {
        return i.reply(ephemeral('⛔ Apenas o dono da negociação ou um staff com "Gerenciar Canais" pode fechar este canal.'));
    }
    await i.reply('🗑️ Encerrando a negociação e excluindo o canal...');
    const channel = i.guild.channels.cache.get(channelId);
    if (channel) await channel.delete('Negociação concluída via /zhyx-store fechar');
    delete deals[channelId];
    store.save();
    if (channelId !== (i.channel ? i.channel.id : null)) {
        await i.followUp(ephemeral('✅ Canal de negociação excluído. Obrigado pela preferência!'));
    }
}

const zhyxStore = {
    data: new SlashCommandBuilder()
        .setName('zhyx-store')
        .setDescription('Loja Zhyx: serviços, combos e negociação')
        .setDMPermission(false)
        .addSubcommand((s) => s
            .setName('servicos')
            .setDescription('Veja os preços e os combos sugeridos')
            .addStringOption((o) => o
                .setName('servicos')
                .setDescription('Qual serviço você quer ver (preços e combos)')
                .setRequired(true)
                .addChoices(...serviceChoices())))
        .addSubcommand((s) => s
            .setName('negociar')
            .setDescription('Cria um canal privado para negociar preços ou um serviço personalizado')
            .addStringOption((o) => o.setName('descricao').setDescription('O que você precisa? (ex.: bot de Minecraft com loja)').setMaxLength(500)))
        .addSubcommand((s) => s
            .setName('fechar')
            .setDescription('Exclui o canal de negociação após o acordo')),
    async execute(i) {
        const sub = i.options.getSubcommand();
        if (sub === 'servicos') return showQuote(i);
        if (sub === 'negociar') return openDeal(i);
        return closeDeal(i);
    }
};

module.exports = [zhyxStore];