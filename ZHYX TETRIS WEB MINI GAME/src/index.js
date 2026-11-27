'use strict';
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const config = require('./config');
const store = require('./store');
const commands = require('./commands');

// Intents "privilegiados" (Guild Members e Guild Presences) precisam estar LIGADOS no Developer Portal.
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildVoiceStates
    ]
});

client.commands = new Collection(commands.map((c) => [c.data.name, c]));

const events = [
    require('./events/ready'),
    require('./events/interactionCreate'),
    require('./events/messageCreate'),
    ...require('./events/guildMember'),
    require('./events/presenceUpdate'),
    ...require('./events/messageReaction')
];

for (const ev of events) {
    const run = async (...args) => {
        try {
            await ev.execute(...args, client);
        } catch (err) {
            console.error(`[evento ${ev.name}]`, err);
        }
    };
    if (ev.once) client.once(ev.name, run);
    else client.on(ev.name, run);
}

process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));

function shutdown() {
    try { store.flush(); } catch (err) { console.error('Falha ao salvar o banco:', err.message); }
    try { require('./web').stop(); } catch (err) { console.error('Falha ao fechar o painel web:', err.message); }
    client.destroy();
    process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Painel web de administração (porta 80 — acessível pelo subdomínio)
require('./web').start({ client, store });

client.login(config.token());
