/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/roblox.js
// Standalone scraper & tracker Roblox: profil user, avatar render + download, presence, friends/followers, groups, games, & gamepasses

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'roblox',
  description: 'Scraper & tracker Roblox: profil user, avatar headshot/fullbody + download, status online, followers, grup, game, & daftar gamepass',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c18984dd6cf0afcfa2cadf2fd33e78ac');
const USERS_BASE = _ORIG.value;
const THUMB_BASE = 'https://thumbnails.roblox.com';
const FRIENDS_BASE = 'https://friends.roblox.com';
const GROUPS_BASE = 'https://groups.roblox.com';
const GAMES_BASE = 'https://games.roblox.com';
const PRESENCE_BASE = 'https://presence.roblox.com';
const APIS_BASE = 'https://apis.roblox.com';
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(USERS_BASE)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'application/json,text/plain,*/*'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

const PRESENCE_MAP = {
  0: 'Offline',
  1: 'Online (Website)',
  2: 'In Game',
  3: 'In Studio',
  4: 'Invisible'
};

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n;
  let i = -1;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(2)} ${units[i]}`;
}

async function safeGet(url, fallback = null) {
  try {
    const { data } = await http.get(url);
    return data;
  } catch {
    return fallback;
  }
}

async function resolveUserId(input) {
  const raw = String(input || '').trim().replace(/^@/, '');
  if (!raw) throw new Error('Username atau User ID Roblox wajib diisi.');
  if (/^\d+$/.test(raw)) return Number(raw);

  const urlMatch = raw.match(/roblox\.com\/users\/(\d+)/i);
  if (urlMatch) return Number(urlMatch[1]);

  const { data } = await http.post(`${USERS_BASE}/v1/usernames/users`, {
    usernames: [raw],
    excludeBannedUsers: false
  });
  const hit = data?.data?.[0];
  if (!hit?.id) throw new Error(`User Roblox "${raw}" tidak ditemukan.`);
  return Number(hit.id);
}

export async function searchUsers(keyword, limit = 10) {
  const q = String(keyword || '').trim();
  if (!q) throw new Error('Kata kunci pencarian user Roblox wajib diisi.');
  const allowedLimits = [10, 25, 50, 100];
  const lim = allowedLimits.find((n) => n >= Number(limit || 10)) || 10;

  const { data } = await http.get(`${USERS_BASE}/v1/users/search`, {
    params: { keyword: q, limit: lim }
  });
  const list = Array.isArray(data?.data) ? data.data.slice(0, Number(limit) || 10) : [];
  return {
    keyword: q,
    total: list.length,
    users: list.map((u) => ({
      id: u.id,
      username: u.name,
      displayName: u.displayName,
      hasVerifiedBadge: Boolean(u.hasVerifiedBadge),
      previousUsernames: Array.isArray(u.previousUsernames) ? u.previousUsernames : [],
      profileUrl: `https://www.roblox.com/users/${u.id}/profile`
    }))
  };
}

export async function getUserAvatars(userId, size = '420x420') {
  const uid = await resolveUserId(userId);
  const [head, bust, full] = await Promise.all([
    safeGet(`${THUMB_BASE}/v1/users/avatar-headshot?userIds=${uid}&size=${encodeURIComponent(size)}&format=Png&isCircular=false`),
    safeGet(`${THUMB_BASE}/v1/users/avatar-bust?userIds=${uid}&size=${encodeURIComponent(size)}&format=Png&isCircular=false`),
    safeGet(`${THUMB_BASE}/v1/users/avatar?userIds=${uid}&size=${encodeURIComponent(size)}&format=Png&isCircular=false`)
  ]);
  return {
    userId: uid,
    size,
    headshot: head?.data?.[0]?.imageUrl || null,
    bust: bust?.data?.[0]?.imageUrl || null,
    fullBody: full?.data?.[0]?.imageUrl || null
  };
}

export async function getUserProfile(userIdOrUsername) {
  const uid = await resolveUserId(userIdOrUsername);

  const [userRes, friendsRes, followersRes, followingRes, groupsRes, avatars, presenceRes] = await Promise.all([
    http.get(`${USERS_BASE}/v1/users/${uid}`).then((r) => r.data),
    safeGet(`${FRIENDS_BASE}/v1/users/${uid}/friends/count`),
    safeGet(`${FRIENDS_BASE}/v1/users/${uid}/followers/count`),
    safeGet(`${FRIENDS_BASE}/v1/users/${uid}/followings/count`),
    safeGet(`${GROUPS_BASE}/v1/users/${uid}/groups/roles`),
    getUserAvatars(uid, '420x420'),
    http
      .post(`${PRESENCE_BASE}/v1/presence/users`, { userIds: [uid] })
      .then((r) => r.data)
      .catch(() => null)
  ]);

  const pres = presenceRes?.userPresences?.[0] || null;
  const groups = Array.isArray(groupsRes?.data)
    ? groupsRes.data.slice(0, 15).map((g) => ({
        groupId: g.group?.id || null,
        name: g.group?.name || '',
        memberCount: Number(g.group?.memberCount) || 0,
        role: g.role?.name || '',
        rank: Number(g.role?.rank) || 0,
        isPrimary: Boolean(g.isPrimaryGroup)
      }))
    : [];

  return {
    id: userRes.id,
    username: userRes.name,
    displayName: userRes.displayName,
    description: userRes.description || '',
    created: userRes.created || null,
    isBanned: Boolean(userRes.isBanned),
    hasVerifiedBadge: Boolean(userRes.hasVerifiedBadge),
    profileUrl: `https://www.roblox.com/users/${userRes.id}/profile`,
    presence: pres
      ? {
          status: PRESENCE_MAP[pres.userPresenceType] || 'Unknown',
          type: pres.userPresenceType,
          lastLocation: pres.lastLocation || '',
          placeId: pres.placeId || null,
          universeId: pres.universeId || null
        }
      : null,
    stats: {
      friends: Number(friendsRes?.count ?? 0),
      followers: Number(followersRes?.count ?? 0),
      following: Number(followingRes?.count ?? 0),
      groups: Array.isArray(groupsRes?.data) ? groupsRes.data.length : 0
    },
    avatars: {
      headshot: avatars.headshot,
      bust: avatars.bust,
      fullBody: avatars.fullBody
    },
    groups
  };
}

export async function getUserGames(userIdOrUsername, limit = 10) {
  const uid = await resolveUserId(userIdOrUsername);
  const allowedLimits = [10, 25, 50];
  const lim = allowedLimits.find((n) => n >= Number(limit || 10)) || 10;

  const { data } = await http.get(`${GAMES_BASE}/v2/users/${uid}/games`, {
    params: { accessFilter: 2, limit: lim, sortOrder: 'Desc' }
  });
  const list = Array.isArray(data?.data) ? data.data.slice(0, Number(limit) || 10) : [];
  return {
    userId: uid,
    total: list.length,
    games: list.map((g) => ({
      universeId: g.id,
      rootPlaceId: g.rootPlace?.id || null,
      name: g.name || '',
      description: g.description || '',
      placeVisits: Number(g.placeVisits) || 0,
      created: g.created || null,
      updated: g.updated || null,
      url: g.rootPlace?.id ? `https://www.roblox.com/games/${g.rootPlace.id}` : null
    }))
  };
}

async function resolveUniverseId(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Universe ID, Place ID, atau URL game Roblox wajib diisi.');

  const placeFromUrl = raw.match(/roblox\.com\/games\/(\d+)/i);
  if (placeFromUrl) {
    const placeId = placeFromUrl[1];
    const { data } = await http.get(`${APIS_BASE}/universes/v1/places/${placeId}/universe`);
    if (!data?.universeId) throw new Error(`Place ID ${placeId} tidak ditemukan.`);
    return Number(data.universeId);
  }

  if (!/^\d+$/.test(raw)) throw new Error('Format Universe ID / Place ID Roblox tidak valid.');
  const num = Number(raw);

  // Cek paralel sebagai Place ID maupun Universe ID agar tidak tertukar saat ID bertabrakan
  const [conv, direct] = await Promise.all([
    safeGet(`${APIS_BASE}/universes/v1/places/${num}/universe`),
    safeGet(`${GAMES_BASE}/v1/games?universeIds=${num}`)
  ]);
  const fromPlace = conv?.universeId ? Number(conv.universeId) : null;
  const directGame = direct?.data?.[0] || null;

  if (fromPlace && directGame && fromPlace !== num) {
    const placeGame = (await safeGet(`${GAMES_BASE}/v1/games?universeIds=${fromPlace}`))?.data?.[0];
    if (placeGame && (Number(placeGame.visits) || 0) >= (Number(directGame.visits) || 0)) {
      return fromPlace;
    }
    return num;
  }
  if (fromPlace) return fromPlace;
  if (directGame) return num;

  throw new Error(`Game Roblox dengan ID ${raw} tidak ditemukan.`);
}

export async function getGameDetail(universeOrPlaceId) {
  const universeId = await resolveUniverseId(universeOrPlaceId);
  const [gameRes, iconRes, votesRes] = await Promise.all([
    http.get(`${GAMES_BASE}/v1/games`, { params: { universeIds: universeId } }).then((r) => r.data),
    safeGet(`${THUMB_BASE}/v1/games/icons?universeIds=${universeId}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`),
    safeGet(`${GAMES_BASE}/v1/games/votes?universeIds=${universeId}`)
  ]);

  const g = gameRes?.data?.[0];
  if (!g) throw new Error(`Detail game universe ${universeId} tidak ditemukan.`);
  const v = votesRes?.data?.[0] || {};
  const up = Number(v.upVotes) || 0;
  const down = Number(v.downVotes) || 0;

  return {
    universeId: g.id,
    rootPlaceId: g.rootPlaceId,
    name: g.name,
    description: g.description || '',
    creator: g.creator
      ? {
          id: g.creator.id,
          name: g.creator.name,
          type: g.creator.type,
          hasVerifiedBadge: Boolean(g.creator.hasVerifiedBadge)
        }
      : null,
    price: g.price ?? 0,
    playing: Number(g.playing) || 0,
    visits: Number(g.visits) || 0,
    maxPlayers: Number(g.maxPlayers) || 0,
    favoritedCount: Number(g.favoritedCount) || 0,
    genre: g.genre_l1 || g.genre || '',
    subGenre: g.genre_l2 || '',
    created: g.created || null,
    updated: g.updated || null,
    votes: {
      upVotes: up,
      downVotes: down,
      likeRatio: up + down > 0 ? Number(((up / (up + down)) * 100).toFixed(2)) : null
    },
    icon: iconRes?.data?.[0]?.imageUrl || null,
    url: `https://www.roblox.com/games/${g.rootPlaceId}`
  };
}

export async function getGamePasses(universeOrPlaceId, limit = 25) {
  const universeId = await resolveUniverseId(universeOrPlaceId);
  const { data } = await http.get(`${APIS_BASE}/game-passes/v1/universes/${universeId}/game-passes`, {
    params: { passView: 'Full', pageSize: Math.min(Math.max(Number(limit) || 25, 1), 100) }
  });
  const list = Array.isArray(data?.gamePasses) ? data.gamePasses : [];
  return {
    universeId,
    total: list.length,
    gamePasses: list.map((gp) => ({
      id: gp.id,
      productId: gp.productId || null,
      name: gp.name || '',
      description: gp.description || '',
      priceRobux: gp.price ?? gp.userBasePriceInRobux ?? null,
      isForSale: Boolean(gp.isForSale),
      url: `https://www.roblox.com/game-pass/${gp.id}`
    }))
  };
}

export async function downloadAvatar(userIdOrUsername, { type = 'headshot', size = '420x420', saveTo } = {}) {
  const avatars = await getUserAvatars(userIdOrUsername, size);
  const key = String(type || 'headshot').toLowerCase();
  const imgUrl =
    key === 'full' || key === 'fullbody'
      ? avatars.fullBody
      : key === 'bust'
        ? avatars.bust
        : avatars.headshot;

  if (!imgUrl) throw new Error(`URL avatar Roblox (${type}) tidak tersedia.`);
  const { data, headers } = await http.get(imgUrl, { responseType: 'arraybuffer' });
  const buffer = Buffer.from(data);
  const filename = `roblox_${avatars.userId}_${key}.png`;

  let savedTo = null;
  if (saveTo) {
    let outPath = path.resolve(saveTo);
    if (fs.existsSync(outPath) && fs.statSync(outPath).isDirectory()) {
      outPath = path.join(outPath, filename);
    } else {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
    }
    fs.writeFileSync(outPath, buffer);
    savedTo = outPath;
  }

  return {
    userId: avatars.userId,
    type: key,
    size,
    url: imgUrl,
    filename,
    contentType: headers['content-type'] || 'image/png',
    sizeBytes: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    savedTo,
    buffer
  };
}

export default {
  meta,
  searchUsers,
  getUserAvatars,
  getUserProfile,
  getUserGames,
  getGameDetail,
  getGamePasses,
  downloadAvatar
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'profile', arg = 'Roblox', extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'search') out = await searchUsers(arg, Number(extra) || 10);
    else if (cmd === 'games') out = await getUserGames(arg, Number(extra) || 10);
    else if (cmd === 'game') out = await getGameDetail(arg);
    else if (cmd === 'passes' || cmd === 'gamepass') out = await getGamePasses(arg, Number(extra) || 25);
    else if (cmd === 'avatar') {
      const res = await downloadAvatar(arg, { type: extra || 'headshot' });
      out = { ...res, buffer: `<Buffer ${res.sizeBytes} bytes>` };
    } else out = await getUserProfile(cmd === 'profile' ? arg : cmd);
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[roblox]', err?.message || err);
    process.exit(1);
  });
}
