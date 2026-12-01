/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/chess.js
// Standalone scraper & tracker Catur (Chess.com & Lichess): profil pemain, rating Rapid/Blitz/Bullet, world leaderboards, & daily puzzle

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'chess',
  description: 'Scraper & tracker Chess.com + Lichess: profil pemain, rating Rapid/Blitz/Bullet/Daily, leaderboard top dunia, & daily chess puzzle (FEN/PGN)',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a88817cb6b8d3b388d33890');
const CHESSCOM_BASE = _ORIG.value;
const LICHESS_BASE = 'https://lichess.org';
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(CHESSCOM_BASE)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'FauzanChessTracker/1.0 (contact: https://wa.me/6285933887116)',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function parseModeStats(obj) {
  if (!obj) return null;
  const rec = obj.record || {};
  return {
    rating: obj.last?.rating ?? null,
    best: obj.best?.rating ?? null,
    win: Number(rec.win) || 0,
    loss: Number(rec.loss) || 0,
    draw: Number(rec.draw) || 0
  };
}

export async function getChessComPlayer(username) {
  const u = String(username || '').trim().toLowerCase();
  if (!u) throw new Error('Username Chess.com wajib diisi.');

  let prof;
  try {
    const res = await http.get(`${CHESSCOM_BASE}/pub/player/${encodeURIComponent(u)}`);
    prof = res.data;
  } catch (err) {
    if (err?.response?.status === 404) throw new Error(`Pemain Chess.com "${username}" tidak ditemukan.`);
    throw err;
  }

  const stats = await http
    .get(`${CHESSCOM_BASE}/pub/player/${encodeURIComponent(u)}/stats`)
    .then((r) => r.data)
    .catch(() => ({}));

  return {
    platform: 'chess.com',
    username: prof.username,
    name: prof.name || null,
    title: prof.title || null,
    status: prof.status || null,
    verified: Boolean(prof.verified),
    isStreamer: Boolean(prof.is_streamer),
    followers: Number(prof.followers) || 0,
    countryCode: prof.country ? String(prof.country).split('/').pop() : null,
    joined: prof.joined ? new Date(prof.joined * 1000).toISOString() : null,
    lastOnline: prof.last_online ? new Date(prof.last_online * 1000).toISOString() : null,
    avatar: prof.avatar || null,
    url: prof.url || `https://www.chess.com/member/${prof.username}`,
    ratings: {
      rapid: parseModeStats(stats.chess_rapid),
      blitz: parseModeStats(stats.chess_blitz),
      bullet: parseModeStats(stats.chess_bullet),
      daily: parseModeStats(stats.chess_daily),
      tacticsHighest: stats.tactics?.highest?.rating ?? null,
      puzzleRushBest: stats.puzzle_rush?.best?.score ?? null
    }
  };
}

export async function getChessComLeaderboards(category = 'live_blitz', limit = 15) {
  const { data } = await http.get(`${CHESSCOM_BASE}/pub/leaderboards`);
  const alias = {
    blitz: 'live_blitz',
    rapid: 'live_rapid',
    bullet: 'live_bullet',
    daily: 'daily',
    tactics: 'tactics'
  };
  const key = alias[String(category || '').toLowerCase()] || category;
  const list = Array.isArray(data?.[key]) ? data[key] : [];
  if (!list.length) {
    throw new Error(`Kategori leaderboard "${category}" tidak tersedia. Pilihan: ${Object.keys(data || {}).join(', ')}`);
  }

  const lim = Math.min(Math.max(Number(limit) || 15, 1), 50);
  return {
    platform: 'chess.com',
    category: key,
    total: Math.min(list.length, lim),
    players: list.slice(0, lim).map((p) => ({
      rank: p.rank,
      username: p.username,
      name: p.name || null,
      title: p.title || null,
      score: p.score,
      countryCode: p.country ? String(p.country).split('/').pop() : null,
      avatar: p.avatar || null,
      url: p.url
    }))
  };
}

export async function getDailyPuzzle() {
  const { data } = await http.get(`${CHESSCOM_BASE}/pub/puzzle`);
  return {
    platform: 'chess.com',
    title: data.title || '',
    publishTime: data.publish_time ? new Date(data.publish_time * 1000).toISOString() : null,
    fen: data.fen || '',
    pgn: data.pgn || '',
    image: data.image || null,
    url: data.url || null
  };
}

export async function getLichessPlayer(username) {
  const u = String(username || '').trim();
  if (!u) throw new Error('Username Lichess wajib diisi.');

  let d;
  try {
    const res = await http.get(`${LICHESS_BASE}/api/user/${encodeURIComponent(u)}`);
    d = res.data;
  } catch (err) {
    if (err?.response?.status === 404) throw new Error(`Pemain Lichess "${username}" tidak ditemukan.`);
    throw err;
  }

  const perf = (k) =>
    d.perfs?.[k]
      ? {
          rating: d.perfs[k].rating,
          games: d.perfs[k].games,
          prog: d.perfs[k].prog ?? 0,
          provisional: Boolean(d.perfs[k].prov)
        }
      : null;

  return {
    platform: 'lichess',
    id: d.id,
    username: d.username,
    title: d.title || null,
    verified: Boolean(d.verified),
    bio: d.profile?.bio || '',
    country: d.profile?.flag || d.profile?.country || null,
    createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : null,
    seenAt: d.seenAt ? new Date(d.seenAt).toISOString() : null,
    playTimeHours: d.playTime?.total ? Number((d.playTime.total / 3600).toFixed(1)) : 0,
    totalGames: d.count?.all ?? 0,
    win: d.count?.win ?? 0,
    loss: d.count?.loss ?? 0,
    draw: d.count?.draw ?? 0,
    url: d.url || `${LICHESS_BASE}/@/${d.username}`,
    ratings: {
      bullet: perf('bullet'),
      blitz: perf('blitz'),
      rapid: perf('rapid'),
      classical: perf('classical'),
      puzzle: perf('puzzle')
    }
  };
}

export async function getLichessLeaderboard(perfType = 'blitz', limit = 15) {
  const mode = String(perfType || 'blitz').toLowerCase();
  const nb = Math.min(Math.max(Number(limit) || 15, 1), 50);
  const { data } = await http.get(`${LICHESS_BASE}/api/player/top/${nb}/${encodeURIComponent(mode)}`);
  const users = Array.isArray(data?.users) ? data.users : [];
  return {
    platform: 'lichess',
    category: mode,
    total: users.length,
    players: users.map((u, idx) => ({
      rank: idx + 1,
      username: u.username,
      title: u.title || null,
      rating: u.perfs?.[mode]?.rating ?? null,
      progress: u.perfs?.[mode]?.progress ?? 0,
      online: Boolean(u.online),
      url: `${LICHESS_BASE}/@/${u.username}`
    }))
  };
}

export default {
  meta,
  getChessComPlayer,
  getChessComLeaderboards,
  getDailyPuzzle,
  getLichessPlayer,
  getLichessLeaderboard
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'chesscom', arg = 'magnuscarlsen', extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'puzzle') out = await getDailyPuzzle();
    else if (cmd === 'top' || cmd === 'leaderboard') out = await getChessComLeaderboards(arg || 'blitz', Number(extra) || 10);
    else if (cmd === 'lichess') out = await getLichessPlayer(arg || 'DrNykterstein');
    else if (cmd === 'lichess-top') out = await getLichessLeaderboard(arg || 'blitz', Number(extra) || 10);
    else out = await getChessComPlayer(cmd === 'chesscom' ? arg : cmd);
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[chess]', err?.message || err);
    process.exit(1);
  });
}
