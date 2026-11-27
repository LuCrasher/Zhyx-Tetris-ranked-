'use strict';
const crypto = require('node:crypto');

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_BASE = 500;
const DAILY_STEP = 100;
const DAILY_MAX_STEPS = 6;

// Recompensa diária: 500 PTS + 100 por dia seguido (máx. +600). Perde a sequência se passar de 48h.
function dailyReward(user, now = Date.now()) {
    const last = user.lastDaily || 0;
    const since = now - last;
    if (last > 0 && since < DAY_MS) return { ok: false, remainingMs: DAY_MS - since };
    const keepsStreak = last > 0 && since <= 2 * DAY_MS;
    const streak = keepsStreak ? (user.streak || 0) + 1 : 1;
    const reward = DAILY_BASE + Math.min(streak - 1, DAILY_MAX_STEPS) * DAILY_STEP;
    return { ok: true, streak, reward };
}

const xpForLevel = (level) => level * level * 100;
const levelFromXp = (xp) => Math.floor(Math.sqrt(Math.max(0, Number(xp) || 0) / 100));

function levelProgress(xp) {
    const level = levelFromXp(xp);
    const base = xpForLevel(level);
    const needed = xpForLevel(level + 1) - base;
    const current = Math.max(0, xp - base);
    return { level, current, needed, fraction: needed > 0 ? current / needed : 0 };
}

// Mesma dupla = mesmo resultado, em qualquer ordem
function shipPercent(idA, idB) {
    const [a, b] = [String(idA), String(idB)].sort();
    return crypto.createHash('sha256').update(`${a}:${b}`).digest()[0] % 101;
}

module.exports = { DAY_MS, dailyReward, xpForLevel, levelFromXp, levelProgress, shipPercent };
