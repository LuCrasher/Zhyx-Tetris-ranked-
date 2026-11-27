'use strict';

const commands = [
    ...require('./economia'),
    ...require('./perfil'),
    ...require('./xp'),
    ...require('./diversao'),
    ...require('./utilidade'),
    ...require('./habbo'),
    ...require('./moderacao'),
    ...require('./servidor'),
    ...require('./privacidade'),
    ...require('./streamer'),
    ...require('./gamer'),
    ...require('./spotify'),
...require('./musica'),
    ...require('./registro'),
    ...require('./cadastro'),
    ...require('./zhyxstore')
];

const names = new Set();
for (const c of commands) {
    const name = c.data.name;
    if (names.has(name)) throw new Error(`Comando duplicado: /${name}`);
    names.add(name);
}

module.exports = commands;
