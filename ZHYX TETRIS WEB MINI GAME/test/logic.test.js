'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { dailyReward, levelFromXp, xpForLevel, levelProgress, shipPercent, DAY_MS } = require('../src/lib/rules');
const { formatDuration, formatClock, progressBar, trackBar, truncate } = require('../src/lib/format');
const { Store } = require('../src/db');

test('daily: primeira vez, cooldown e sequência', () => {
    const now = 1_000_000_000_000;
    assert.deepStrictEqual(dailyReward({ lastDaily: 0, streak: 0 }, now), { ok: true, streak: 1, reward: 500 });
    const early = dailyReward({ lastDaily: now - 1000, streak: 1 }, now);
    assert.strictEqual(early.ok, false);
    assert.strictEqual(early.remainingMs, DAY_MS - 1000);
    assert.deepStrictEqual(dailyReward({ lastDaily: now - DAY_MS - 5, streak: 1 }, now), { ok: true, streak: 2, reward: 600 });
    assert.deepStrictEqual(dailyReward({ lastDaily: now - 3 * DAY_MS, streak: 9 }, now), { ok: true, streak: 1, reward: 500 });
    assert.strictEqual(dailyReward({ lastDaily: now - DAY_MS - 5, streak: 50 }, now).reward, 1100); // teto
});

test('xp e níveis', () => {
    assert.strictEqual(levelFromXp(0), 0);
    assert.strictEqual(levelFromXp(99), 0);
    assert.strictEqual(levelFromXp(100), 1);
    assert.strictEqual(levelFromXp(400), 2);
    assert.strictEqual(xpForLevel(3), 900);
    const p = levelProgress(250);
    assert.strictEqual(p.level, 1);
    assert.strictEqual(p.current, 150);
    assert.strictEqual(p.needed, 300);
    assert.strictEqual(p.fraction, 0.5);
});

test('ship é estável e simétrico', () => {
    const a = shipPercent('111', '222');
    assert.strictEqual(a, shipPercent('222', '111'));
    assert.ok(a >= 0 && a <= 100);
});

test('formatação', () => {
    assert.strictEqual(formatDuration(8000), '8s');
    assert.strictEqual(formatDuration(310000), '5min 10s');
    assert.strictEqual(formatDuration(7_500_000), '2h 05min');
    assert.strictEqual(formatClock(187000), '3:07');
    assert.strictEqual(progressBar(0.5, 10), '▰▰▰▰▰▱▱▱▱▱');
    assert.strictEqual(progressBar(5, 4), '▰▰▰▰');
    assert.strictEqual(trackBar(0, 100, 5), '🔘▬▬▬▬');
    assert.strictEqual(trackBar(100, 100, 5), '▬▬▬▬🔘');
    assert.strictEqual(truncate('abcdef', 4), 'abc…');
});

test('banco: persiste, aplica padrões e ranking', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zhyx-'));
    const s = new Store(dir);
    s.getUser('1').balance = 300;
    s.getUser('2').balance = 900;
    s.getUser('2').privacy.spotify = false;
    s.getMember('g', '1').xp = 50;
    s.getMember('g', '2').xp = 500;
    s.getGuild('g').features.gamer = false;
    s.flush();

    const s2 = new Store(dir);
    assert.strictEqual(s2.getUser('2').balance, 900);
    assert.strictEqual(s2.getUser('2').privacy.spotify, false);
    assert.strictEqual(s2.getUser('2').privacy.gamer, true);
    assert.strictEqual(s2.getGuild('g').features.gamer, false);
    assert.strictEqual(s2.getGuild('g').features.spotify, true);
    assert.deepStrictEqual(s2.rankUsersByBalance(5).map((u) => u.id), ['2', '1']);
    assert.deepStrictEqual(s2.rankMembersByXp('g', 5).map((m) => m.id), ['2', '1']);
    assert.strictEqual(s2.positionInGuildXp('g', '1'), 2);
    assert.strictEqual(s2.positionInGuildXp('g', '999'), null);
});

test('banco: arquivo corrompido vira backup e recomeça', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zhyx-'));
    fs.writeFileSync(path.join(dir, 'db.json'), '{quebrado');
    const s = new Store(dir);
    assert.deepStrictEqual(s.data.users, {});
    assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('db.corrupt.')));
});

const { fillTemplate, fillLive, normalizeLink } = require('../src/lib/template');

test('templates de mensagem', () => {
    const out = fillTemplate('Oi {user} ({username}) em {server}! #{count}', { userId: '42', username: 'ana', server: 'Zhyx', count: 7 });
    assert.strictEqual(out, 'Oi <@42> (ana) em Zhyx! #7');
    assert.strictEqual(fillLive('{streamer} joga {game} {role}|{x}', { streamer: 'A', game: 'Tetris', role: '' }), 'A joga Tetris |{x}');
});

test('links de redes sociais', () => {
    assert.strictEqual(normalizeLink('twitch', '@4sh'), 'https://twitch.tv/4sh');
    assert.strictEqual(normalizeLink('youtube', 'canal_x'), 'https://youtube.com/@canal_x');
    assert.strictEqual(normalizeLink('kick', 'https://kick.com/abc'), 'https://kick.com/abc');
    assert.strictEqual(normalizeLink('tiktok', ''), null);
    assert.strictEqual(normalizeLink('twitch', 'javascript:alert(1)'), 'https://twitch.tv/javascriptalert1');
    assert.strictEqual(normalizeLink('twitch', 'https://'), null);
});
