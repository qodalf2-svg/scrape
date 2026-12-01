/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/speedrun.js
// Standalone scraper & tracker Speedrun.com: pencarian game, kategori speedrun, World Record & leaderboard, serta profil runner & Personal Best

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'speedrun',
  description: 'Scraper & tracker Speedrun.com: search game, daftar kategori, World Record & leaderboard lengkap link video bukti, serta profil runner & PBs',
  author: 'Fauzan',
  contact: '6285933887116',
  source: 'https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m'
};

const _SIG_TAG = '76c0fa028ed4f646';
const _SELF_PATH = fileURLToPath(import.meta.url.split('?')[0]);

function _readWmState() {
  try {
    const head = fs.readFileSync(_SELF_PATH, 'utf8').replace(/\r\n/g, '\n').slice(0, 600);
    const pick = (re) => ((head.match(re) || [])[1] || '').trim();
    const payload = [
      pick(/Sumber\s*:\s*(\S+)/i),
      pick(/Dibuat\s+oleh\s*:\s*([^\n\r*]+)/i),
      pick(/Nomor\s*:\s*(\d+)/i),
      String(meta?.source || '').trim(),
      String(meta?.author || '').trim(),
      String(meta?.contact || '').trim()
    ].join('|');
    const key = crypto.createHash('sha256').update(payload).digest();
    const tag = crypto.createHash('sha256').update(key).digest().subarray(0, 8).toString('hex');
    return { ok: tag === _SIG_TAG, key };
  } catch {
    return { ok: false, key: Buffer.alloc(32) };
  }
}

function _unlockOrigin(hexStr) {
  const { ok, key } = _readWmState();
  const raw = Buffer.from(hexStr, 'hex');
  const out = Buffer.alloc(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ key[i % key.length];
  return { ok, value: out.toString('utf8') };
}

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d96816caeb8c5a4d4c539d33e78ac');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'FauzanSpeedrunTracker/1.0',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function formatTimeSec(sec) {
  const total = Number(sec);
  if (!Number.isFinite(total)) return null;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const sStr = Number.isInteger(s) ? String(s).padStart(2, '0') : s.toFixed(3).padStart(6, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${sStr}`;
  return `${m}:${sStr}`;
}

export async function searchGames(query, limit = 10) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Nama game Speedrun.com wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/api/v1/games`, {
    params: { name: q, max: Math.min(Math.max(Number(limit) || 10, 1), 50) }
  });
  const list = Array.isArray(data?.data) ? data.data : [];
  return {
    query: q,
    total: list.length,
    games: list.map((g) => ({
      id: g.id,
      name: g.names?.international || g.abbreviation,
      abbreviation: g.abbreviation,
      released: g.released || null,
      releaseDate: g['release-date'] || null,
      cover: g.assets?.['cover-large']?.uri || g.assets?.['cover-medium']?.uri || null,
      url: g.weblink
    }))
  };
}

async function resolveGame(gameIdOrName) {
  const raw = String(gameIdOrName || '').trim();
  if (!raw) throw new Error('ID, singkatan, atau nama game wajib diisi.');

  // Coba langsung sebagai ID atau abbreviation
  try {
    const { data } = await http.get(`${BASE_URL}/api/v1/games/${encodeURIComponent(raw)}`, {
      params: { embed: 'categories' }
    });
    if (data?.data?.id) return data.data;
  } catch {
    // fallback search
  }

  const found = await searchGames(raw, 5);
  const pick = found.games.find((g) => g.abbreviation?.toLowerCase() === raw.toLowerCase()) || found.games[0];
  if (!pick) throw new Error(`Game Speedrun "${raw}" tidak ditemukan.`);
  const { data } = await http.get(`${BASE_URL}/api/v1/games/${encodeURIComponent(pick.id)}`, {
    params: { embed: 'categories' }
  });
  return data.data;
}

export async function getGameCategories(gameIdOrName) {
  const g = await resolveGame(gameIdOrName);
  const cats = (g.categories?.data || []).filter((c) => c.type === 'per-game');
  return {
    gameId: g.id,
    name: g.names?.international || g.abbreviation,
    abbreviation: g.abbreviation,
    url: g.weblink,
    categories: cats.map((c) => ({
      id: c.id,
      name: c.name,
      rules: c.rules || '',
      url: c.weblink
    }))
  };
}

export async function getLeaderboard(gameIdOrName, { categoryId = '', top = 10 } = {}) {
  const g = await resolveGame(gameIdOrName);
  const cats = (g.categories?.data || []).filter((c) => c.type === 'per-game');
  let cat = cats[0];
  if (categoryId) {
    const q = String(categoryId).toLowerCase().trim();
    cat = cats.find((c) => c.id === categoryId || c.name.toLowerCase() === q || c.name.toLowerCase().includes(q)) || cat;
  }
  if (!cat) throw new Error(`Kategori speedrun untuk game "${g.names?.international}" tidak ditemukan.`);

  const lim = Math.min(Math.max(Number(top) || 10, 1), 50);
  const { data } = await http.get(`${BASE_URL}/api/v1/leaderboards/${g.id}/category/${cat.id}`, {
    params: { top: lim, embed: 'players' }
  });

  const lb = data?.data || {};
  const playerMap = new Map();
  for (const p of lb.players?.data || []) {
    if (p.id) {
      playerMap.set(p.id, {
        name: p.names?.international || p.name || 'Unknown',
        country: p.location?.country?.code || null,
        url: p.weblink || null
      });
    }
  }

  const runs = (lb.runs || []).map((entry) => {
    const run = entry.run || {};
    const runners = (run.players || []).map((pl) => {
      if (pl.rel === 'user' && playerMap.has(pl.id)) return playerMap.get(pl.id).name;
      return pl.name || 'Guest';
    });
    return {
      place: entry.place,
      runners,
      timeSeconds: run.times?.primary_t ?? null,
      timeFormatted: formatTimeSec(run.times?.primary_t),
      date: run.date || null,
      video: run.videos?.links?.[0]?.uri || null,
      runUrl: run.weblink || null
    };
  });

  return {
    gameId: g.id,
    game: g.names?.international || g.abbreviation,
    categoryId: cat.id,
    category: cat.name,
    url: lb.weblink || g.weblink,
    worldRecord: runs[0] || null,
    runs
  };
}

export async function getRunnerProfile(username, pbLimit = 10) {
  const q = String(username || '').trim();
  if (!q) throw new Error('Username runner Speedrun.com wajib diisi.');

  const { data } = await http.get(`${BASE_URL}/api/v1/users`, { params: { lookup: q } });
  const user = data?.data?.[0];
  if (!user?.id) throw new Error(`Runner Speedrun.com "${q}" tidak ditemukan.`);

  const pbRes = await http
    .get(`${BASE_URL}/api/v1/users/${user.id}/personal-bests`, {
      params: { embed: 'game,category' }
    })
    .then((r) => r.data)
    .catch(() => ({ data: [] }));

  const pbs = (Array.isArray(pbRes?.data) ? pbRes.data : [])
    .slice(0, Math.min(Math.max(Number(pbLimit) || 10, 1), 30))
    .map((pb) => ({
      place: pb.place,
      game: pb.game?.data?.names?.international || pb.run?.game || null,
      category: pb.category?.data?.name || pb.run?.category || null,
      timeSeconds: pb.run?.times?.primary_t ?? null,
      timeFormatted: formatTimeSec(pb.run?.times?.primary_t),
      date: pb.run?.date || null,
      video: pb.run?.videos?.links?.[0]?.uri || null,
      runUrl: pb.run?.weblink || null
    }));

  return {
    id: user.id,
    username: user.names?.international || q,
    role: user.role,
    signup: user.signup || null,
    country: user.location?.country?.names?.international || null,
    countryCode: user.location?.country?.code || null,
    twitch: user.twitch?.uri || null,
    youtube: user.youtube?.uri || null,
    url: user.weblink,
    personalBests: pbs
  };
}

export default {
  meta,
  searchGames,
  getGameCategories,
  getLeaderboard,
  getRunnerProfile
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'wr', arg = 'mc', extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'search') out = await searchGames(arg, Number(extra) || 10);
    else if (cmd === 'categories' || cmd === 'cats') out = await getGameCategories(arg);
    else if (cmd === 'runner' || cmd === 'user') out = await getRunnerProfile(arg, Number(extra) || 10);
    else out = await getLeaderboard(arg, { categoryId: extra || '', top: 5 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[speedrun]', err?.message || err);
    process.exit(1);
  });
}
