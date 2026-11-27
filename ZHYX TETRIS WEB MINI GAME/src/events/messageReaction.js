'use strict';
const { Events } = require('discord.js');
const store = require('../store');
const { emojiKey } = require('../lib/emoji');

async function handle(reaction, user, adding, client) {
    if (!user || user.bot) return;
    const poll = store.findPollByMessage(reaction.message.id);
    if (!poll) return;
    if (reaction.partial) await reaction.fetch().catch(() => {});
    const option = poll.options.find((o) => o.emoji === emojiKey(reaction.emoji));
    if (!option) return;

    const guild = client.guilds.cache.get(poll.guildId);
    if (!guild) return;
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member) return;

    try {
        if (adding) {
            // No registro, trocar de opção remove os cargos da mesma categoria (ex.: trocar Masculino por Feminino)
            if (option.category) {
                const conflicting = poll.options
                    .filter((o) => o.category === option.category && o.key !== option.key)
                    .map((o) => o.roleId)
                    .filter((id) => member.roles.cache.has(id));
                if (conflicting.length) await member.roles.remove(conflicting, 'Enquete de registro (troca de opção)');
            }
            if (!member.roles.cache.has(option.roleId)) await member.roles.add(option.roleId, `Enquete: ${option.label}`);
        } else if (member.roles.cache.has(option.roleId)) {
            await member.roles.remove(option.roleId, 'Enquete: reação removida');
        }
    } catch (err) {
        console.error('[enquete]', err);
        await user.send(`❌ Não consegui ${adding ? 'dar' : 'remover'} o cargo **${option.label}** em **${guild.name}**: meu cargo precisa estar **acima** do cargo de registro.`).catch(() => {});
    }
}

const add = {
    name: Events.MessageReactionAdd,
    async execute(reaction, user, client) {
        await handle(reaction, user, true, client);
    }
};

const remove = {
    name: Events.MessageReactionRemove,
    async execute(reaction, user, client) {
        await handle(reaction, user, false, client);
    }
};

module.exports = [add, remove];