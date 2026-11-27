'use strict';
const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');
const { embed, ephemeral, touch } = require('../lib/util');

const FEATURES = {
    gamer: '🎮 O que eu estou jogando',
    spotify: '🎧 O que eu estou ouvindo no Spotify',
    online: '🟢 Meu status online e avisos de online',
    streamer: '🔴 Divulgação quando eu estiver ao vivo'
};

const privacidade = {
    data: new SlashCommandBuilder()
        .setName('privacidade')
        .setDescription('Escolha o que o bot pode mostrar sobre você')
        .addSubcommand((s) => s.setName('ver').setDescription('Veja suas configurações de privacidade'))
        .addSubcommand((s) => s.setName('definir').setDescription('Ative ou desative um recurso para você')
            .addStringOption((o) => o.setName('recurso').setDescription('Qual recurso').setRequired(true)
                .addChoices(
                    { name: 'gamer (o que estou jogando)', value: 'gamer' },
                    { name: 'spotify (o que estou ouvindo)', value: 'spotify' },
                    { name: 'online (status e avisos)', value: 'online' },
                    { name: 'streamer (divulgar minhas lives)', value: 'streamer' },
                    { name: 'todos', value: 'todos' }
                ))
            .addStringOption((o) => o.setName('estado').setDescription('Ativar ou desativar').setRequired(true)
                .addChoices({ name: 'ativar (o bot pode mostrar)', value: 'on' }, { name: 'desativar (o bot NÃO mostra)', value: 'off' }))),
    async execute(i) {
        const u = touch(i.user);

        if (i.options.getSubcommand() === 'definir') {
            const recurso = i.options.getString('recurso');
            const on = i.options.getString('estado') === 'on';
            const keys = recurso === 'todos' ? Object.keys(FEATURES) : [recurso];
            keys.forEach((k) => { u.privacy[k] = on; });
            if (!on) {
                // Se desativou o "online", cancela avisos que outras pessoas pediram sobre você
                if (keys.includes('online')) store.data.alerts = store.data.alerts.filter((a) => a.targetId !== i.user.id);
            }
            store.save();
            return i.reply(ephemeral(`${on ? '✅ Ativado' : '⛔ Desativado'}: ${recurso === 'todos' ? 'todos os recursos' : FEATURES[recurso]}.`));
        }

        const lines = Object.entries(FEATURES).map(([k, label]) => `${u.privacy[k] ? '✅' : '⛔'} ${label}`);
        return i.reply({
            embeds: [embed('🔒 Sua privacidade', `${lines.join('\n')}\n\nO bot só mostra o que o próprio Discord já compartilha no seu perfil. Mude quando quiser com \`/privacidade definir\`.`)],
            flags: 64
        });
    }
};

module.exports = [privacidade];
