/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/cheapshark.js
// Standalone scraper & tracker diskon game lintas store (Steam, Epic, GOG, Humble, Fanatical, GMG): deals terbaik, search game, & cheapest price ever

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'cheapshark',
  description: 'Scraper & tracker diskon game lintas store (Steam, Epic, GOG, Humble, Fanatical): daftar promo terbaik, banding harga, & rekor harga termurah',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d96817cb6b8c1b0d5d8368f3639a2b490');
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
    'User-Agent': 'FauzanCheapSharkTracker/1.0',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

let _storeCache = null;

export async function getStores() {
  if (_storeCache) return _storeCache;
  const { data } = await http.get(`${BASE_URL}/api/1.0/stores`);
  const list = (Array.isArray(data) ? data : []).map((s) => ({
    storeId: String(s.storeID),
    name: s.storeName,
    isActive: Number(s.isActive) === 1,
    banner: s.images?.banner ? `${BASE_URL}${s.images.banner}` : null,
    logo: s.images?.logo ? `${BASE_URL}${s.images.logo}` : null,
    icon: s.images?.icon ? `${BASE_URL}${s.images.icon}` : null
  }));
  _storeCache = { total: list.length, activeCount: list.filter((s) => s.isActive).length, stores: list };
  return _storeCache;
}

async function getStoreMap() {
  const { stores } = await getStores();
  return new Map(stores.map((s) => [s.storeId, s.name]));
}

export async function getDeals({
  title = '',
  storeID = '',
  upperPrice,
  lowerPrice,
  sortBy = 'Deal Rating',
  onSale = true,
  limit = 15,
  page = 0
} = {}) {
  const params = {
    pageSize: Math.min(Math.max(Number(limit) || 15, 1), 60),
    pageNumber: Math.max(Number(page) || 0, 0),
    sortBy,
    onSale: onSale ? 1 : 0
  };
  if (title) params.title = title;
  if (storeID) params.storeID = storeID;
  if (upperPrice != null) params.upperPrice = upperPrice;
  if (lowerPrice != null) params.lowerPrice = lowerPrice;

  const [storeMap, res] = await Promise.all([
    getStoreMap().catch(() => new Map()),
    http.get(`${BASE_URL}/api/1.0/deals`, { params })
  ]);

  const list = Array.isArray(res.data) ? res.data : [];
  return {
    total: list.length,
    deals: list.map((d) => ({
      dealId: d.dealID,
      gameId: d.gameID,
      title: d.title,
      storeId: String(d.storeID),
      storeName: storeMap.get(String(d.storeID)) || `Store #${d.storeID}`,
      salePriceUsd: Number(d.salePrice),
      normalPriceUsd: Number(d.normalPrice),
      savingsPercent: Number(Number(d.savings || 0).toFixed(1)),
      metacriticScore: Number(d.metacriticScore) || null,
      steamRatingText: d.steamRatingText || null,
      steamRatingPercent: Number(d.steamRatingPercent) || null,
      steamAppId: d.steamAppID || null,
      dealRating: Number(d.dealRating) || null,
      thumbnail: d.thumb || null,
      dealUrl: `${BASE_URL}/redirect?dealID=${encodeURIComponent(d.dealID)}`
    }))
  };
}

export async function searchGames(title, limit = 15) {
  const q = String(title || '').trim();
  if (!q) throw new Error('Judul game wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/api/1.0/games`, {
    params: { title: q, limit: Math.min(Math.max(Number(limit) || 15, 1), 60) }
  });
  const list = Array.isArray(data) ? data : [];
  return {
    query: q,
    total: list.length,
    games: list.map((g) => ({
      gameId: g.gameID,
      steamAppId: g.steamAppID || null,
      title: g.external,
      cheapestUsd: Number(g.cheapest),
      cheapestDealId: g.cheapestDealID || null,
      cheapestDealUrl: g.cheapestDealID ? `${BASE_URL}/redirect?dealID=${encodeURIComponent(g.cheapestDealID)}` : null,
      thumbnail: g.thumb || null
    }))
  };
}

export async function getGamePrices(gameId) {
  const id = String(gameId || '').replace(/\D/g, '');
  if (!id) throw new Error('Game ID CheapShark wajib diisi.');

  const [storeMap, res] = await Promise.all([
    getStoreMap().catch(() => new Map()),
    http.get(`${BASE_URL}/api/1.0/games`, { params: { id } })
  ]);
  const d = res.data;
  if (!d?.info) throw new Error(`Game ID ${id} tidak ditemukan di CheapShark.`);

  return {
    gameId: id,
    title: d.info.title,
    steamAppId: d.info.steamAppID || null,
    thumbnail: d.info.thumb || null,
    cheapestPriceEver: d.cheapestPriceEver
      ? {
          priceUsd: Number(d.cheapestPriceEver.price),
          date: d.cheapestPriceEver.date ? new Date(d.cheapestPriceEver.date * 1000).toISOString() : null
        }
      : null,
    deals: (Array.isArray(d.deals) ? d.deals : []).map((x) => ({
      storeId: String(x.storeID),
      storeName: storeMap.get(String(x.storeID)) || `Store #${x.storeID}`,
      priceUsd: Number(x.price),
      retailPriceUsd: Number(x.retailPrice),
      savingsPercent: Number(Number(x.savings || 0).toFixed(1)),
      dealUrl: `${BASE_URL}/redirect?dealID=${encodeURIComponent(x.dealID)}`
    }))
  };
}

export default {
  meta,
  getStores,
  getDeals,
  searchGames,
  getGamePrices
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'deals', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'stores') out = await getStores();
    else if (cmd === 'search') out = await searchGames(arg || 'witcher', Number(extra) || 10);
    else if (cmd === 'game' || cmd === 'price') out = await getGamePrices(arg || '612');
    else out = await getDeals({ title: arg || '', limit: Number(extra) || 10 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[cheapshark]', err?.message || err);
    process.exit(1);
  });
}
