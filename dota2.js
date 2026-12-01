/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/dota2.js
// Standalone scraper & tracker Dota 2 (OpenDota): meta hero stats (pro & Immortal WR), pro matches terbaru, profil player, & scoreboard match

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'dota2',
  description: 'Scraper & tracker Dota 2 (OpenDota): meta hero winrate/pickrate pro & Immortal, pro matches terbaru, pencarian & profil player, serta detail match',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a888170aeb8cea4c9c436d33e78ac');
const BASE_URL = _ORIG.value;
const CDN_BASE = 'https://cdn.cloudflare.steamstatic.com';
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
    'User-Agent': 'FauzanDota2Tracker/1.0',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

const ATTR_MAP = { str: 'Strength', agi: 'Agility', int: 'Intelligence', all: 'Universal' };

function decodeRankTier(rankTier) {
  const n = Number(rankTier);
  if (!n) return 'Unranked';
  const medals = ['', 'Herald', 'Guardian', 'Crusader', 'Archon', 'Legend', 'Ancient', 'Divine', 'Immortal'];
  const tier = Math.floor(n / 10);
  const star = n % 10;
  if (tier >= 8) return 'Immortal';
  return `${medals[tier] || 'Unknown'}${star ? ` ${star}` : ''}`;
}

function formatDuration(sec) {
  const s = Number(sec) || 0;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export async function getHeroStats({ attr = '', role = '', search = '', sortBy = 'pro_pick', limit = 20 } = {}) {
  const { data } = await http.get(`${BASE_URL}/api/heroStats`);
  let list = Array.isArray(data) ? data : [];

  if (attr) {
    const a = String(attr).toLowerCase().trim();
    list = list.filter((h) => String(h.primary_attr || '').toLowerCase() === a || (ATTR_MAP[h.primary_attr] || '').toLowerCase().includes(a));
  }
  if (role) {
    const r = String(role).toLowerCase().trim();
    list = list.filter((h) => (h.roles || []).some((x) => x.toLowerCase().includes(r)));
  }
  if (search) {
    const q = String(search).toLowerCase().trim();
    list = list.filter((h) => String(h.localized_name || '').toLowerCase().includes(q));
  }

  const mapped = list.map((h) => {
    const proPick = Number(h.pro_pick) || 0;
    const proWin = Number(h.pro_win) || 0;
    const immPick = Number(h['8_pick']) || 0;
    const immWin = Number(h['8_win']) || 0;
    return {
      id: h.id,
      name: h.localized_name,
      primaryAttr: ATTR_MAP[h.primary_attr] || h.primary_attr,
      attackType: h.attack_type,
      roles: h.roles || [],
      proPick,
      proBan: Number(h.pro_ban) || 0,
      proWinRate: proPick > 0 ? Number(((proWin / proPick) * 100).toFixed(2)) : 0,
      immortalPick: immPick,
      immortalWinRate: immPick > 0 ? Number(((immWin / immPick) * 100).toFixed(2)) : 0,
      moveSpeed: h.move_speed,
      image: h.img ? `${CDN_BASE}${h.img}` : null,
      icon: h.icon ? `${CDN_BASE}${h.icon}` : null
    };
  });

  if (sortBy === 'immortal_wr' || sortBy === 'winrate') {
    mapped.sort((a, b) => b.immortalWinRate - a.immortalWinRate);
  } else if (sortBy === 'pro_ban' || sortBy === 'ban') {
    mapped.sort((a, b) => b.proBan - a.proBan);
  } else if (sortBy === 'pro_wr') {
    mapped.sort((a, b) => b.proWinRate - a.proWinRate);
  } else {
    mapped.sort((a, b) => b.proPick - a.proPick);
  }

  const lim = Math.min(Math.max(Number(limit) || 20, 1), 150);
  return {
    sortBy,
    totalMatching: mapped.length,
    heroes: mapped.slice(0, lim)
  };
}

export async function getProMatches(limit = 15) {
  const { data } = await http.get(`${BASE_URL}/api/proMatches`);
  const list = Array.isArray(data) ? data.slice(0, Math.min(Math.max(Number(limit) || 15, 1), 100)) : [];
  return {
    total: list.length,
    matches: list.map((m) => ({
      matchId: m.match_id,
      league: m.league_name || '',
      radiant: m.radiant_name || 'Radiant',
      dire: m.dire_name || 'Dire',
      score: `${m.radiant_score ?? 0} - ${m.dire_score ?? 0}`,
      winner: m.radiant_win ? (m.radiant_name || 'Radiant') : (m.dire_name || 'Dire'),
      duration: formatDuration(m.duration),
      startTime: m.start_time ? new Date(m.start_time * 1000).toISOString() : null,
      url: `https://www.opendota.com/matches/${m.match_id}`
    }))
  };
}

export async function searchPlayers(query, limit = 10) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Nama player Dota 2 wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/api/search`, { params: { q } });
  const list = Array.isArray(data) ? data.slice(0, Math.min(Math.max(Number(limit) || 10, 1), 50)) : [];
  return {
    query: q,
    total: list.length,
    players: list.map((p) => ({
      accountId: p.account_id,
      personaName: p.personaname,
      avatar: p.avatarfull || null,
      lastMatchTime: p.last_match_time || null,
      profileUrl: `https://www.opendota.com/players/${p.account_id}`
    }))
  };
}

export async function getPlayerProfile(accountId) {
  const id = String(accountId || '').replace(/\D/g, '');
  if (!id) throw new Error('Account ID Dota 2 wajib diisi (contoh: 70388657 untuk Dendi).');

  const [profRes, wlRes, recentRes] = await Promise.all([
    http.get(`${BASE_URL}/api/players/${id}`).then((r) => r.data),
    http.get(`${BASE_URL}/api/players/${id}/wl`).then((r) => r.data).catch(() => ({ win: 0, lose: 0 })),
    http.get(`${BASE_URL}/api/players/${id}/recentMatches`).then((r) => r.data).catch(() => [])
  ]);

  if (!profRes?.profile?.account_id) throw new Error(`Player Dota 2 Account ID ${id} tidak ditemukan.`);
  const p = profRes.profile;
  const win = Number(wlRes?.win) || 0;
  const lose = Number(wlRes?.lose) || 0;
  const total = win + lose;

  return {
    accountId: p.account_id,
    personaName: p.personaname || '',
    name: p.name || null,
    countryCode: p.loccountrycode || null,
    isPlus: Boolean(p.plus),
    rankTier: profRes.rank_tier || null,
    rankName: decodeRankTier(profRes.rank_tier),
    leaderboardRank: profRes.leaderboard_rank || null,
    avatar: p.avatarfull || null,
    steamProfile: p.profileurl || null,
    openDotaUrl: `https://www.opendota.com/players/${p.account_id}`,
    stats: {
      win,
      lose,
      totalMatches: total,
      winRate: total > 0 ? Number(((win / total) * 100).toFixed(2)) : 0
    },
    recentMatches: (Array.isArray(recentRes) ? recentRes : []).slice(0, 5).map((m) => {
      const isRadiant = Number(m.player_slot) < 128;
      const won = isRadiant ? Boolean(m.radiant_win) : !m.radiant_win;
      return {
        matchId: m.match_id,
        heroId: m.hero_id,
        result: won ? 'WIN' : 'LOSS',
        kda: `${m.kills}/${m.deaths}/${m.assists}`,
        gpm: m.gold_per_min,
        xpm: m.xp_per_min,
        duration: formatDuration(m.duration)
      };
    })
  };
}

export async function getMatchDetail(matchId) {
  const id = String(matchId || '').replace(/\D/g, '');
  if (!id) throw new Error('Match ID Dota 2 wajib diisi.');

  const { data } = await http.get(`${BASE_URL}/api/matches/${id}`);
  if (!data?.match_id) throw new Error(`Match Dota 2 ${id} tidak ditemukan.`);

  const mapPlayer = (p) => ({
    slot: p.player_slot,
    team: Number(p.player_slot) < 128 ? 'Radiant' : 'Dire',
    accountId: p.account_id || null,
    name: p.personaname || p.name || 'Anonymous',
    heroId: p.hero_id,
    level: p.level,
    kda: `${p.kills}/${p.deaths}/${p.assists}`,
    lastHits: p.last_hits,
    denies: p.denies,
    gpm: p.gold_per_min,
    xpm: p.xp_per_min,
    heroDamage: p.hero_damage,
    netWorth: p.net_worth
  });

  return {
    matchId: data.match_id,
    winner: data.radiant_win ? 'Radiant' : 'Dire',
    radiantScore: data.radiant_score,
    direScore: data.dire_score,
    duration: formatDuration(data.duration),
    startTime: data.start_time ? new Date(data.start_time * 1000).toISOString() : null,
    players: (data.players || []).map(mapPlayer),
    url: `https://www.opendota.com/matches/${data.match_id}`
  };
}

export default {
  meta,
  getHeroStats,
  getProMatches,
  searchPlayers,
  getPlayerProfile,
  getMatchDetail
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'heroes', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'pro' || cmd === 'matches') out = await getProMatches(Number(arg) || 10);
    else if (cmd === 'search') out = await searchPlayers(arg || 'Dendi', Number(extra) || 10);
    else if (cmd === 'player') out = await getPlayerProfile(arg || '70388657');
    else if (cmd === 'match') out = await getMatchDetail(arg);
    else out = await getHeroStats({ sortBy: arg || 'pro_pick', limit: Number(extra) || 15 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[dota2]', err?.message || err);
    process.exit(1);
  });
}
