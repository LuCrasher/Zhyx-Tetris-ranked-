'use strict';
// Registra os comandos de barra (/) no Discord. Rode de novo sempre que mudar a lista de comandos.
const { REST, Routes } = require('discord.js');
const config = require('./config');
const commands = require('./commands');

(async () => {
    const rest = new REST({ version: '10' }).setToken(config.token());
    const body = commands.map((c) => c.data.toJSON());
    const route = config.guildId
        ? Routes.applicationGuildCommands(config.clientId(), config.guildId)
        : Routes.applicationCommands(config.clientId());
    const result = await rest.put(route, { body });
    console.log(`✅ ${result.length} comandos registrados ${config.guildId ? 'no servidor de teste' : 'em todos os servidores'}.`);
})().catch((err) => {
    console.error('❌ Falha ao registrar os comandos:', err);
    process.exit(1);
});
