// 設定とランキングをこの端末のブラウザに保存する
import { MODES } from '../game/engine.js';

const SETTINGS_KEY = 'tsumiki-settings-v1';
const RANK_KEY = 'tsumiki-rank-v1';

export const DEFAULT_SETTINGS = { sound: true, ghost: true, vibrate: true };

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 保存できない環境(プライベートモードなど)では何もしない */
  }
}

export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) });
export const saveSettings = (s) => write(SETTINGS_KEY, s);

export function loadRanks() {
  const r = read(RANK_KEY, {});
  // 旧HTML版のベストスコアをマラソンの記録として引き継ぐ
  if (!r.marathon) {
    let old = 0;
    try { old = Number(localStorage.getItem('tsumiki-best')) || 0; } catch { /* なし */ }
    r.marathon = old > 0 ? [{ score: old, lines: 0, time: 0, date: '' }] : [];
  }
  for (const m of Object.keys(MODES)) if (!Array.isArray(r[m])) r[m] = [];
  return r;
}

const better = (mode) => (a, b) => (MODES[mode].rank === 'time' ? a.time - b.time : b.score - a.score);

// 記録を追加し、何位に入ったか(入らなければ -1)を返す
export function addRecord(mode, rec) {
  const ranks = loadRanks();
  const list = [...ranks[mode], rec].sort(better(mode)).slice(0, 5);
  ranks[mode] = list;
  write(RANK_KEY, ranks);
  return { ranks, place: list.indexOf(rec) };
}

export function formatTime(ms) {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const sec = (s % 60).toFixed(1).padStart(4, '0');
  return `${m}:${sec}`;
}
