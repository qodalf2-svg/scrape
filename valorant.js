/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/valorant.js
// Standalone scraper Valorant: daftar & detail agent + abilities, senjata + stats damage & skin, map + callouts, bundle, & rank tiers

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'valorant',
  description: 'Scraper data Valorant lengkap: agents & abilities, weapons (damage stats & skin), maps + callouts, bundles, & competitive rank tiers',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c29b8dc06dbfb3d4edc7c03ed33e78ac');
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
    'User-Agent': 'FauzanValorantScraper/1.0',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

export async function getAgents({ role = '', search = '', language = 'en-US' } = {}) {
  const { data } = await http.get(`${BASE_URL}/v1/agents`, {
    params: { isPlayableCharacter: true, language }
  });
  let list = Array.isArray(data?.data) ? data.data : [];

  if (role) {
    const r = String(role).toLowerCase().trim();
    list = list.filter((a) => String(a.role?.displayName || '').toLowerCase().includes(r));
  }
  if (search) {
    const q = String(search).toLowerCase().trim();
    list = list.filter((a) => String(a.displayName || '').toLowerCase().includes(q));
  }

  return {
    total: list.length,
    agents: list.map((a) => ({
      uuid: a.uuid,
      name: a.displayName,
      description: a.description || '',
      role: a.role?.displayName || null,
      roleIcon: a.role?.displayIcon || null,
      icon: a.displayIcon || null,
      portrait: a.fullPortraitV2 || a.fullPortrait || null,
      abilities: (a.abilities || []).map((ab) => ({
        slot: ab.slot,
        name: ab.displayName,
        description: ab.description || '',
        icon: ab.displayIcon || null
      }))
    }))
  };
}

export async function getAgentDetail(nameOrUuid, language = 'en-US') {
  const q = String(nameOrUuid || '').trim();
  if (!q) throw new Error('Nama atau UUID agent Valorant wajib diisi.');
  const { agents } = await getAgents({ language });
  const hit = agents.find(
    (a) => a.uuid === q || a.name.toLowerCase() === q.toLowerCase() || a.name.toLowerCase().includes(q.toLowerCase())
  );
  if (!hit) throw new Error(`Agent Valorant "${q}" tidak ditemukan.`);
  return hit;
}

export async function getWeapons({ search = '', language = 'en-US' } = {}) {
  const { data } = await http.get(`${BASE_URL}/v1/weapons`, { params: { language } });
  let list = Array.isArray(data?.data) ? data.data : [];

  if (search) {
    const q = String(search).toLowerCase().trim();
    list = list.filter(
      (w) =>
        String(w.displayName || '').toLowerCase().includes(q) ||
        String(w.shopData?.categoryText || '').toLowerCase().includes(q)
    );
  }

  return {
    total: list.length,
    weapons: list.map((w) => ({
      uuid: w.uuid,
      name: w.displayName,
      category: w.shopData?.categoryText || w.category?.split('::')[1] || '',
      cost: w.shopData?.cost ?? 0,
      icon: w.displayIcon || null,
      stats: w.weaponStats
        ? {
            fireRate: w.weaponStats.fireRate,
            magazineSize: w.weaponStats.magazineSize,
            reloadTimeSeconds: w.weaponStats.reloadTimeSeconds,
            equipTimeSeconds: w.weaponStats.equipTimeSeconds,
            wallPenetration: w.weaponStats.wallPenetration?.split('::')[1] || null,
            damageRanges: (w.weaponStats.damageRanges || []).map((dr) => ({
              range: `${dr.rangeStartMeters}-${dr.rangeEndMeters}m`,
              head: dr.headDamage,
              body: dr.bodyDamage,
              leg: dr.legDamage
            }))
          }
        : null,
      skinCount: Array.isArray(w.skins) ? w.skins.length : 0
    }))
  };
}

export async function getWeaponSkins(weaponName, { search = '', limit = 25, language = 'en-US' } = {}) {
  const wn = String(weaponName || '').trim().toLowerCase();
  if (!wn) throw new Error('Nama senjata Valorant wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/v1/weapons`, { params: { language } });
  const weapon = (data?.data || []).find((w) => String(w.displayName || '').toLowerCase().includes(wn));
  if (!weapon) throw new Error(`Senjata Valorant "${weaponName}" tidak ditemukan.`);

  let skins = (weapon.skins || []).filter((s) => !/standard|random favorite/i.test(s.displayName || ''));
  if (search) {
    const q = String(search).toLowerCase().trim();
    skins = skins.filter((s) => String(s.displayName || '').toLowerCase().includes(q));
  }
  const lim = Math.min(Math.max(Number(limit) || 25, 1), 100);

  return {
    weapon: weapon.displayName,
    totalMatching: skins.length,
    skins: skins.slice(0, lim).map((s) => ({
      uuid: s.uuid,
      name: s.displayName,
      icon: s.displayIcon || s.chromas?.[0]?.fullRender || null,
      chromas: (s.chromas || []).map((c) => ({
        name: c.displayName,
        render: c.fullRender || c.displayIcon || null,
        streamedVideo: c.streamedVideo || null
      }))
    }))
  };
}

export async function getMaps(search = '', language = 'en-US') {
  const { data } = await http.get(`${BASE_URL}/v1/maps`, { params: { language } });
  let list = (data?.data || []).filter((m) => m.splash);
  if (search) {
    const q = String(search).toLowerCase().trim();
    list = list.filter((m) => String(m.displayName || '').toLowerCase().includes(q));
  }
  return {
    total: list.length,
    maps: list.map((m) => ({
      uuid: m.uuid,
      name: m.displayName,
      coordinates: m.coordinates || null,
      tacticalDescription: m.tacticalDescription || null,
      minimap: m.displayIcon || null,
      splash: m.splash || null,
      calloutCount: Array.isArray(m.callouts) ? m.callouts.length : 0
    }))
  };
}

export async function getBundles(search = '', limit = 25, language = 'en-US') {
  const { data } = await http.get(`${BASE_URL}/v1/bundles`, { params: { language } });
  let list = Array.isArray(data?.data) ? data.data : [];
  if (search) {
    const q = String(search).toLowerCase().trim();
    list = list.filter((b) => String(b.displayName || '').toLowerCase().includes(q));
  }
  const lim = Math.min(Math.max(Number(limit) || 25, 1), 100);
  return {
    totalMatching: list.length,
    bundles: list.slice(0, lim).map((b) => ({
      uuid: b.uuid,
      name: b.displayName,
      description: b.description || '',
      icon: b.displayIcon || null,
      verticalImage: b.verticalPromoImage || null
    }))
  };
}

export async function getCompetitiveTiers(language = 'en-US') {
  const { data } = await http.get(`${BASE_URL}/v1/competitivetiers`, { params: { language } });
  const latest = (data?.data || []).slice(-1)[0];
  const tiers = (latest?.tiers || []).filter((t) => t.tier >= 3);
  return {
    episodeUuid: latest?.uuid || null,
    total: tiers.length,
    tiers: tiers.map((t) => ({
      tier: t.tier,
      name: t.tierName,
      division: t.divisionName,
      color: t.color ? `#${t.color.slice(0, 6)}` : null,
      icon: t.largeIcon || t.smallIcon || null
    }))
  };
}

export default {
  meta,
  getAgents,
  getAgentDetail,
  getWeapons,
  getWeaponSkins,
  getMaps,
  getBundles,
  getCompetitiveTiers
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'agents', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'agent') out = await getAgentDetail(arg || 'Jett');
    else if (cmd === 'weapons') out = await getWeapons({ search: arg || '' });
    else if (cmd === 'skins') out = await getWeaponSkins(arg || 'Vandal', { search: extra || '', limit: 15 });
    else if (cmd === 'maps') out = await getMaps(arg || '');
    else if (cmd === 'bundles') out = await getBundles(arg || '', Number(extra) || 15);
    else if (cmd === 'tiers' || cmd === 'ranks') out = await getCompetitiveTiers();
    else out = await getAgents({ role: arg || '' });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[valorant]', err?.message || err);
    process.exit(1);
  });
}
