/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/steam.js
// Standalone scraper & tracker Steam: pencarian game, detail + harga IDR/diskon, live player count, top most played, & featured deals

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'steam',
  description: 'Scraper & tracker Steam Store: search game, detail harga IDR/USD & diskon, live concurrent player count, most played chart, & specials',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c78e8edd7af0aed4a5c7dd27922a72b3be995bcec888');
const STORE_BASE = _ORIG.value;
const API_BASE = 'https://api.steampowered.com';
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(STORE_BASE)) {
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

function stripHtml(html = '') {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseAppId(input) {
  const raw = String(input || '').trim();
  const m = raw.match(/steampowered\.com\/app\/(\d+)/i);
  if (m) return Number(m[1]);
  if (/^\d+$/.test(raw)) return Number(raw);
  throw new Error('App ID atau URL Steam tidak valid.');
}

function formatPriceCents(cents, currency = 'IDR') {
  if (cents == null) return null;
  const amount = Number(cents) / 100;
  if (currency === 'IDR') return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
  return `${currency} ${amount.toFixed(2)}`;
}

export async function searchGames(query, { cc = 'ID', lang = 'english' } = {}) {
  const term = String(query || '').trim();
  if (!term) throw new Error('Kata kunci pencarian Steam wajib diisi.');

  const { data } = await http.get(`${STORE_BASE}/api/storesearch/`, {
    params: { term, l: lang, cc }
  });
  const items = Array.isArray(data?.items) ? data.items : [];
  return {
    query: term,
    country: cc,
    total: Number(data?.total) || items.length,
    items: items.map((it) => ({
      appId: it.id,
      name: it.name,
      type: it.type || 'app',
      metascore: it.metascore ? Number(it.metascore) : null,
      platforms: it.platforms || {},
      price: it.price
        ? {
            currency: it.price.currency,
            initial: it.price.initial / 100,
            final: it.price.final / 100,
            initialFormatted: formatPriceCents(it.price.initial, it.price.currency),
            finalFormatted: formatPriceCents(it.price.final, it.price.currency),
            discountPercent:
              it.price.initial > 0
                ? Math.round(((it.price.initial - it.price.final) / it.price.initial) * 100)
                : 0
          }
        : { free: true, finalFormatted: 'Free / N/A' },
      image: it.tiny_image || null,
      url: `https://store.steampowered.com/app/${it.id}`
    }))
  };
}

export async function getPlayerCount(appIdOrUrl) {
  const appId = parseAppId(appIdOrUrl);
  const { data } = await http.get(`${API_BASE}/ISteamUserStats/GetNumberOfCurrentPlayers/v1/`, {
    params: { appid: appId }
  });
  const res = data?.response || {};
  if (res.result !== 1) throw new Error(`Gagal mengambil player count untuk App ID ${appId}.`);
  return {
    appId,
    playerCount: Number(res.player_count) || 0,
    checkedAt: new Date().toISOString()
  };
}

export async function getAppDetail(appIdOrUrl, { cc = 'ID', lang = 'english' } = {}) {
  const appId = parseAppId(appIdOrUrl);
  const [detailRes, playerRes] = await Promise.all([
    http.get(`${STORE_BASE}/api/appdetails`, { params: { appids: appId, cc, l: lang } }).then((r) => r.data),
    getPlayerCount(appId).catch(() => null)
  ]);

  const entry = detailRes?.[String(appId)];
  if (!entry?.success || !entry.data) {
    throw new Error(`Game Steam App ID ${appId} tidak ditemukan atau dibatasi wilayah (${cc}).`);
  }
  const d = entry.data;
  const p = d.price_overview || null;

  return {
    appId: d.steam_appid || appId,
    name: d.name,
    type: d.type,
    isFree: Boolean(d.is_free),
    shortDescription: stripHtml(d.short_description || ''),
    developers: Array.isArray(d.developers) ? d.developers : [],
    publishers: Array.isArray(d.publishers) ? d.publishers : [],
    releaseDate: d.release_date?.date || null,
    comingSoon: Boolean(d.release_date?.coming_soon),
    price: d.is_free
      ? { isFree: true, finalFormatted: 'Free to Play', discountPercent: 0 }
      : p
        ? {
            isFree: false,
            currency: p.currency,
            initial: p.initial / 100,
            final: p.final / 100,
            initialFormatted: p.initial_formatted || formatPriceCents(p.initial, p.currency),
            finalFormatted: p.final_formatted || formatPriceCents(p.final, p.currency),
            discountPercent: Number(p.discount_percent) || 0
          }
        : null,
    currentPlayers: playerRes ? playerRes.playerCount : null,
    metacritic: d.metacritic ? { score: d.metacritic.score, url: d.metacritic.url } : null,
    recommendations: d.recommendations?.total || null,
    platforms: d.platforms || {},
    genres: Array.isArray(d.genres) ? d.genres.map((g) => g.description) : [],
    categories: Array.isArray(d.categories) ? d.categories.map((c) => c.description) : [],
    headerImage: d.header_image || null,
    screenshots: Array.isArray(d.screenshots) ? d.screenshots.slice(0, 6).map((s) => s.path_full) : [],
    movies: Array.isArray(d.movies)
      ? d.movies.slice(0, 3).map((m) => ({
          name: m.name,
          thumbnail: m.thumbnail,
          mp4: m.mp4?.max || m.mp4?.['480'] || null,
          webm: m.webm?.max || m.webm?.['480'] || null
        }))
      : [],
    pcRequirements: {
      minimum: d.pc_requirements?.minimum ? stripHtml(d.pc_requirements.minimum) : null,
      recommended: d.pc_requirements?.recommended ? stripHtml(d.pc_requirements.recommended) : null
    },
    url: `https://store.steampowered.com/app/${d.steam_appid || appId}`
  };
}

export async function getMostPlayed(limit = 20) {
  const { data } = await http.get(`${API_BASE}/ISteamChartsService/GetMostPlayedGames/v1/`);
  const ranks = Array.isArray(data?.response?.ranks) ? data.response.ranks.slice(0, Math.min(Number(limit) || 20, 100)) : [];
  return {
    rollupDate: data?.response?.rollup_date
      ? new Date(data.response.rollup_date * 1000).toISOString()
      : null,
    total: ranks.length,
    games: ranks.map((r) => ({
      rank: r.rank,
      lastWeekRank: r.last_week_rank,
      appId: r.appid,
      peakInGame: Number(r.peak_in_game) || 0,
      url: `https://store.steampowered.com/app/${r.appid}`
    }))
  };
}

export async function getFeatured({ cc = 'ID', lang = 'english' } = {}) {
  const { data } = await http.get(`${STORE_BASE}/api/featuredcategories`, {
    params: { cc, l: lang }
  });

  const mapList = (items = []) =>
    items.map((it) => ({
      appId: it.id,
      name: it.name,
      discounted: Boolean(it.discounted),
      discountPercent: Number(it.discount_percent) || 0,
      currency: it.currency || cc,
      originalPrice: it.original_price != null ? formatPriceCents(it.original_price, it.currency || 'IDR') : null,
      finalPrice: it.final_price != null ? formatPriceCents(it.final_price, it.currency || 'IDR') : null,
      image: it.large_capsule_image || it.header_image || it.small_capsule_image || null,
      discountExpiration: it.discount_expiration ? new Date(it.discount_expiration * 1000).toISOString() : null,
      url: `https://store.steampowered.com/app/${it.id}`
    }));

  return {
    country: cc,
    specials: mapList(data?.specials?.items || []),
    topSellers: mapList(data?.top_sellers?.items || []),
    newReleases: mapList(data?.new_releases?.items || []),
    comingSoon: mapList(data?.coming_soon?.items || [])
  };
}

export default {
  meta,
  searchGames,
  getAppDetail,
  getPlayerCount,
  getMostPlayed,
  getFeatured
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'featured', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'search') out = await searchGames(arg || 'cyberpunk', { cc: extra || 'ID' });
    else if (cmd === 'detail') out = await getAppDetail(arg || '730', { cc: extra || 'ID' });
    else if (cmd === 'players') out = await getPlayerCount(arg || '730');
    else if (cmd === 'top' || cmd === 'mostplayed') out = await getMostPlayed(Number(arg) || 15);
    else out = await getFeatured({ cc: arg || 'ID' });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[steam]', err?.message || err);
    process.exit(1);
  });
}
