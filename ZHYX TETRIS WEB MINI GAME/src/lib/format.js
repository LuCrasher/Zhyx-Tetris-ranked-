'use strict';
const nf = new Intl.NumberFormat('pt-BR');

function formatNumber(n) {
    return nf.format(Math.floor(Number(n) || 0));
}

// 7500000 -> "2h 05min" | 310000 -> "5min 10s" | 8000 -> "8s"
function formatDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
    if (m > 0) return `${m}min ${String(s).padStart(2, '0')}s`;
    return `${s}s`;
}

// 187000 -> "3:07"
function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function progressBar(fraction, size = 10) {
    const f = Math.min(1, Math.max(0, Number(fraction) || 0));
    const filled = Math.round(f * size);
    return '▰'.repeat(filled) + '▱'.repeat(size - filled);
}

// Barra de música: ▬▬▬🔘▬▬▬▬▬
function trackBar(position, total, size = 14) {
    const f = total > 0 ? Math.min(1, Math.max(0, position / total)) : 0;
    const idx = Math.min(size - 1, Math.floor(f * size));
    return '▬'.repeat(idx) + '🔘' + '▬'.repeat(size - 1 - idx);
}

function truncate(str, max) {
    const s = String(str ?? '');
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

const unixSeconds = (ms) => Math.floor(ms / 1000);

module.exports = { formatNumber, formatDuration, formatClock, progressBar, trackBar, truncate, unixSeconds };
