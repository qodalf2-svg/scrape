/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/gsearch.js
// Standalone scraper pencarian web (Bing RSS), Google News RSS, Google Suggest, dan Google Trends RSS (tanpa API key & tanpa CAPTCHA)

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'gsearch',
  description: 'Scraper pencarian web (Bing RSS), berita Google News, Google Suggest, dan Google Trends harian',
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

const _ORIG_WEB = _unlockOrigin('50984eb91baad2d5c38d96817db7b3c7eec5df3a');
const _ORIG_NEWS = _unlockOrigin('50984eb91baad2d5da9f96dc31b9b2cfa7cad5799e327a');
const _ORIG_SUGGEST = _unlockOrigin('50984eb91baad2d5c78f86c87aada9d1b5c3c23e982e39a6b49212c1c2cbff4255');
const _ORIG_TRENDS = _unlockOrigin('50984eb91baad2d5c08884c17badf3c7afc9d73b987374aeb6');

const WEB_BASE = _ORIG_WEB.value;
const NEWS_BASE = _ORIG_NEWS.value;
const SUGGEST_BASE = _ORIG_SUGGEST.value;
const TRENDS_BASE = _ORIG_TRENDS.value;
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (
    !_ORIG_WEB.ok ||
    !_ORIG_NEWS.ok ||
    !_ORIG_SUGGEST.ok ||
    !_ORIG_TRENDS.ok ||
    !st.ok ||
    !/^https:\/\//.test(WEB_BASE) ||
    !/^https:\/\//.test(NEWS_BASE)
  ) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'application/xml,text/xml,application/json,text/html;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ XML / TEXT HELPERS ============

function decodeXml(str = '') {
  return String(str)
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '...');
}

function stripTags(str = '') {
  return decodeXml(String(str).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function pickTag(block = '', tagName = '') {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const m = String(block).match(re);
  return m ? decodeXml(m[1].trim()) : '';
}

function pickTagAttr(block = '', tagName = '', attrName = '') {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*>`, 'i');
  const m = String(block).match(re);
  return m ? decodeXml(m[1].trim()) : '';
}

function splitItems(xml = '', tagName = 'item') {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(String(xml))) !== null) out.push(m[1]);
  return out;
}

function parseNewsItems(xml = '', limit = 10) {
  const items = splitItems(xml, 'item');
  const results = [];
  for (const raw of items) {
    const rawTitle = stripTags(pickTag(raw, 'title'));
    const url = pickTag(raw, 'link').trim();
    const pubDate = pickTag(raw, 'pubDate').trim();
    const source = stripTags(pickTag(raw, 'source'));
    const sourceUrl = pickTagAttr(raw, 'source', 'url');

    // Google News biasanya menyertakan " - Nama Media" di akhir judul
    let title = rawTitle;
    if (source && title.endsWith(` - ${source}`)) {
      title = title.slice(0, -(source.length + 3)).trim();
    }

    if (title && url) {
      results.push({ title, url, source, sourceUrl, pubDate });
    }
    if (results.length >= limit) break;
  }
  return results;
}

// ============ 1. PENCARIAN WEB (BING RSS) ============

export async function searchWeb(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong.');

  const page = Math.max(1, parseInt(opts.page ?? 1, 10) || 1);
  const lang = String(opts.lang || 'id').trim().toLowerCase();
  const country = String(opts.country || 'ID').trim().toUpperCase();
  const limit = Math.max(1, Math.min(30, parseInt(opts.limit ?? 10, 10) || 10));
  const first = (page - 1) * 10 + 1;

  const params = new URLSearchParams({
    q,
    format: 'rss',
    setlang: lang
  });
  if (first > 1) params.set('first', String(first));

  const url = `${WEB_BASE}/search?${params.toString()}`;
  const { data: xml } = await http.get(url, { responseType: 'text' });

  const items = splitItems(xml, 'item');
  const results = [];
  for (const raw of items) {
    const title = stripTags(pickTag(raw, 'title'));
    const link = pickTag(raw, 'link').trim();
    const snippet = stripTags(pickTag(raw, 'description'));
    const pubDate = pickTag(raw, 'pubDate').trim();
    if (title && link) {
      results.push({ title, url: link, snippet, pubDate });
    }
    if (results.length >= limit) break;
  }

  return {
    engine: 'bing-rss',
    query: q,
    page,
    lang,
    country,
    total: results.length,
    results
  };
}

// ============ 2. GOOGLE NEWS (SEARCH & HEADLINES) ============

export async function searchNews(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci berita tidak boleh kosong.');

  const lang = String(opts.lang || 'id').trim().toLowerCase();
  const country = String(opts.country || 'ID').trim().toUpperCase();
  const limit = Math.max(1, Math.min(30, parseInt(opts.limit ?? 10, 10) || 10));

  const params = new URLSearchParams({
    q,
    hl: lang,
    gl: country,
    ceid: `${country}:${lang}`
  });

  const url = `${NEWS_BASE}/rss/search?${params.toString()}`;
  const { data: xml } = await http.get(url, { responseType: 'text' });
  const results = parseNewsItems(xml, limit);

  return {
    engine: 'google-news',
    query: q,
    lang,
    country,
    total: results.length,
    results
  };
}

export async function getHeadlines(opts = {}) {
  const lang = String(opts.lang || 'id').trim().toLowerCase();
  const country = String(opts.country || 'ID').trim().toUpperCase();
  const limit = Math.max(1, Math.min(30, parseInt(opts.limit ?? 10, 10) || 10));

  const params = new URLSearchParams({
    hl: lang,
    gl: country,
    ceid: `${country}:${lang}`
  });

  const url = `${NEWS_BASE}/rss?${params.toString()}`;
  const { data: xml } = await http.get(url, { responseType: 'text' });
  const results = parseNewsItems(xml, limit);

  return {
    engine: 'google-news-headlines',
    lang,
    country,
    total: results.length,
    results
  };
}

// ============ 3. GOOGLE SUGGEST (AUTOCOMPLETE) ============

export async function getSuggestions(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci suggest tidak boleh kosong.');

  const lang = String(opts.lang || 'id').trim().toLowerCase();
  const params = new URLSearchParams({
    client: 'firefox',
    hl: lang,
    q
  });

  const url = `${SUGGEST_BASE}/complete/search?${params.toString()}`;
  const { data } = await http.get(url);
  const suggestions = Array.isArray(data) && Array.isArray(data[1])
    ? data[1].map((s) => String(s).trim()).filter(Boolean)
    : [];

  return {
    engine: 'google-suggest',
    query: q,
    lang,
    total: suggestions.length,
    suggestions
  };
}

// ============ 4. GOOGLE TRENDS HARIAN ============

export async function getTrends(opts = {}) {
  const geo = String(typeof opts === 'string' ? opts : (opts.geo || 'ID')).trim().toUpperCase();
  const limit = Math.max(1, Math.min(30, parseInt(opts?.limit ?? 15, 10) || 15));

  const url = `${TRENDS_BASE}/trending/rss?geo=${encodeURIComponent(geo)}`;
  const { data: xml } = await http.get(url, { responseType: 'text' });

  const items = splitItems(xml, 'item');
  const trends = [];
  for (const raw of items) {
    const keyword = stripTags(pickTag(raw, 'title'));
    const traffic = stripTags(pickTag(raw, 'ht:approx_traffic'));
    const pubDate = pickTag(raw, 'pubDate').trim();
    const picture = pickTag(raw, 'ht:picture').trim() || null;
    const pictureSource = stripTags(pickTag(raw, 'ht:picture_source'));

    const news = splitItems(raw, 'ht:news_item').map((n) => ({
      title: stripTags(pickTag(n, 'ht:news_item_title')),
      snippet: stripTags(pickTag(n, 'ht:news_item_snippet')),
      url: pickTag(n, 'ht:news_item_url').trim(),
      source: stripTags(pickTag(n, 'ht:news_item_source')),
      picture: pickTag(n, 'ht:news_item_picture').trim() || null
    })).filter((n) => n.title && n.url);

    if (keyword) {
      trends.push({ keyword, traffic, pubDate, picture, pictureSource, news });
    }
    if (trends.length >= limit) break;
  }

  return {
    engine: 'google-trends',
    geo,
    total: trends.length,
    trends
  };
}

// ============ 5. GABUNGAN (WEB + NEWS + SUGGEST) ============

export async function searchAll(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong.');

  const [web, news, suggest] = await Promise.all([
    searchWeb(q, opts).catch((e) => ({ error: e?.message || String(e), results: [] })),
    searchNews(q, { ...opts, limit: opts.newsLimit ?? 5 }).catch((e) => ({ error: e?.message || String(e), results: [] })),
    getSuggestions(q, opts).catch((e) => ({ error: e?.message || String(e), suggestions: [] }))
  ]);

  return {
    query: q,
    web: web.results || [],
    news: news.results || [],
    suggestions: suggest.suggestions || []
  };
}

export default {
  meta,
  search: searchWeb,
  searchWeb,
  searchNews,
  getHeadlines,
  getSuggestions,
  getTrends,
  searchAll
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node scrape/gsearch.js web nodejs tutorial
//   node scrape/gsearch.js news timnas indonesia
//   node scrape/gsearch.js headlines
//   node scrape/gsearch.js suggest bot whatsapp
//   node scrape/gsearch.js trends ID
//   node scrape/gsearch.js all nodejs
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'web', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'news') data = await searchNews(input);
    else if (cmd === 'headlines') data = await getHeadlines({ country: args[0] || 'ID', lang: args[1] || 'id' });
    else if (cmd === 'suggest') data = await getSuggestions(input);
    else if (cmd === 'trends') data = await getTrends({ geo: args[0] || 'ID' });
    else if (cmd === 'all') data = await searchAll(input);
    else if (cmd === 'web' || cmd === 'search') data = await searchWeb(input);
    else data = await searchWeb([cmd, ...args].join(' ').trim());
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[gsearch]', err?.message || err);
    process.exit(1);
  });
}
