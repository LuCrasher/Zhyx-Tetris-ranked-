'use strict';

// Normaliza um emoji digitado pelo usuário para a forma usada nas reações:
// unicode ('♂️') fica sem o variation selector; ':nome:id' e '<:nome:id>'/'<a:nome:id>' ficam no formato '<:nome:id>'.
function normalizeEmoji(raw) {
    const m = String(raw || '').trim();
    if (!m) return '';
    if (/^<a?:.+:\d+>$/.test(m)) return m;
    if (/^:.+:\d+$/.test(m)) return `<${m}>`;
    return m.replace(/\uFE0F/g, '');
}

// Identificador de um emoji de reação (funciona para unicode e emojis customizados do servidor)
function emojiKey(emoji) {
    if (!emoji.id) return emoji.name.replace(/\uFE0F/g, '');
    return emoji.animated ? `<a:${emoji.name}:${emoji.id}>` : `<:${emoji.name}:${emoji.id}>`;
}

module.exports = { normalizeEmoji, emojiKey };