/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/mlbb.js
// Standalone scraper & tracker Mobile Legends (MLBB): cek nickname akun (ID + Zone) + status bundle, daftar hero resmi, meta winrate/pickrate/banrate, & counter hero

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'mlbb',
  description: 'Scraper & tracker Mobile Legends (MLBB): cek nickname akun (ID/Zone) + status Weekly Pass/Bundle, daftar hero & skill, meta rank WR/PR/BR, & hero counter',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a888178b3ae8eadc9df39893279b5be9e1d83c48af1');
const GMS_BASE = _ORIG.value;
const MOBAPAY_BASE = 'https://api.mobapay.com';
const SMILE_BASE = 'https://www.smile.one';
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(GMS_BASE)) {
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

const RANK_MAP = {
  all: '101',
  epic: '5',
  legend: '6',
  mythic: '7',
  honor: '8',
  glory: '9'
};

function stripTags(str = '') {
  return String(str).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function pct(val) {
  return Number(((Number(val) || 0) * 100).toFixed(2));
}

export async function checkAccount(userId, zoneId) {
  const uid = String(userId || '').replace(/\D/g, '');
  const zid = String(zoneId || '').replace(/\D/g, '');
  if (!uid || !zid) throw new Error('User ID dan Zone ID MLBB wajib diisi (contoh: 109088431, 2558).');

  // Primary: MobaPay (nickname + status limit Weekly Diamond Pass & bundle)
  try {
    const { data } = await http.get(`${MOBAPAY_BASE}/api/app_shop`, {
      params: {
        app_id: 100000,
        game_user_key: uid,
        game_server_key: zid,
        country: 'ID',
        language: 'en',
        shop_id: 1001
      }
    });
    const ui = data?.data?.user_info;
    if (ui?.code === 0 && ui?.user_name) {
      const goods = data?.data?.shop_info?.good_list || [];
      const findGood = (re) => goods.find((g) => re.test(g.title || ''));
      const wdp = findGood(/Weekly Diamond Pass/i);
      const elite = findGood(/Weekly Elite Bundle/i);
      const epic = findGood(/Monthly Epic Bundle/i);

      return {
        found: true,
        source: 'mobapay',
        userId: uid,
        zoneId: zid,
        nickname: String(ui.user_name).trim(),
        bundles: {
          weeklyDiamondPassAvailable: wdp ? !wdp.goods_limit?.reached_limit && !wdp.goods_limit?.game_limit : null,
          weeklyEliteBundleAvailable: elite ? !elite.goods_limit?.reached_limit && !elite.goods_limit?.game_limit : null,
          monthlyEpicBundleAvailable: epic ? !epic.goods_limit?.reached_limit && !epic.goods_limit?.game_limit : null
        }
      };
    }
  } catch {
    // fallback ke Smile.One di bawah
  }

  // Fallback: Smile.One
  const body = new URLSearchParams({
    user_id: uid,
    zone_id: zid,
    pid: '26',
    checkrole: '1',
    pay_methond: '',
    channel_method: ''
  }).toString();

  const { data } = await http.post(`${SMILE_BASE}/merchant/mobilelegends/checkrole`, body, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Requested-With': 'XMLHttpRequest'
    }
  });

  if (Number(data?.code) === 200 && data?.username) {
    return {
      found: true,
      source: 'smileone',
      userId: uid,
      zoneId: zid,
      nickname: decodeURIComponent(String(data.username).replace(/\+/g, ' ')).trim(),
      bundles: null
    };
  }

  throw new Error(`Akun MLBB ${uid} (${zid}) tidak ditemukan.`);
}

export async function getHeroList({ limit = 50, page = 1, search = '' } = {}) {
  const { data } = await http.post(
    `${GMS_BASE}/api/gms/source/2669606/2756564`,
    {
      pageSize: Math.min(Math.max(Number(limit) || 50, 1), 200),
      pageIndex: Math.max(Number(page) || 1, 1),
      filters: [],
      sorts: [{ data: { field: 'hero_id', order: 'desc' }, type: 'sequence' }]
    },
    { headers: { 'Content-Type': 'application/json', 'x-lang': 'en' } }
  );

  const records = Array.isArray(data?.data?.records) ? data.data.records : [];
  let heroes = records.map((rec) => {
    const d = rec.data || {};
    const h = d.hero?.data || {};
    const roles = (h.sortid || []).map((x) => x?.data?.sort_title).filter(Boolean);
    const lanes = (h.roadsort || []).map((x) => x?.data?.road_sort_title).filter(Boolean);
    const skills = (h.heroskilllist?.[0]?.skilllist || []).map((sk) => ({
      name: sk.skillname || '',
      cdCost: sk['skillcd&cost'] || '',
      description: stripTags(sk.skilldesc || ''),
      icon: sk.skillicon || null
    }));

    return {
      heroId: Number(h.heroid || d.hero_id) || null,
      name: h.name || '',
      roles,
      lanes,
      speciality: Array.isArray(h.speciality) ? h.speciality : [],
      difficulty: Number(h.difficulty) || null,
      story: h.story || '',
      head: h.head || d.head || null,
      splash: d.head_big || null,
      skills
    };
  });

  if (search) {
    const q = String(search).toLowerCase().trim();
    heroes = heroes.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.roles.some((r) => r.toLowerCase().includes(q)) ||
        h.lanes.some((l) => l.toLowerCase().includes(q))
    );
  }

  return {
    total: heroes.length,
    totalServer: Number(data?.data?.total) || heroes.length,
    heroes
  };
}

export async function getHeroRank({ rank = 'mythic', sortBy = 'winrate', limit = 20 } = {}) {
  const rankKey = String(rank || 'mythic').toLowerCase();
  const bigrank = RANK_MAP[rankKey] || '7';
  const sortField =
    sortBy === 'banrate' || sortBy === 'ban'
      ? 'main_hero_ban_rate'
      : sortBy === 'pickrate' || sortBy === 'pick'
        ? 'main_hero_appearance_rate'
        : 'main_hero_win_rate';

  const { data } = await http.post(
    `${GMS_BASE}/api/gms/source/2669606/2756567`,
    {
      pageSize: Math.min(Math.max(Number(limit) || 20, 1), 150),
      pageIndex: 1,
      filters: [
        { field: 'bigrank', operator: 'eq', value: bigrank },
        { field: 'match_type', operator: 'eq', value: 0 }
      ],
      sorts: [{ data: { field: sortField, order: 'desc' }, type: 'sequence' }]
    },
    { headers: { 'Content-Type': 'application/json', 'x-lang': 'en' } }
  );

  const records = Array.isArray(data?.data?.records) ? data.data.records : [];
  return {
    rank: rankKey,
    sortBy,
    total: records.length,
    heroes: records.map((rec, idx) => {
      const d = rec.data || {};
      return {
        position: idx + 1,
        heroId: d.main_heroid,
        name: d.main_hero?.data?.name || `Hero #${d.main_heroid}`,
        head: d.main_hero?.data?.head || null,
        winRate: pct(d.main_hero_win_rate),
        pickRate: pct(d.main_hero_appearance_rate),
        banRate: pct(d.main_hero_ban_rate)
      };
    })
  };
}

export async function getHeroCounters(heroNameOrId, { rank = 'mythic' } = {}) {
  const query = String(heroNameOrId || '').trim();
  if (!query) throw new Error('Nama atau ID hero MLBB wajib diisi.');

  const rankKey = String(rank || 'mythic').toLowerCase();
  const bigrank = RANK_MAP[rankKey] || '7';

  // Ambil daftar rank lengkap untuk mapping nama hero ID -> nama
  const { data } = await http.post(
    `${GMS_BASE}/api/gms/source/2669606/2756569`,
    {
      pageSize: 150,
      pageIndex: 1,
      filters: [
        { field: 'bigrank', operator: 'eq', value: bigrank },
        { field: 'match_type', operator: 'eq', value: 0 }
      ],
      sorts: []
    },
    { headers: { 'Content-Type': 'application/json', 'x-lang': 'en' } }
  );

  const records = Array.isArray(data?.data?.records) ? data.data.records : [];
  const nameById = new Map();
  for (const r of records) {
    const id = r?.data?.main_heroid;
    const nm = r?.data?.main_hero?.data?.name;
    if (id && nm) nameById.set(Number(id), nm);
  }

  const target = records.find((r) => {
    const id = String(r?.data?.main_heroid || '');
    const nm = String(r?.data?.main_hero?.data?.name || '').toLowerCase();
    return id === query || nm === query.toLowerCase() || nm.includes(query.toLowerCase());
  });
  if (!target) throw new Error(`Data counter untuk hero "${query}" tidak ditemukan.`);

  const d = target.data;
  const sub = Array.isArray(d.sub_hero) ? d.sub_hero : [];

  return {
    rank: rankKey,
    heroId: d.main_heroid,
    name: d.main_hero?.data?.name || '',
    head: d.main_hero?.data?.head || null,
    winRate: pct(d.main_hero_win_rate),
    pickRate: pct(d.main_hero_appearance_rate),
    banRate: pct(d.main_hero_ban_rate),
    strongAgainst: sub.slice(0, 6).map((s) => ({
      heroId: s.heroid,
      name: nameById.get(Number(s.heroid)) || `Hero #${s.heroid}`,
      head: s.hero?.data?.head || null,
      winRateIncrease: pct(s.increase_win_rate),
      matchupWinRate: pct(s.hero_win_rate)
    }))
  };
}

export default {
  meta,
  checkAccount,
  getHeroList,
  getHeroRank,
  getHeroCounters
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'rank', arg1, arg2] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'check' || cmd === 'cek') out = await checkAccount(arg1 || '109088431', arg2 || '2558');
    else if (cmd === 'heroes' || cmd === 'hero') out = await getHeroList({ limit: 150, search: arg1 || '' });
    else if (cmd === 'counter') out = await getHeroCounters(arg1 || 'Fanny', { rank: arg2 || 'mythic' });
    else out = await getHeroRank({ rank: arg1 || 'mythic', sortBy: arg2 || 'winrate', limit: 15 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[mlbb]', err?.message || err);
    process.exit(1);
  });
}
