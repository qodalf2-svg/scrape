/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/enka.js
// Standalone scraper Enka.Network: cek profil & character showcase Genshin Impact, Honkai: Star Rail (HSR), & Zenless Zone Zero (ZZZ)

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'enka',
  description: 'Scraper showcase Enka.Network: profil, AR/TL, Spiral Abyss, achievements, & karakter showcase Genshin Impact, Honkai: Star Rail, & ZZZ',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d1948ace31b0b8d4b7c9c23c');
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
    'User-Agent': 'FauzanEnkaTracker/1.0 (https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m)',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function detectGenshinRegion(uid) {
  const s = String(uid || '').trim();
  const first = s[0];
  if (first === '1' || first === '2' || first === '3') return 'CN (Celestia)';
  if (first === '5') return 'CN (Irminsul)';
  if (first === '6') return 'America';
  if (first === '7') return 'Europe';
  if (first === '8') return 'Asia';
  if (first === '9') return 'TW/HK/MO';
  return 'Unknown';
}

function detectHsrRegion(uid) {
  const s = String(uid || '').trim();
  const first = s[0];
  if (first === '1' || first === '2' || first === '5') return 'CN';
  if (first === '6') return 'America';
  if (first === '7') return 'Europe';
  if (first === '8') return 'Asia';
  if (first === '9') return 'TW/HK/MO';
  return 'Unknown';
}

function parseUid(uid) {
  const clean = String(uid || '').replace(/\D/g, '');
  if (clean.length < 8 || clean.length > 12) {
    throw new Error('Format UID tidak valid (harus 8-12 digit angka).');
  }
  return clean;
}

function mapGenshinAvatar(av) {
  const fp = av.fightPropMap || {};
  const pm = av.propMap || {};
  const weapon = (av.equipList || []).find((e) => e.flat?.itemType === 'ITEM_WEAPON');
  const artifacts = (av.equipList || []).filter((e) => e.flat?.itemType === 'ITEM_RELIQUARY');

  return {
    avatarId: av.avatarId,
    level: Number(pm['4001']?.val || 0),
    ascension: Number(pm['1002']?.val || 0),
    constellation: Array.isArray(av.talentIdList) ? av.talentIdList.length : 0,
    friendship: av.fetterInfo?.expLevel ?? null,
    stats: {
      maxHp: Math.round(Number(fp['2000'] || 0)),
      atk: Math.round(Number(fp['2001'] || 0)),
      def: Math.round(Number(fp['2002'] || 0)),
      elementalMastery: Math.round(Number(fp['28'] || 0)),
      critRate: Number(((Number(fp['20'] || 0)) * 100).toFixed(1)),
      critDmg: Number(((Number(fp['22'] || 0)) * 100).toFixed(1)),
      energyRecharge: Number(((Number(fp['23'] || 0)) * 100).toFixed(1))
    },
    weapon: weapon
      ? {
          itemId: weapon.itemId,
          level: weapon.weapon?.level ?? null,
          ascension: weapon.weapon?.promoteLevel ?? 0,
          refinement: weapon.weapon?.affixMap ? Object.values(weapon.weapon.affixMap)[0] + 1 : 1,
          rankLevel: weapon.flat?.rankLevel ?? null,
          icon: weapon.flat?.icon ? `${BASE_URL}/ui/${weapon.flat.icon}.png` : null
        }
      : null,
    artifactCount: artifacts.length,
    skillLevels: av.skillLevelMap ? Object.values(av.skillLevelMap) : []
  };
}

export async function getGenshinProfile(uid, { infoOnly = false } = {}) {
  const cleanUid = parseUid(uid);
  const url = `${BASE_URL}/api/uid/${cleanUid}/${infoOnly ? '?info' : ''}`;
  let data;
  try {
    const res = await http.get(url);
    data = res.data;
  } catch (err) {
    const st = err?.response?.status;
    if (st === 404) throw new Error(`UID Genshin Impact ${cleanUid} tidak ditemukan.`);
    if (st === 424) throw new Error('Server game sedang maintenance atau Enka.Network sedang update.');
    if (st === 429) throw new Error('Rate limit Enka.Network tercapai, coba lagi beberapa saat.');
    throw err;
  }

  const p = data?.playerInfo || {};
  const avatars = Array.isArray(data?.avatarInfoList) ? data.avatarInfoList.map(mapGenshinAvatar) : [];

  return {
    game: 'genshin',
    uid: cleanUid,
    region: detectGenshinRegion(cleanUid),
    nickname: p.nickname || '',
    adventureRank: Number(p.level) || 0,
    worldLevel: Number(p.worldLevel) || 0,
    signature: p.signature || '',
    achievements: Number(p.finishAchievementNum) || 0,
    spiralAbyss: p.towerFloorIndex ? `${p.towerFloorIndex}-${p.towerLevelIndex || 0}` : null,
    abyssStars: p.towerStarIndex ?? null,
    imaginariumTheater: p.theaterActIndex ? `Act ${p.theaterActIndex}` : null,
    nameCardId: p.nameCardId || null,
    showcaseCount: Array.isArray(p.showAvatarInfoList) ? p.showAvatarInfoList.length : avatars.length,
    showcasePreview: Array.isArray(p.showAvatarInfoList)
      ? p.showAvatarInfoList.map((a) => ({ avatarId: a.avatarId, level: a.level, energyType: a.energyType }))
      : [],
    characters: avatars,
    ttlSeconds: Number(data?.ttl) || 60,
    enkaUrl: `${BASE_URL}/u/${cleanUid}/`
  };
}

export async function getHsrProfile(uid, { infoOnly = false } = {}) {
  const cleanUid = parseUid(uid);
  const url = `${BASE_URL}/api/hsr/uid/${cleanUid}/${infoOnly ? '?info' : ''}`;
  let data;
  try {
    const res = await http.get(url);
    data = res.data;
  } catch (err) {
    const st = err?.response?.status;
    if (st === 404) throw new Error(`UID Honkai: Star Rail ${cleanUid} tidak ditemukan.`);
    if (st === 424) throw new Error('Server HSR sedang maintenance atau Enka.Network sedang update.');
    if (st === 429) throw new Error('Rate limit Enka.Network tercapai, coba lagi beberapa saat.');
    throw err;
  }

  const d = data?.detailInfo || {};
  const rec = d.recordInfo || {};
  const avatars = Array.isArray(d.avatarDetailList)
    ? d.avatarDetailList.map((a) => ({
        avatarId: a.avatarId,
        level: Number(a.level) || 0,
        promotion: Number(a.promotion) || 0,
        eidolon: Number(a.rank) || 0,
        lightCone: a.equipment
          ? {
              tid: a.equipment.tid,
              level: Number(a.equipment.level) || 0,
              promotion: Number(a.equipment.promotion) || 0,
              superimpose: Number(a.equipment.rank) || 1
            }
          : null,
        relicCount: Array.isArray(a.relicList) ? a.relicList.length : 0,
        traceCount: Array.isArray(a.skillTreeList) ? a.skillTreeList.length : 0
      }))
    : [];

  return {
    game: 'hsr',
    uid: cleanUid,
    region: detectHsrRegion(cleanUid),
    nickname: d.nickname || '',
    trailblazeLevel: Number(d.level) || 0,
    equilibriumLevel: Number(d.worldLevel) || 0,
    signature: d.signature || '',
    platform: d.platform || null,
    friendCount: Number(d.friendCount) || 0,
    achievements: Number(rec.achievementCount) || 0,
    characterCount: Number(rec.avatarCount) || 0,
    lightConeCount: Number(rec.equipmentCount) || 0,
    simulatedUniverseMax: rec.maxRogueChallengeScore ?? null,
    characters: avatars,
    ttlSeconds: Number(data?.ttl) || 60,
    enkaUrl: `${BASE_URL}/hsr/${cleanUid}/`
  };
}

export async function getZzzProfile(uid, { infoOnly = false } = {}) {
  const cleanUid = parseUid(uid);
  const url = `${BASE_URL}/api/zzz/uid/${cleanUid}/${infoOnly ? '?info' : ''}`;
  let data;
  try {
    const res = await http.get(url);
    data = res.data;
  } catch (err) {
    const st = err?.response?.status;
    if (st === 404) throw new Error(`UID Zenless Zone Zero ${cleanUid} tidak ditemukan.`);
    throw err;
  }

  const social = data?.PlayerInfo?.SocialDetail || {};
  const prof = social.ProfileDetail || {};
  return {
    game: 'zzz',
    uid: cleanUid,
    nickname: prof.Nickname || '',
    interKnotLevel: Number(prof.Level) || 0,
    signature: social.Desc || '',
    medalCount: Array.isArray(social.MedalList) ? social.MedalList.length : 0,
    showcase: data?.PlayerInfo?.ShowcaseDetail || null,
    ttlSeconds: Number(data?.ttl) || 60,
    enkaUrl: `${BASE_URL}/zzz/${cleanUid}/`
  };
}

export async function getProfile(game, uid, opts = {}) {
  const g = String(game || 'genshin').toLowerCase();
  if (g === 'hsr' || g === 'starrail' || g === 'honkai') return getHsrProfile(uid, opts);
  if (g === 'zzz' || g === 'zenless') return getZzzProfile(uid, opts);
  return getGenshinProfile(uid, opts);
}

export default {
  meta,
  getGenshinProfile,
  getHsrProfile,
  getZzzProfile,
  getProfile
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [game = 'genshin', uid = '618285856', mode] = process.argv.slice(2);
  (async () => {
    const out = await getProfile(game, uid, { infoOnly: mode === 'info' });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[enka]', err?.message || err);
    process.exit(1);
  });
}
