/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/epicgames.js
// Standalone scraper Epic Games Store: daftar game gratis mingguan (aktif sekarang & coming soon) lengkap harga asli, jadwal promo, & link klaim

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'epicgames',
  description: 'Scraper Epic Games Store: game gratis mingguan aktif & upcoming lengkap harga asli, tanggal mulai/berakhir promo, cover, & link klaim',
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

const _ORIG = _unlockOrigin(
  '50984eb91baad2d5c78e8edd7af3aec9b4c39d359c3e7ca4b59958ded384e8445bc153b91ea4d39bdfd484df76bdbac1adc3c3799e327a'
);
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
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'application/json,text/plain,*/*'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function pickImage(keyImages = []) {
  if (!Array.isArray(keyImages) || !keyImages.length) return null;
  const preferred = ['OfferImageWide', 'DieselStoreFrontWide', 'Thumbnail', 'OfferImageTall'];
  for (const type of preferred) {
    const found = keyImages.find((img) => img.type === type && img.url);
    if (found) return found.url;
  }
  return keyImages[0]?.url || null;
}

function pickStoreUrl(el) {
  const mapping = el?.catalogNs?.mappings?.[0]?.pageSlug || el?.productSlug || el?.urlSlug;
  if (!mapping) return 'https://store.epicgames.com/en-US/free-games';
  const clean = String(mapping).replace(/\/home$/i, '').replace(/^\/+/, '');
  const prefix = el?.offerType === 'BUNDLE' ? 'bundles' : 'p';
  return `https://store.epicgames.com/en-US/${prefix}/${clean}`;
}

function normalizeGame(el, promo, status) {
  const total = el?.price?.totalPrice || {};
  const fmt = total.fmtPrice || {};
  return {
    id: el.id,
    title: el.title,
    status,
    description: el.description || '',
    seller: el.seller?.name || '',
    offerType: el.offerType || '',
    originalPrice: fmt.originalPrice || null,
    discountPrice: fmt.discountPrice || null,
    currency: total.currencyCode || null,
    isCurrentlyFree: Number(total.discountPrice) === 0,
    startDate: promo?.startDate || null,
    endDate: promo?.endDate || null,
    discountPercentage: promo?.discountSetting?.discountPercentage ?? null,
    thumbnail: pickImage(el.keyImages),
    url: pickStoreUrl(el)
  };
}

export async function getFreeGames({ country = 'ID', locale = 'en-US' } = {}) {
  const { data } = await http.get(`${BASE_URL}/freeGamesPromotions`, {
    params: { locale, country, allowCountries: country }
  });
  const elements = data?.data?.Catalog?.searchStore?.elements || [];
  const current = [];
  const upcoming = [];

  for (const el of elements) {
    const promoObj = el?.promotions;
    if (!promoObj) continue;

    const activeOffers = (promoObj.promotionalOffers || [])
      .flatMap((g) => g.promotionalOffers || [])
      .filter((o) => Number(o?.discountSetting?.discountPercentage) === 0);

    const upcomingOffers = (promoObj.upcomingPromotionalOffers || [])
      .flatMap((g) => g.promotionalOffers || [])
      .filter((o) => Number(o?.discountSetting?.discountPercentage) === 0);

    if (activeOffers.length) {
      current.push(normalizeGame(el, activeOffers[0], 'free_now'));
    } else if (upcomingOffers.length) {
      upcoming.push(normalizeGame(el, upcomingOffers[0], 'upcoming'));
    }
  }

  return {
    country,
    locale,
    checkedAt: new Date().toISOString(),
    totalCurrent: current.length,
    totalUpcoming: upcoming.length,
    current,
    upcoming
  };
}

export async function getAllPromotions({ country = 'ID', locale = 'en-US' } = {}) {
  const { data } = await http.get(`${BASE_URL}/freeGamesPromotions`, {
    params: { locale, country, allowCountries: country }
  });
  const elements = data?.data?.Catalog?.searchStore?.elements || [];
  return {
    country,
    locale,
    total: elements.length,
    items: elements.map((el) => {
      const active = (el?.promotions?.promotionalOffers || []).flatMap((g) => g.promotionalOffers || [])[0] || null;
      const up = (el?.promotions?.upcomingPromotionalOffers || []).flatMap((g) => g.promotionalOffers || [])[0] || null;
      return normalizeGame(el, active || up, active ? 'active' : up ? 'upcoming' : 'catalog');
    })
  };
}

export default {
  meta,
  getFreeGames,
  getAllPromotions
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'free', country = 'ID'] = process.argv.slice(2);
  (async () => {
    const out = cmd === 'all' ? await getAllPromotions({ country }) : await getFreeGames({ country });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[epicgames]', err?.message || err);
    process.exit(1);
  });
}
