/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/qris.js
// Standalone converter & parser QRIS statis -> dinamis (EMVCo MPM + CRC-16/CCITT-FALSE):
// baca foto QRIS statis, parse detail merchant/NMID/acquirer, injeksi nominal + biaya admin rupiah/persen, serta render kartu QRIS dinamis PNG/SVG.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'qris',
  description: 'Converter & parser QRIS statis ke dinamis (EMVCo + CRC16): baca foto QRIS, injeksi nominal & biaya admin rupiah/persen, serta render kartu QRIS dinamis',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a88816eacaec5b2d0d525d33e78acf48b44');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 25000;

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
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

const ACQUIRER_NAMES = [
  ['GO-JEK', 'GoPay / Gojek'],
  ['GOPAY', 'GoPay'],
  ['DANA', 'DANA'],
  ['SHOPEE', 'ShopeePay'],
  ['AIRPAY', 'ShopeePay'],
  ['OVO', 'OVO'],
  ['VISIONET', 'OVO'],
  ['LINKAJA', 'LinkAja'],
  ['FINARYA', 'LinkAja'],
  ['NOBUBANK', 'Nobu Bank / QREN'],
  ['BCA', 'BCA'],
  ['BRI', 'BRI'],
  ['BNI', 'BNI'],
  ['BANKMANDIRI', 'Bank Mandiri'],
  ['MANDIRI', 'Bank Mandiri'],
  ['BSI', 'Bank Syariah Indonesia (BSI)'],
  ['BANKBSI', 'Bank Syariah Indonesia (BSI)'],
  ['SEABANK', 'SeaBank'],
  ['JAGO', 'Bank Jago'],
  ['PERMATABANK', 'PermataBank'],
  ['CIMBNIAGA', 'CIMB Niaga'],
  ['DANAMON', 'Bank Danamon'],
  ['BTN', 'BTN'],
  ['MAYBANK', 'Maybank'],
  ['OCBC', 'OCBC'],
  ['MEGA', 'Bank Mega'],
  ['MIDTRANS', 'Midtrans'],
  ['XENDIT', 'Xendit'],
  ['DOKU', 'DOKU'],
  ['ESPAY', 'Espay'],
  ['FASPAY', 'Faspay'],
  ['FINPAY', 'Finpay / Telkom'],
  ['FINNET', 'Finnet'],
  ['OTTOPAY', 'OttoPay'],
  ['CASHLEZ', 'Cashlez'],
  ['NETZME', 'Netzme'],
  ['ASTRAPAY', 'AstraPay'],
  ['MOTIONPAY', 'MotionPay'],
  ['PAYFAZZ', 'Payfazz'],
  ['FLIP', 'Flip'],
  ['ALTO', 'ALTO'],
  ['ARTAJASA', 'Artajasa'],
  ['JALIN', 'Jalin'],
  ['RINTIS', 'Rintis / Prima'],
  ['INTERACTIVE', 'InterActive QRIS'],
  ['YOKKE', 'Yokke']
];

const CRITERIA_LABELS = {
  UMI: 'Usaha Mikro (UMI)',
  UKE: 'Usaha Kecil (UKE)',
  UME: 'Usaha Menengah (UME)',
  UBE: 'Usaha Besar (UBE)',
  URE: 'Usaha Reguler (URE)'
};

let _optionalQrMod;
let _optionalSharpMod;

async function getOptionalQrCode() {
  if (_optionalQrMod !== undefined) return _optionalQrMod;
  try {
    const mod = await import('qrcode');
    _optionalQrMod = mod.default || mod;
  } catch {
    _optionalQrMod = null;
  }
  return _optionalQrMod;
}

async function getOptionalSharp() {
  if (_optionalSharpMod !== undefined) return _optionalSharpMod;
  try {
    const mod = await import('sharp');
    _optionalSharpMod = mod.default || mod;
  } catch {
    _optionalSharpMod = null;
  }
  return _optionalSharpMod;
}

function resolveAcquirerName(domain = '') {
  const upper = String(domain || '').toUpperCase();
  if (!upper) return 'QRIS Nasional';
  for (const [needle, label] of ACQUIRER_NAMES) {
    if (upper.includes(needle)) return label;
  }
  const parts = upper
    .split('.')
    .filter((p) => p && !['ID', 'CO', 'COM', 'WWW', 'ORG', 'NET', 'QRIS', 'MY'].includes(p));
  if (parts.length) {
    return parts.map((p) => p.charAt(0) + p.slice(1).toLowerCase()).join(' ');
  }
  return upper;
}

/**
 * Hitung CRC-16/CCITT-FALSE (polinomial 0x1021, initial 0xFFFF) sesuai standar EMVCo QRIS.
 */
export function crc16ccitt(str) {
  _verifyWm();
  const buf = Buffer.from(String(str || ''), 'utf8');
  let crc = 0xffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Parse string EMVCo TLV (Tag-Length-Value) menjadi array [{ tag, length, value }].
 */
export function parseTlv(payload) {
  _verifyWm();
  const str = String(payload || '').trim();
  if (!str) throw new Error('Payload QRIS kosong.');
  const items = [];
  let i = 0;
  while (i < str.length) {
    if (i + 4 > str.length) {
      throw new Error(`Format TLV QRIS terpotong di indeks ${i}.`);
    }
    const tag = str.slice(i, i + 2);
    const lenStr = str.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) {
      throw new Error(`Header TLV tidak valid di indeks ${i} (${tag}${lenStr}).`);
    }
    const length = Number(lenStr);
    const start = i + 4;
    const end = start + length;
    if (end > str.length) {
      throw new Error(`Panjang nilai tag ${tag} (${length}) melebihi panjang payload.`);
    }
    items.push({ tag, length, value: str.slice(start, end) });
    i = end;
  }
  return items;
}

/**
 * Rakit array [{ tag, value }] kembali menjadi string TLV EMVCo.
 */
export function buildTlv(entries) {
  _verifyWm();
  let out = '';
  for (const item of entries) {
    const tag = String(item.tag).padStart(2, '0');
    const value = String(item.value ?? '');
    if (value.length > 99) {
      throw new Error(`Nilai tag ${tag} melebihi batas EMVCo (99 karakter).`);
    }
    out += tag + String(value.length).padStart(2, '0') + value;
  }
  return out;
}

function tryParseNestedTlv(value) {
  try {
    return parseTlv(value);
  } catch {
    return [];
  }
}

/**
 * Parse nominal Rupiah dari angka atau shorthand (contoh: 25000, "25.000", "25k", "25rb", "1.5jt", "Rp 50.000").
 */
export function parseNominal(input) {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input <= 0) {
      throw new Error('Nominal harus berupa angka lebih dari 0.');
    }
    return Math.round(input);
  }
  let raw = String(input || '').trim().toLowerCase();
  raw = raw.replace(/^rp\.?\s*/i, '').replace(/\s+/g, '');
  if (!raw) throw new Error('Nominal pembayaran belum diisi.');

  let mult = 1;
  if (/(jt|juta)$/.test(raw)) {
    mult = 1_000_000;
    raw = raw.replace(/(jt|juta)$/, '');
  } else if (/(rb|ribu|k)$/.test(raw)) {
    mult = 1_000;
    raw = raw.replace(/(rb|ribu|k)$/, '');
  }

  let num;
  if (mult > 1) {
    const normalized = raw.replace(/,/g, '.');
    if (!/^\d+(\.\d+)?$/.test(normalized)) {
      throw new Error(`Format nominal "${input}" tidak valid.`);
    }
    num = Math.round(parseFloat(normalized) * mult);
  } else {
    const cleaned = raw.replace(/[._]/g, '').replace(/,00$/, '').replace(/,/g, '');
    if (!/^\d+$/.test(cleaned)) {
      throw new Error(`Format nominal "${input}" tidak valid.`);
    }
    num = parseInt(cleaned, 10);
  }

  if (!Number.isFinite(num) || num < 1) {
    throw new Error('Nominal minimal Rp1.');
  }
  if (num > 100_000_000) {
    throw new Error('Nominal maksimal Rp100.000.000.');
  }
  return num;
}

/**
 * Parse biaya admin (rupiah atau persen), contoh: "1500", "+1.500", "2%", "+0.7%", "0,7%".
 */
export function parseFee(input, explicitType) {
  if (input === undefined || input === null || input === '') return null;
  const rawStr = String(input).trim().toLowerCase().replace(/^\+/, '');
  if (!rawStr || rawStr === '0' || rawStr === '0%') return null;

  const isPct =
    rawStr.endsWith('%') ||
    ['persen', 'percent', 'pct', 'p', '%'].includes(String(explicitType || '').toLowerCase());

  if (isPct) {
    const clean = rawStr.replace(/%$/, '').replace(/,/g, '.').trim();
    const val = parseFloat(clean);
    if (!Number.isFinite(val) || val <= 0 || val >= 100) {
      throw new Error('Biaya admin persen harus di antara 0.01% sampai 99.99%.');
    }
    const rounded = Number(val.toFixed(2));
    return {
      type: 'persen',
      value: rounded,
      tagValue: String(rounded),
      label: `${String(rounded).replace('.', ',')}%`
    };
  }

  const amount = parseNominal(rawStr);
  return {
    type: 'rupiah',
    value: amount,
    tagValue: String(amount),
    label: formatRupiah(amount)
  };
}

export function formatRupiah(amount) {
  const n = Math.round(Number(amount) || 0);
  return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Parse & validasi payload string QRIS (statis maupun dinamis).
 */
export function parseQris(payload) {
  _verifyWm();
  const raw = String(payload || '').replace(/[\r\n]+/g, '').trim();
  if (!raw.startsWith('000201')) {
    throw new Error('String bukan payload QRIS/EMVCo yang valid (harus diawali 000201).');
  }

  const tags = parseTlv(raw);
  const byTag = new Map(tags.map((t) => [t.tag, t.value]));

  const crcTag = tags[tags.length - 1];
  const hasCrc = crcTag && crcTag.tag === '63' && crcTag.length === 4;
  const expectedCrc = hasCrc ? crc16ccitt(raw.slice(0, -4)) : null;
  const crcValid = Boolean(hasCrc && crcTag.value.toUpperCase() === expectedCrc);

  let acquirerDomain = '';
  let merchantPan = '';
  let merchantId = '';
  let nmid = '';
  let criteria = '';
  const accounts = [];

  for (const item of tags) {
    const numTag = Number(item.tag);
    if (numTag >= 26 && numTag <= 51) {
      const sub = tryParseNestedTlv(item.value);
      const subMap = new Map(sub.map((s) => [s.tag, s.value]));
      const gui = subMap.get('00') || '';
      const pan = subMap.get('01') || '';
      const mid = subMap.get('02') || '';
      const crit = subMap.get('03') || '';
      accounts.push({ tag: item.tag, gui, pan, merchantId: mid, criteria: crit });

      if (item.tag === '51' || gui.toUpperCase().includes('ID.CO.QRIS.WWW')) {
        if (mid) nmid = mid;
        if (crit && !criteria) criteria = crit;
      } else {
        if (gui && !acquirerDomain) acquirerDomain = gui;
        if (pan && !merchantPan) merchantPan = pan;
        if (mid && !merchantId) merchantId = mid;
        if (crit && !criteria) criteria = crit;
      }
    }
  }

  if (!nmid && merchantId && /^ID\d+/i.test(merchantId)) {
    nmid = merchantId;
  }

  const countryCode = byTag.get('58') || '';
  const currency = byTag.get('53') || '';
  const hasQrisMarker =
    accounts.some((a) => a.gui.toUpperCase().includes('QRIS')) ||
    (countryCode === 'ID' && currency === '360' && accounts.length > 0);

  if (!hasQrisMarker) {
    throw new Error('QR code terdeteksi, tetapi bukan format QRIS Indonesia.');
  }

  const initiation = byTag.get('01') || '11';
  const amountRaw = byTag.get('54') || null;
  const tipIndicator = byTag.get('55') || null;
  const feeFixedRaw = byTag.get('56') || null;
  const feePercentRaw = byTag.get('57') || null;

  let fee = null;
  if (tipIndicator === '02' && feeFixedRaw) {
    const v = parseFloat(feeFixedRaw);
    fee = { type: 'rupiah', value: v, label: formatRupiah(v) };
  } else if (tipIndicator === '03' && feePercentRaw) {
    const v = parseFloat(feePercentRaw);
    fee = { type: 'persen', value: v, label: `${String(v).replace('.', ',')}%` };
  }

  const additionalData = byTag.has('62')
    ? Object.fromEntries(tryParseNestedTlv(byTag.get('62')).map((s) => [s.tag, s.value]))
    : null;

  return {
    valid: crcValid,
    crcValid,
    crc: hasCrc ? crcTag.value.toUpperCase() : null,
    expectedCrc,
    type: initiation === '12' ? 'dynamic' : 'static',
    isDynamic: initiation === '12',
    merchantName: byTag.get('59') || 'MERCHANT QRIS',
    merchantCity: byTag.get('60') || 'INDONESIA',
    postalCode: byTag.get('61') || null,
    countryCode: countryCode || 'ID',
    currency: currency || '360',
    mcc: byTag.get('52') || null,
    nmid: nmid || null,
    merchantId: merchantId || null,
    merchantPan: merchantPan || null,
    acquirerDomain: acquirerDomain || null,
    acquirer: resolveAcquirerName(acquirerDomain),
    criteria: criteria || null,
    criteriaLabel: CRITERIA_LABELS[criteria] || criteria || null,
    amount: amountRaw !== null ? Number(amountRaw) : null,
    fee,
    additionalData,
    raw
  };
}

function sanitizeAscii(text, maxLen) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Ubah payload QRIS statis menjadi QRIS dinamis dengan nominal & opsional biaya admin rupiah/persen.
 */
export function convertToDynamic(staticQris, options = {}) {
  _verifyWm();
  const parsedIn = parseQris(staticQris);
  if (!parsedIn.crcValid && !options.ignoreInvalidCrc) {
    throw new Error(
      `CRC QRIS statis tidak valid (terbaca ${parsedIn.crc}, seharusnya ${parsedIn.expectedCrc}). Pastikan foto/string QRIS utuh.`
    );
  }

  const amount = parseNominal(options.amount ?? options.nominal);
  const feeObj =
    options.fee !== undefined
      ? parseFee(options.fee, options.feeType)
      : options.feeValue !== undefined
        ? parseFee(options.feeValue, options.feeType)
        : null;

  const tags = parseTlv(parsedIn.raw);
  const rebuilt = [];
  let insertedPaymentTags = false;

  const pushPaymentTags = () => {
    if (insertedPaymentTags) return;
    rebuilt.push({ tag: '54', value: String(amount) });
    if (feeObj) {
      if (feeObj.type === 'rupiah') {
        rebuilt.push({ tag: '55', value: '02' });
        rebuilt.push({ tag: '56', value: feeObj.tagValue });
      } else if (feeObj.type === 'persen') {
        rebuilt.push({ tag: '55', value: '03' });
        rebuilt.push({ tag: '57', value: feeObj.tagValue });
      }
    }
    insertedPaymentTags = true;
  };

  let hasTag01 = false;
  let hasTag62 = false;
  const customRef = options.reference ? sanitizeAscii(options.reference, 25) : '';
  const customName = options.merchantName ? sanitizeAscii(options.merchantName, 25) : '';
  const customCity = options.merchantCity ? sanitizeAscii(options.merchantCity, 15) : '';

  for (const item of tags) {
    if (item.tag === '63') continue;
    if (['54', '55', '56', '57'].includes(item.tag)) continue;

    if (item.tag === '01') {
      hasTag01 = true;
      rebuilt.push({ tag: '01', value: '12' });
      continue;
    }

    if (item.tag === '58') {
      pushPaymentTags();
      rebuilt.push(item);
      continue;
    }

    if (item.tag === '59' && customName) {
      rebuilt.push({ tag: '59', value: customName });
      continue;
    }

    if (item.tag === '60' && customCity) {
      rebuilt.push({ tag: '60', value: customCity });
      continue;
    }

    if (item.tag === '62' && customRef) {
      hasTag62 = true;
      const sub = tryParseNestedTlv(item.value).filter((s) => s.tag !== '05');
      sub.push({ tag: '05', value: customRef });
      rebuilt.push({ tag: '62', value: buildTlv(sub) });
      continue;
    }

    rebuilt.push(item);
  }

  if (!hasTag01) {
    rebuilt.splice(1, 0, { tag: '01', value: '12' });
  }
  if (!insertedPaymentTags) {
    pushPaymentTags();
  }
  if (customRef && !hasTag62) {
    rebuilt.push({ tag: '62', value: buildTlv([{ tag: '05', value: customRef }]) });
  }

  const bodyWithoutCrc = buildTlv(rebuilt) + '6304';
  const crc = crc16ccitt(bodyWithoutCrc);
  const qris = bodyWithoutCrc + crc;
  const parsedOut = parseQris(qris);

  const feeAmount = feeObj
    ? feeObj.type === 'rupiah'
      ? feeObj.value
      : Math.round((amount * feeObj.value) / 100)
    : 0;
  const total = amount + feeAmount;

  return {
    qris,
    amount,
    amountFormatted: formatRupiah(amount),
    fee: feeObj
      ? {
          type: feeObj.type,
          value: feeObj.value,
          label: feeObj.label,
          amount: feeAmount,
          amountFormatted: formatRupiah(feeAmount)
        }
      : null,
    total,
    totalFormatted: formatRupiah(total),
    merchant: {
      name: parsedOut.merchantName,
      city: parsedOut.merchantCity,
      postalCode: parsedOut.postalCode,
      nmid: parsedOut.nmid,
      acquirer: parsedOut.acquirer,
      acquirerDomain: parsedOut.acquirerDomain,
      criteria: parsedOut.criteria,
      criteriaLabel: parsedOut.criteriaLabel,
      mcc: parsedOut.mcc
    },
    parsed: parsedOut
  };
}

function buildMultipartBody(fieldName, filename, contentType, fileBuffer) {
  const boundary = '----QrisFormBoundary' + crypto.randomBytes(12).toString('hex');
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
    'utf8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  return {
    boundary,
    body: Buffer.concat([head, fileBuffer, tail])
  };
}

function detectImageMeta(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return { mime: 'image/png', ext: 'png' };
}

async function resolveImageBuffer(input) {
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof Uint8Array) return Buffer.from(input);
  const str = String(input || '').trim();
  if (!str) throw new Error('Input gambar QRIS kosong.');

  if (str.startsWith('data:image/')) {
    const idx = str.indexOf('base64,');
    if (idx < 0) throw new Error('Data URL gambar tidak valid.');
    return Buffer.from(str.slice(idx + 7), 'base64');
  }
  if (/^https?:\/\//i.test(str)) {
    const res = await http.get(str, { responseType: 'arraybuffer' });
    return Buffer.from(res.data);
  }
  if (fs.existsSync(str) && fs.statSync(str).isFile()) {
    return fs.readFileSync(str);
  }
  throw new Error(`File gambar QRIS tidak ditemukan: ${str}`);
}

async function decodeQrBufferRemote(buf) {
  const { mime, ext } = detectImageMeta(buf);
  const { boundary, body } = buildMultipartBody('file', `qris.${ext}`, mime, buf);
  const { data } = await http.post(`${BASE_URL}/read-qr-code/`, body, {
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': body.length
    },
    maxBodyLength: 10 * 1024 * 1024
  });

  if (!Array.isArray(data) || !data.length) return null;
  for (const item of data) {
    for (const sym of item?.symbol || []) {
      if (sym?.data && !sym?.error) {
        return String(sym.data).trim();
      }
    }
  }
  return null;
}

/**
 * Baca payload QRIS dari gambar (Buffer, path file lokal, data URL, atau URL http/https).
 * Jika sharp tersedia di runtime, gambar besar/foto standee otomatis dioptimalkan & dicoba multi-pass.
 */
export async function readQrisImage(input) {
  _verifyWm();
  const rawBuf = await resolveImageBuffer(input);
  if (!rawBuf.length) throw new Error('Buffer gambar QRIS kosong.');

  const sharp = await getOptionalSharp();
  const candidates = [];

  if (sharp) {
    try {
      const metaImg = await sharp(rawBuf).rotate().metadata();
      const w = metaImg.width || 0;
      const h = metaImg.height || 0;
      const isSupportedDirect = ['jpeg', 'png'].includes(String(metaImg.format || '').toLowerCase());

      if (isSupportedDirect && rawBuf.length <= 850_000 && w <= 1200 && h <= 1200) {
        candidates.push(() => Promise.resolve(rawBuf));
      } else {
        candidates.push(() =>
          sharp(rawBuf)
            .rotate()
            .resize({ width: 1080, height: 1080, fit: 'inside', withoutEnlargement: true })
            .png({ compressionLevel: 7 })
            .toBuffer()
        );
      }

      // Pass 2: grayscale + normalize contrast (sangat membantu untuk foto standee/HP miring atau redup)
      candidates.push(() =>
        sharp(rawBuf)
          .rotate()
          .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
          .grayscale()
          .normalize()
          .sharpen()
          .png({ compressionLevel: 8 })
          .toBuffer()
      );

      // Pass 3: center crop 76% (untuk poster QRIS panjang yang banyak teks atas-bawah)
      if (w >= 260 && h >= 260) {
        candidates.push(async () => {
          const cw = Math.round(w * 0.78);
          const ch = Math.round(h * 0.78);
          const left = Math.max(0, Math.round((w - cw) / 2));
          const top = Math.max(0, Math.round((h - ch) / 2));
          return sharp(rawBuf)
            .rotate()
            .extract({ left, top, width: cw, height: ch })
            .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
            .grayscale()
            .normalize()
            .png({ compressionLevel: 8 })
            .toBuffer();
        });
      }
    } catch {
      candidates.push(() => Promise.resolve(rawBuf));
    }
  } else {
    candidates.push(() => Promise.resolve(rawBuf));
  }

  let decoded = null;
  let lastErr = null;
  for (const makeBuf of candidates) {
    try {
      const candidateBuf = await makeBuf();
      const text = await decodeQrBufferRemote(candidateBuf);
      if (text) {
        decoded = text;
        break;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  if (!decoded) {
    if (lastErr) {
      throw new Error(`Gagal membaca QR dari gambar: ${lastErr.message || lastErr}`);
    }
    throw new Error('QR code tidak terbaca dari gambar. Pastikan foto QRIS jelas, terang, dan tidak terpotong.');
  }

  const parsed = parseQris(decoded);
  return { qris: parsed.raw, parsed };
}

/**
 * Generate gambar QR PNG mentah dari string QRIS.
 * Menggunakan package `qrcode` lokal jika terpasang, otomatis fallback ke API QR jika tidak ada.
 */
export async function generateQrImage(qrisString, { size = 500, margin = 2 } = {}) {
  _verifyWm();
  const payload = String(qrisString || '').trim();
  if (!payload) throw new Error('String QRIS kosong.');

  const QRCode = await getOptionalQrCode();
  if (QRCode && typeof QRCode.toBuffer === 'function') {
    return QRCode.toBuffer(payload, {
      type: 'png',
      errorCorrectionLevel: 'M',
      width: size,
      margin,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    });
  }

  const dim = Math.max(200, Math.min(1000, Number(size) || 500));
  const res = await http.get(`${BASE_URL}/create-qr-code/`, {
    params: {
      data: payload,
      size: `${dim}x${dim}`,
      ecc: 'M',
      margin: Math.max(1, Math.min(20, Number(margin) * 4)),
      format: 'png'
    },
    responseType: 'arraybuffer'
  });
  return Buffer.from(res.data);
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(str, max) {
  const s = String(str || '').trim();
  if (s.length <= max) return s;
  return s.slice(0, Math.max(1, max - 1)).trimEnd() + '…';
}

function formatWibTime(date = new Date()) {
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(date) + ' WIB'
    );
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
}

async function buildQrSvgElement(payload, x, y, boxSize) {
  const QRCode = await getOptionalQrCode();
  if (QRCode && typeof QRCode.create === 'function') {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const quiet = 3;
    const totalModules = count + quiet * 2;
    const cell = boxSize / totalModules;

    let d = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (data[row * count + col]) {
          const rx = (x + (col + quiet) * cell).toFixed(2);
          const ry = (y + (row + quiet) * cell).toFixed(2);
          const s = (cell + 0.08).toFixed(2);
          d += `M${rx} ${ry}h${s}v${s}h-${s}z`;
        }
      }
    }
    return `<path d="${d}" fill="#0F172A" shape-rendering="crispEdges"/>`;
  }

  const png = await generateQrImage(payload, { size: 520, margin: 2 });
  const b64 = png.toString('base64');
  return `<image x="${x}" y="${y}" width="${boxSize}" height="${boxSize}" href="data:image/png;base64,${b64}" preserveAspectRatio="xMidYMid meet"/>`;
}

/**
 * Render kartu QRIS dinamis sebagai SVG siap pakai / konversi ke PNG.
 */
export async function renderQrisCardSvg(resultOrQris, options = {}) {
  _verifyWm();
  const data =
    typeof resultOrQris === 'string'
      ? (() => {
          const p = parseQris(resultOrQris);
          const amt = p.amount || 0;
          const feeAmt = p.fee
            ? p.fee.type === 'rupiah'
              ? p.fee.value
              : Math.round((amt * p.fee.value) / 100)
            : 0;
          return {
            qris: p.raw,
            amount: amt,
            amountFormatted: formatRupiah(amt),
            fee: p.fee ? { ...p.fee, amount: feeAmt, amountFormatted: formatRupiah(feeAmt) } : null,
            total: amt + feeAmt,
            totalFormatted: formatRupiah(amt + feeAmt),
            merchant: {
              name: p.merchantName,
              city: p.merchantCity,
              nmid: p.nmid,
              acquirer: p.acquirer,
              criteria: p.criteria
            }
          };
        })()
      : resultOrQris;

  if (!data?.qris) throw new Error('Data hasil konversi QRIS tidak valid.');

  const note = String(options.note || '').trim();
  const hasFee = Boolean(data.fee);
  const hasNote = Boolean(note);

  const width = 760;
  const extraHeight = (hasFee ? 72 : 0) + (hasNote ? 52 : 0);
  const height = 984 + extraHeight;

  const merchantName = truncateText(data.merchant?.name || 'MERCHANT QRIS', 28).toUpperCase();
  const merchantNameSize = merchantName.length > 22 ? 25 : 30;
  const city = truncateText(data.merchant?.city || 'INDONESIA', 22).toUpperCase();
  const acquirer = truncateText(data.merchant?.acquirer || 'QRIS Nasional', 24);
  const nmid = data.merchant?.nmid ? `NMID : ${data.merchant.nmid}` : `ACQUIRER : ${acquirer.toUpperCase()}`;
  const timeLabel = options.timestamp || formatWibTime();

  const qrSize = 448;
  const qrX = Math.round((width - qrSize) / 2);
  const qrY = 278;
  const qrElement = await buildQrSvgElement(data.qris, qrX, qrY, qrSize);

  const summaryY = qrY + qrSize + 34;
  const summaryH = 112 + extraHeight;

  const feeRowsSvg = hasFee
    ? `
    <line x1="88" y1="${summaryY + 98}" x2="${width - 88}" y2="${summaryY + 98}" stroke="#E2E8F0" stroke-width="1.5" stroke-dasharray="5 5"/>
    <text x="90" y="${summaryY + 128}" font-family="Poppins, DejaVu Sans, sans-serif" font-size="16" font-weight="500" fill="#64748B">Nominal Tagihan</text>
    <text x="${width - 90}" y="${summaryY + 128}" text-anchor="end" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="16" font-weight="600" fill="#334155">${escapeXml(data.amountFormatted)}</text>
    <text x="90" y="${summaryY + 158}" font-family="Poppins, DejaVu Sans, sans-serif" font-size="16" font-weight="500" fill="#64748B">Biaya Admin (${escapeXml(data.fee.label)})</text>
    <text x="${width - 90}" y="${summaryY + 158}" text-anchor="end" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="16" font-weight="600" fill="#DC2626">+ ${escapeXml(data.fee.amountFormatted)}</text>
  `
    : '';

  const noteRectY = summaryY + (hasFee ? 178 : 106);
  const noteSvg = hasNote
    ? `
    <rect x="88" y="${noteRectY}" width="${width - 176}" height="36" rx="10" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
    <text x="${width / 2}" y="${noteRectY + 23}" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="15" font-weight="500" fill="#475569">Catatan: ${escapeXml(truncateText(note, 48))}</text>
  `
    : '';

  const footerY = height - 48;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="topBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B91C1C"/>
      <stop offset="55%" stop-color="#DC2626"/>
      <stop offset="100%" stop-color="#EF4444"/>
    </linearGradient>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </linearGradient>
  </defs>

  <!-- Outer Canvas -->
  <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>

  <!-- Main Card -->
  <rect x="32" y="28" width="${width - 64}" height="${height - 56}" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>

  <!-- Top Red Header Band -->
  <path d="M60 28 H${width - 60} Q${width - 32} 28 ${width - 32} 56 V114 H32 V56 Q32 28 60 28 Z" fill="url(#topBar)"/>

  <!-- QRIS Brand & Dynamic Pill -->
  <g transform="translate(64, 54)">
    <rect x="0" y="0" width="38" height="38" rx="8" fill="#FFFFFF" fill-opacity="0.18"/>
    <rect x="7" y="7" width="10" height="10" rx="2" fill="#FFFFFF"/>
    <rect x="21" y="7" width="10" height="10" rx="2" fill="#FFFFFF"/>
    <rect x="7" y="21" width="10" height="10" rx="2" fill="#FFFFFF"/>
    <rect x="21" y="21" width="4" height="4" fill="#FFFFFF"/>
    <rect x="27" y="27" width="4" height="4" fill="#FFFFFF"/>
    <text x="50" y="23" font-family="Poppins, DejaVu Sans, sans-serif" font-size="26" font-weight="800" fill="#FFFFFF" letter-spacing="1.5">QRIS</text>
    <text x="50" y="40" font-family="Poppins, DejaVu Sans, sans-serif" font-size="11" font-weight="500" fill="#FEE2E2" letter-spacing="0.4">QR Code Indonesian Standard</text>
  </g>

  <rect x="${width - 216}" y="53" width="152" height="36" rx="18" fill="#FFFFFF"/>
  <circle cx="${width - 194}" cy="71" r="5" fill="#16A34A"/>
  <text x="${width - 130}" y="76" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="13" font-weight="700" fill="#0F172A" letter-spacing="0.8">DINAMIS</text>

  <!-- Merchant Info -->
  <text x="${width / 2}" y="168" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="${merchantNameSize}" font-weight="800" fill="#0F172A">${escapeXml(merchantName)}</text>
  <text x="${width / 2}" y="200" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="16" font-weight="600" fill="#475569">${escapeXml(city)}  •  ${escapeXml(acquirer)}</text>
  <text x="${width / 2}" y="230" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="14" font-weight="500" fill="#64748B">${escapeXml(nmid)}</text>

  <line x1="68" y1="252" x2="${width - 68}" y2="252" stroke="#F1F5F9" stroke-width="2"/>

  <!-- QR Frame with Corner Accents -->
  <rect x="${qrX - 14}" y="${qrY - 14}" width="${qrSize + 28}" height="${qrSize + 28}" rx="22" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <path d="M${qrX - 14} ${qrY + 26} V${qrY + 6} Q${qrX - 14} ${qrY - 14} ${qrX + 6} ${qrY - 14} H${qrX + 26}" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>
  <path d="M${qrX + qrSize - 26} ${qrY - 14} H${qrX + qrSize - 6} Q${qrX + qrSize + 14} ${qrY - 14} ${qrX + qrSize + 14} ${qrY + 6} V${qrY + 26}" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>
  <path d="M${qrX - 14} ${qrY + qrSize - 26} V${qrY + qrSize - 6} Q${qrX - 14} ${qrY + qrSize + 14} ${qrX + 6} ${qrY + qrSize + 14} H${qrX + 26}" fill="none" stroke="#0F172A" stroke-width="5" stroke-linecap="round"/>
  <path d="M${qrX + qrSize - 26} ${qrY + qrSize + 14} H${qrX + qrSize - 6} Q${qrX + qrSize + 14} ${qrY + qrSize + 14} ${qrX + qrSize + 14} ${qrY + qrSize - 6} V${qrY + qrSize - 26}" fill="none" stroke="#0F172A" stroke-width="5" stroke-linecap="round"/>

  <!-- Crisp QR Matrix -->
  ${qrElement}

  <!-- Payment Summary Card -->
  <rect x="64" y="${summaryY}" width="${width - 128}" height="${summaryH}" rx="20" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="${width / 2}" y="${summaryY + 34}" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="14" font-weight="600" fill="#64748B" letter-spacing="1.2">${hasFee ? 'ESTIMASI TOTAL BAYAR' : 'TOTAL PEMBAYARAN'}</text>
  <text x="${width / 2}" y="${summaryY + 80}" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="40" font-weight="800" fill="#0F172A">${escapeXml(data.totalFormatted)}</text>
  ${feeRowsSvg}
  ${noteSvg}

  <!-- Footer -->
  <text x="${width / 2}" y="${footerY - 14}" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-size="13" font-weight="500" fill="#64748B">Scan dengan semua e-wallet &amp; mobile banking berlogo QRIS</text>
  <text x="${width / 2}" y="${footerY + 8}" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="12" font-weight="500" fill="#94A3B8">Dibuat ${escapeXml(timeLabel)}  •  Nominal otomatis terisi</text>
</svg>`;
}

/**
 * Render kartu QRIS dinamis menjadi PNG Buffer.
 * Memakai `sharp` jika tersedia; jika tidak ada, fallback otomatis ke gambar QR PNG bersih.
 */
export async function renderQrisCardPng(resultOrQris, options = {}) {
  _verifyWm();
  const sharp = await getOptionalSharp();
  if (sharp) {
    const svg = await renderQrisCardSvg(resultOrQris, options);
    return sharp(Buffer.from(svg, 'utf8')).png({ compressionLevel: 8 }).toBuffer();
  }
  const payload = typeof resultOrQris === 'string' ? resultOrQris : resultOrQris?.qris;
  return generateQrImage(payload, { size: 600, margin: 3 });
}

/**
 * Helper all-in-one: terima payload `qris` ATAU `image` (path/Buffer/URL), ubah ke QRIS dinamis,
 * dan opsional langsung render gambar kartu PNG (`withImage: true`).
 */
export async function createDynamicQris(options = {}) {
  _verifyWm();
  let staticQris = String(options.qris || '').trim();
  if (!staticQris && options.image) {
    const decoded = await readQrisImage(options.image);
    staticQris = decoded.qris;
  }
  if (!staticQris) {
    throw new Error('Wajib isi string payload `qris` atau `image` (path/Buffer/URL foto QRIS statis).');
  }

  const converted = convertToDynamic(staticQris, options);
  if (options.withImage) {
    const imageBuffer = await renderQrisCardPng(converted, {
      note: options.note,
      timestamp: options.timestamp
    });
    return { ...converted, imageBuffer };
  }
  return converted;
}

export default {
  meta,
  crc16ccitt,
  parseTlv,
  buildTlv,
  parseNominal,
  parseFee,
  formatRupiah,
  parseQris,
  convertToDynamic,
  readQrisImage,
  generateQrImage,
  renderQrisCardSvg,
  renderQrisCardPng,
  createDynamicQris
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const args = process.argv.slice(2);
  const cmd = (args[0] || '').toLowerCase();

  const pickFlag = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };

  (async () => {
    if (cmd === 'read' && args[1]) {
      const out = await readQrisImage(args[1]);
      console.log(JSON.stringify(out, null, 2));
      return;
    }

    if (cmd === 'parse' && args[1]) {
      const target = args[1];
      const payload =
        target.startsWith('000201') ? target : (await readQrisImage(target)).qris;
      console.log(JSON.stringify(parseQris(payload), null, 2));
      return;
    }

    if ((cmd === 'convert' || cmd === 'dynamic') && args[1] && args[2]) {
      const target = args[1];
      const amount = args[2];
      const fee = pickFlag('--fee');
      const note = pickFlag('--note');
      const reference = pickFlag('--ref');
      const outFile = pickFlag('--out');

      const opts = {
        ...(target.startsWith('000201') ? { qris: target } : { image: target }),
        amount,
        ...(fee ? { fee } : {}),
        ...(reference ? { reference } : {}),
        ...(note ? { note } : {}),
        withImage: Boolean(outFile)
      };

      const res = await createDynamicQris(opts);
      if (outFile && res.imageBuffer) {
        fs.writeFileSync(outFile, res.imageBuffer);
      }
      const { imageBuffer, ...jsonOut } = res;
      if (outFile) jsonOut.savedImage = path.resolve(outFile);
      console.log(JSON.stringify(jsonOut, null, 2));
      return;
    }

    console.log(
      JSON.stringify(
        {
          meta,
          usage: [
            'node qris.js read <path_atau_url_foto_qris>',
            'node qris.js parse <string_qris_atau_foto_qris>',
            'node qris.js convert <string_qris_atau_foto_qris> <nominal> [--fee 1500|2%] [--note "Kopi"] [--out card.png]'
          ]
        },
        null,
        2
      )
    );
  })().catch((err) => {
    console.error('[qris]', err?.message || err);
    process.exit(1);
  });
}
