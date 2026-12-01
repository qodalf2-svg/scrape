/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/freetogame.js
// Standalone scraper FreeToGame: katalog game gratis PC & Browser, filter genre/platform, pencarian, detail + minimum specs, & random picker

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'freetogame',
  description: 'Scraper database FreeToGame: daftar game gratis PC & Browser, filter kategori/platform, pencarian, detail + minimum system requirements, & random',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d968179acb8c5b4c9d736903839a2b490');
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
    'User-Agent': 'FauzanFreeToGameScraper/1.0',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function mapGame(g) {
  return {
    id: g.id,
    title: g.title,
    genre: g.genre,
    platform: g.platform,
    publisher: g.publisher,
    developer: g.developer,
    releaseDate: g.release_date,
    shortDescription: g.short_description,
    thumbnail: g.thumbnail,
    gameUrl: g.game_url,
    profileUrl: g.freetogame_profile_url
  };
}

export async function getGames({ platform = 'all', category = '', sortBy = 'popularity', limit = 20 } = {}) {
  const params = {};
  if (platform && platform !== 'all') params.platform = platform;
  if (category) params.category = category;
  if (sortBy) params['sort-by'] = sortBy;

  const { data } = await http.get(`${BASE_URL}/api/games`, { params });
  const list = Array.isArray(data) ? data : [];
  const lim = Math.min(Math.max(Number(limit) || 20, 1), 200);
  return {
    platform,
    category: category || 'all',
    sortBy,
    totalAvailable: list.length,
    games: list.slice(0, lim).map(mapGame)
  };
}

export async function searchGames(query, { platform = 'all', limit = 20 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) throw new Error('Kata kunci pencarian FreeToGame wajib diisi.');
  const params = platform && platform !== 'all' ? { platform } : {};
  const { data } = await http.get(`${BASE_URL}/api/games`, { params });
  const list = (Array.isArray(data) ? data : []).filter(
    (g) =>
      String(g.title || '').toLowerCase().includes(q) ||
      String(g.genre || '').toLowerCase().includes(q) ||
      String(g.publisher || '').toLowerCase().includes(q) ||
      String(g.short_description || '').toLowerCase().includes(q)
  );
  const lim = Math.min(Math.max(Number(limit) || 20, 1), 100);
  return {
    query,
    totalMatching: list.length,
    games: list.slice(0, lim).map(mapGame)
  };
}

export async function getGameDetail(id) {
  const gid = String(id || '').replace(/\D/g, '');
  if (!gid) throw new Error('ID game FreeToGame wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/api/game`, { params: { id: gid } });
  if (!data?.id) throw new Error(`Game FreeToGame ID ${gid} tidak ditemukan.`);

  const reqs = data.minimum_system_requirements || null;
  return {
    id: data.id,
    title: data.title,
    status: data.status,
    genre: data.genre,
    platform: data.platform,
    publisher: data.publisher,
    developer: data.developer,
    releaseDate: data.release_date,
    shortDescription: data.short_description,
    description: data.description,
    thumbnail: data.thumbnail,
    gameUrl: data.game_url,
    profileUrl: data.freetogame_profile_url,
    minimumRequirements: reqs
      ? {
          os: reqs.os,
          processor: reqs.processor,
          memory: reqs.memory,
          graphics: reqs.graphics,
          storage: reqs.storage
        }
      : null,
    screenshots: Array.isArray(data.screenshots) ? data.screenshots.map((s) => s.image) : []
  };
}

export async function getRandomGame({ platform = 'all', category = '' } = {}) {
  const { games } = await getGames({ platform, category, sortBy: 'popularity', limit: 200 });
  if (!games.length) throw new Error('Tidak ada game ditemukan untuk filter tersebut.');
  const pick = games[Math.floor(Math.random() * games.length)];
  return getGameDetail(pick.id);
}

export default {
  meta,
  getGames,
  searchGames,
  getGameDetail,
  getRandomGame
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'list', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'search') out = await searchGames(arg || 'shooter', { limit: Number(extra) || 10 });
    else if (cmd === 'detail') out = await getGameDetail(arg || '540');
    else if (cmd === 'random') out = await getRandomGame({ platform: arg || 'all', category: extra || '' });
    else out = await getGames({ platform: arg || 'pc', category: extra || '', limit: 10 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[freetogame]', err?.message || err);
    process.exit(1);
  });
}
