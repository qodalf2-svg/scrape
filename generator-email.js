/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/generator-email.js
// Standalone scraper Generator.email: generate email sementara, daftar & cari domain aktif, cek inbox, baca isi pesan + ekstrak link & OTP, opsional support proxy

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'generator-email',
  description: 'Scraper Generator.email: generate temp mail, daftar/cari domain aktif, cek inbox, dan baca isi pesan (termasuk link & OTP) dengan opsi proxy',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d39f8fca6dbfa9cfb288d53a9c347b');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 20000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  validateStatus: (s) => s >= 200 && s < 400,
  headers: {
    'User-Agent': USER_AGENT,
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function resolveProxyUrl(options = {}) {
  if (options.proxyUrl) return String(options.proxyUrl).trim();
  if (!options.useProxy) return '';
  const direct =
    process.env.GHOSTPROXY_URL ||
    process.env.RESIDENTIAL_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY;
  if (direct) return String(direct).trim();

  // Fallback baca .env di root workspace jika dijalankan dari CLI
  try {
    const envPath = path.resolve(path.dirname(_SELF_PATH), '..', '.env');
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      const map = {};
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#') || !line.includes('=')) continue;
        const idx = line.indexOf('=');
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (k) map[k] = v;
      }
      if (map.GHOSTPROXY_URL) return map.GHOSTPROXY_URL;
      if (map.RESIDENTIAL_PROXY_URL) return map.RESIDENTIAL_PROXY_URL;
    }
  } catch {}
  return '';
}

async function rawRequest(urlPath, { headers = {}, proxyUrl = '', useProxy = false, timeout = HTTP_TIMEOUT } = {}) {
  _verifyWm();
  const fullUrl = urlPath.startsWith('http') ? urlPath : `${BASE_URL}${urlPath}`;
  const resolvedProxy = resolveProxyUrl({ proxyUrl, useProxy });
  const reqHeaders = {
    'User-Agent': USER_AGENT,
    'Accept-Language': 'en-US,en;q=0.9',
    ...headers
  };

  if (resolvedProxy) {
    const { ProxyAgent, fetch: undiciFetch } = await import('undici');
    const dispatcher = new ProxyAgent(resolvedProxy);
    try {
      const res = await undiciFetch(fullUrl, {
        headers: reqHeaders,
        dispatcher,
        signal: AbortSignal.timeout(timeout)
      });
      const text = await res.text();
      const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
      if (res.status < 200 || res.status >= 400) {
        throw new Error(`HTTP ${res.status} dari ${urlPath}`);
      }
      return { status: res.status, data: text, setCookies, viaProxy: true };
    } finally {
      dispatcher.close().catch(() => {});
    }
  }

  const res = await http.get(fullUrl, {
    headers: reqHeaders,
    timeout,
    responseType: 'text',
    transformResponse: [(v) => v]
  });
  const sc = res.headers?.['set-cookie'];
  const setCookies = Array.isArray(sc) ? sc : sc ? [sc] : [];
  return { status: res.status, data: String(res.data || ''), setCookies, viaProxy: false };
}

function mergeCookies(baseCookie, setCookies = [], overrides = {}) {
  const jar = new Map();
  for (const part of String(baseCookie || '').split(';')) {
    const p = part.trim();
    const eq = p.indexOf('=');
    if (eq > 0) jar.set(p.slice(0, eq).trim(), p.slice(eq + 1).trim());
  }
  for (const sc of setCookies) {
    const first = String(sc || '').split(';')[0].trim();
    const eq = first.indexOf('=');
    if (eq > 0) jar.set(first.slice(0, eq).trim(), first.slice(eq + 1).trim());
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v === null || v === undefined) jar.delete(k);
    else jar.set(k, v);
  }
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
}

function stripHtml(html) {
  const cleaned = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(cleaned)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function extractApiToken(html) {
  const m = html.match(/<meta\s+name=["']api-token["']\s+content=["']([^"']+)["']/i);
  return m ? m[1].trim() : '';
}

function extractPageMeta(html) {
  const emailMatch = html.match(/id=["']email_ch_text["'][^>]*>([^<]+)/i);
  const userMatch = html.match(/cur_user\s*:\s*["']([^"']*)["']/);
  const domMatch = html.match(/cur_domain\s*:\s*["']([^"']*)["']/);
  const numMatch = html.match(/num_mess\s*:\s*(\d+)/);
  const msgIdMatch = html.match(/cur_msg_id\s*:\s*["']([^"']*)["']/);
  const bodyFoundMatch = html.match(/body_finded\s*:\s*(true|false)/);

  const rawEmail = decodeHtmlEntities(emailMatch ? emailMatch[1].trim() : '');
  const [splitUser = '', splitDom = ''] = rawEmail.includes('@') ? rawEmail.split('@') : ['', ''];
  const username = (userMatch ? userMatch[1] : splitUser).trim();
  const domain = (domMatch ? domMatch[1] : splitDom).trim();
  const email = rawEmail || (username && domain ? `${username}@${domain}` : '');

  return {
    email,
    username,
    domain,
    totalMessages: numMatch ? Number(numMatch[1]) : 0,
    currentMessageId: msgIdMatch ? msgIdMatch[1].trim() : '',
    bodyFound: bodyFoundMatch ? bodyFoundMatch[1] === 'true' : false,
    apiToken: extractApiToken(html)
  };
}

function extractDivByMarker(html, startPattern) {
  const match = startPattern.exec(html);
  if (!match) return '';
  const openTagStart = match.index;
  const openTagEnd = html.indexOf('>', openTagStart);
  if (openTagEnd === -1) return '';

  let depth = 1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = openTagEnd + 1;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith('</')) depth -= 1;
    else if (!m[0].endsWith('/>')) depth += 1;
    if (depth === 0) {
      return html.slice(openTagEnd + 1, m.index);
    }
  }
  return html.slice(openTagEnd + 1);
}

function parseEmailAddress(emailOrUser, domainArg) {
  const raw = String(emailOrUser || '').trim();
  if (!raw) throw new Error('Alamat email atau username wajib diisi.');
  if (raw.includes('@')) {
    const [u, d] = raw.split('@');
    if (!u || !d) throw new Error(`Format email tidak valid: ${raw}`);
    return { username: u.trim().toLowerCase(), domain: d.trim().toLowerCase() };
  }
  const d = String(domainArg || '').trim().toLowerCase();
  if (!d) throw new Error('Domain wajib diisi jika argumen pertama hanya username.');
  return { username: raw.toLowerCase(), domain: d };
}

function extractLinks(html) {
  const links = new Set();
  const re = /href=["'](https?:\/\/[^"'\s<>]+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    links.add(decodeHtmlEntities(m[1]));
  }
  return [...links];
}

function extractOtpCodes(text) {
  const candidates = new Set();
  const contextual = /(?:code|kode|otp|pin|verif(?:ication|ikasi)?|token)[^\d]{0,24}\b(\d{4,8})\b/gi;
  let m;
  while ((m = contextual.exec(text)) !== null) {
    candidates.add(m[1]);
  }
  return [...candidates];
}

function parseInboxList(tableHtml) {
  const messages = [];
  const rowRe = /<div\b[^>]*onclick=["']loadInboxClientSide\(['"]([^'"]+)['"]\)["'][^>]*>([\s\S]*?)<\/div>\s*(?=<div\b[^>]*onclick=|<script|<ins|$)/gi;
  let m;
  while ((m = rowRe.exec(tableHtml)) !== null) {
    const fullTag = m[0];
    const ctxPath = m[1];
    const inner = m[2];
    const parts = ctxPath.split('/');
    const id = parts[2] || '';
    const from = decodeHtmlEntities(((inner.match(/class=["'][^"']*from_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim());
    const subject = decodeHtmlEntities(((inner.match(/class=["'][^"']*subj_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim());
    const date = decodeHtmlEntities(((inner.match(/class=["'][^"']*time_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim());
    const unread = /list-group-item-success/i.test(fullTag.slice(0, fullTag.indexOf('>') + 1));
    if (id || from || subject) {
      messages.push({ id, from, subject, date, unread });
    }
  }
  return messages;
}

function parseMessageBody(html, fallbackMeta = {}) {
  const headHtml = extractDivByMarker(html, /<div\b[^>]*id=["']mail-summary-head["'][^>]*>/i);
  const bodyWrapHtml = extractDivByMarker(html, /<div\b[^>]*id=["']mail-summary-body["'][^>]*>/i);
  const messBodyHtml = extractDivByMarker(bodyWrapHtml || html, /<div\b[^>]*class=["'][^"']*\bmess_bodiyy\b[^"']*["'][^>]*>/i);

  const from =
    decodeHtmlEntities(((headHtml.match(/from_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim()) ||
    decodeHtmlEntities(((bodyWrapHtml.match(/From:\s*<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '').trim());
  const to =
    decodeHtmlEntities(((bodyWrapHtml.match(/To:\s*<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '').trim()) ||
    fallbackMeta.email ||
    '';
  const subject =
    decodeHtmlEntities(((bodyWrapHtml.match(/<h1\b[^>]*class=["'][^"']*subj-h1[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '').trim()) ||
    decodeHtmlEntities(((headHtml.match(/subj_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim());
  const receivedAt = decodeHtmlEntities(
    ((headHtml.match(/time_div_45g45gg[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '').trim()
  );
  const createdAt = decodeHtmlEntities(
    ((bodyWrapHtml.match(/class=["'][^"']*tooltip-text[^"']*["'][^>]*>\s*Created:\s*([^<]+)/i) || [])[1] || '').trim()
  );
  const dataMid = ((bodyWrapHtml.match(/data-mid=["']([^"']+)["']/i) || [])[1] || '').trim();
  const text = stripHtml(messBodyHtml);

  return {
    id: dataMid || fallbackMeta.currentMessageId || '',
    to,
    from,
    subject,
    receivedAt,
    createdAt: createdAt || null,
    text,
    html: messBodyHtml.trim(),
    links: extractLinks(messBodyHtml),
    otpCodes: extractOtpCodes(`${subject}\n${text}`)
  };
}

async function initSession(options = {}) {
  const res = await rawRequest('/', options);
  const cookies = mergeCookies('', res.setCookies);
  const info = extractPageMeta(res.data);
  return { cookies, html: res.data, info, viaProxy: res.viaProxy };
}

export async function generateEmail({ username = '', domain = '', proxyUrl = '', useProxy = false } = {}) {
  const reqOpts = { proxyUrl, useProxy };
  const session = await initSession(reqOpts);

  if (username || domain) {
    const finalUser = String(username || session.info.username).trim().toLowerCase();
    const finalDomain = String(domain || session.info.domain).trim().toLowerCase();
    const cookie = mergeCookies(session.cookies, [], {
      inbox_ctx: encodeURIComponent(`${finalDomain}/${finalUser}/`)
    });
    const res = await rawRequest('/', {
      ...reqOpts,
      headers: { Referer: `${BASE_URL}/`, Cookie: cookie }
    });
    const info = extractPageMeta(res.data);
    return {
      email: info.email || `${finalUser}@${finalDomain}`,
      username: info.username || finalUser,
      domain: info.domain || finalDomain,
      inboxUrl: `${BASE_URL}/${finalDomain}/${finalUser}`,
      totalMessages: info.totalMessages,
      viaProxy: res.viaProxy
    };
  }

  return {
    email: session.info.email,
    username: session.info.username,
    domain: session.info.domain,
    inboxUrl: `${BASE_URL}/${session.info.domain}/${session.info.username}`,
    totalMessages: session.info.totalMessages,
    viaProxy: session.viaProxy
  };
}

export async function getDomains({ proxyUrl = '', useProxy = false } = {}) {
  const reqOpts = { proxyUrl, useProxy };
  const session = await initSession(reqOpts);
  if (!session.info.apiToken) {
    throw new Error('Gagal mengambil api-token dari halaman generator.email.');
  }

  const res = await rawRequest('/api/domains.php', {
    ...reqOpts,
    headers: {
      Accept: 'application/json',
      Referer: `${BASE_URL}/`,
      Cookie: session.cookies,
      'X-API-Token': session.info.apiToken,
      'X-Requested-With': 'XMLHttpRequest'
    }
  });
  const parsed = JSON.parse(res.data);
  const list = Array.isArray(parsed)
    ? parsed.map((d) => ({
        domain: d.ascii || String(d),
        display: d.display || d.ascii || String(d),
        idn: Boolean(d.idn),
        wildcard: Boolean(d.wc)
      }))
    : [];

  return {
    total: list.length,
    viaProxy: res.viaProxy,
    domains: list
  };
}

export async function searchDomains(query, { proxyUrl = '', useProxy = false } = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian domain wajib diisi.');

  const reqOpts = { proxyUrl, useProxy };
  const session = await initSession(reqOpts);
  if (!session.info.apiToken) {
    throw new Error('Gagal mengambil api-token dari halaman generator.email.');
  }

  const res = await rawRequest(`/search.php?key=${encodeURIComponent(q)}`, {
    ...reqOpts,
    headers: {
      Accept: 'application/json',
      Referer: `${BASE_URL}/`,
      Cookie: session.cookies,
      'X-API-Token': session.info.apiToken,
      'X-Requested-With': 'XMLHttpRequest'
    }
  });
  const parsed = JSON.parse(res.data);
  const domains = Array.isArray(parsed) ? parsed.map(String) : [];
  return {
    query: q,
    total: domains.length,
    viaProxy: res.viaProxy,
    domains
  };
}

export async function getInbox(emailOrUser, domainOrOpts = {}, maybeOpts = {}) {
  let username;
  let domain;
  let options;
  if (typeof domainOrOpts === 'string') {
    ({ username, domain } = parseEmailAddress(emailOrUser, domainOrOpts));
    options = maybeOpts || {};
  } else {
    ({ username, domain } = parseEmailAddress(emailOrUser));
    options = domainOrOpts || {};
  }

  const reqOpts = { proxyUrl: options.proxyUrl || '', useProxy: Boolean(options.useProxy) };
  const session = await initSession(reqOpts);
  const cookie = mergeCookies(session.cookies, [], {
    inbox_ctx: encodeURIComponent(`${domain}/${username}/`)
  });

  const res = await rawRequest('/', {
    ...reqOpts,
    headers: { Referer: `${BASE_URL}/`, Cookie: cookie }
  });

  const pageMeta = extractPageMeta(res.data);
  const tableHtml = extractDivByMarker(res.data, /<div\b[^>]*id=["']email-table["'][^>]*>/i);
  let messages = parseInboxList(tableHtml);

  // Jika inbox hanya berisi 1 pesan, generator.email bisa langsung menampilkan isi pesan
  if (!messages.length && pageMeta.bodyFound) {
    const single = parseMessageBody(res.data, pageMeta);
    messages = [
      {
        id: single.id,
        from: single.from,
        subject: single.subject,
        date: single.receivedAt,
        unread: true,
        text: single.text,
        links: single.links,
        otpCodes: single.otpCodes
      }
    ];
  }

  return {
    email: `${username}@${domain}`,
    username,
    domain,
    totalMessages: pageMeta.totalMessages || messages.length,
    viaProxy: res.viaProxy,
    messages
  };
}

export async function getMessage(emailOrUser, messageIdOrDomain, maybeMsgId = '', maybeOpts = {}) {
  let username;
  let domain;
  let messageId;
  let options;

  if (String(emailOrUser || '').includes('@')) {
    ({ username, domain } = parseEmailAddress(emailOrUser));
    messageId = String(messageIdOrDomain || '').trim();
    options = typeof maybeMsgId === 'object' && maybeMsgId ? maybeMsgId : maybeOpts || {};
  } else {
    ({ username, domain } = parseEmailAddress(emailOrUser, messageIdOrDomain));
    messageId = String(maybeMsgId || '').trim();
    options = maybeOpts || {};
  }

  if (!messageId) throw new Error('ID pesan wajib diisi.');

  const reqOpts = { proxyUrl: options.proxyUrl || '', useProxy: Boolean(options.useProxy) };
  const session = await initSession(reqOpts);
  const cookie = mergeCookies(session.cookies, [], {
    inbox_ctx: encodeURIComponent(`${domain}/${username}/${messageId}`)
  });

  const res = await rawRequest('/', {
    ...reqOpts,
    headers: { Referer: `${BASE_URL}/`, Cookie: cookie }
  });

  const pageMeta = extractPageMeta(res.data);
  if (!pageMeta.bodyFound) {
    throw new Error(`Pesan ${messageId} tidak ditemukan di inbox ${username}@${domain}.`);
  }

  const message = parseMessageBody(res.data, pageMeta);
  return {
    email: `${username}@${domain}`,
    viaProxy: res.viaProxy,
    ...message
  };
}

export default {
  meta,
  generateEmail,
  getDomains,
  searchDomains,
  getInbox,
  getMessage
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const args = process.argv.slice(2);
  const useProxy = args.includes('--proxy');
  const positional = args.filter((a) => a !== '--proxy');
  const [cmd = 'generate', arg1, arg2] = positional;

  (async () => {
    let out;
    if (cmd === 'domains') {
      out = await getDomains({ useProxy });
    } else if (cmd === 'search') {
      out = await searchDomains(arg1 || 'mail', { useProxy });
    } else if (cmd === 'inbox') {
      out = await getInbox(arg1, { useProxy });
    } else if (cmd === 'read') {
      out = await getMessage(arg1, arg2, { useProxy });
    } else {
      out = await generateEmail({ username: arg1 || '', domain: arg2 || '', useProxy });
    }
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[generator-email]', err?.message || err);
    process.exit(1);
  });
}
