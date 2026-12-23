/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/akinator.js
// Standalone ESM scraper & client Akinator Mobile API v9 (com.digidust.elokence.akinator.freemium v9.1.22)
// Tanpa Cloudflare, tanpa browser, langsung ke REST JSON engine Elokence (multi-bahasa & multi-tema).

import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'akinator',
  description:
    'Client & scraper Akinator Mobile API v9 (direct JSON engine tanpa Cloudflare): multi-bahasa (ID/EN/JP/dll), multi-tema (karakter/hewan/objek/film), jawab, undo, tebak, lanjut, & konfirmasi',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d898cfca73b1b6c5aec5d5799e327a');
const LB_BASE = _ORIG.value;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(LB_BASE)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const MOBILE_UA = 'okhttp/4.12.0';
const MEDIA_ID = '14';
const MEDIA_FOOTPRINT = 'cd8e6509f3420878e18d75b9831b317f';
const PARTNER_ID = '410';
const CLIENT_VERSION = '9.1.22 (406)';
const HTTP_TIMEOUT = 20_000;
const INSTANCE_CACHE_TTL_MS = 15 * 60 * 1000;

export const SUBJECT_ALIASES = Object.freeze({
  '1': 1,
  char: 1,
  character: 1,
  characters: 1,
  karakter: 1,
  orang: 1,
  tokoh: 1,
  '2': 2,
  obj: 2,
  object: 2,
  objects: 2,
  benda: 2,
  barang: 2,
  '7': 7,
  place: 7,
  places: 7,
  tempat: 7,
  '13': 13,
  movie: 13,
  movies: 13,
  film: 13,
  tv: 13,
  '14': 14,
  animal: 14,
  animals: 14,
  hewan: 14,
  binatang: 14
});

export const LANG_ALIASES = Object.freeze({
  id: 'id',
  indo: 'id',
  indonesia: 'id',
  en: 'en',
  eng: 'en',
  english: 'en',
  inggris: 'en',
  jp: 'jp',
  ja: 'jp',
  japan: 'jp',
  jepang: 'jp',
  kr: 'kr',
  ko: 'kr',
  korea: 'kr',
  cn: 'cn',
  zh: 'cn',
  china: 'cn',
  ar: 'ar',
  arab: 'ar',
  de: 'de',
  es: 'es',
  fa: 'fa',
  fr: 'fr',
  il: 'il',
  it: 'it',
  nl: 'nl',
  pl: 'pl',
  pt: 'pt',
  ru: 'ru',
  tr: 'tr',
  vi: 'vi'
});

export const ANSWER_CODES = Object.freeze({
  YES: 0,
  NO: 1,
  DONT_KNOW: 2,
  PROBABLY: 3,
  PROBABLY_NOT: 4
});

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': MOBILE_UA,
    Accept: 'application/json,text/xml,*/*'
  },
  validateStatus: () => true
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

const _instanceCache = new Map();

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function pickXmlTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeXmlEntities(m[1]) : '';
}

function parseInstancesXml(xml) {
  const list = [];
  for (const m of String(xml || '').matchAll(/<INSTANCE>([\s\S]*?)<\/INSTANCE>/gi)) {
    const b = m[1];
    const baseUrl = pickXmlTag(b, 'URL_BASE_WS2').replace(/\/+$/, '');
    if (!baseUrl) continue;

    const candBlock = (b.match(/<CANDIDATS2>([\s\S]*?)<\/CANDIDATS2>/i) || [])[1] || '';
    const candidates = [...candBlock.matchAll(/<URL>([\s\S]*?)<\/URL>/gi)]
      .map((u) => decodeXmlEntities(u[1]).replace(/\/+$/, ''))
      .filter(Boolean);
    if (!candidates.includes(baseUrl)) candidates.unshift(baseUrl);

    list.push({
      serviceId: pickXmlTag(b, 'SERVICE_ID'),
      lang: pickXmlTag(b, 'LANG_ID').toLowerCase(),
      subjectId: Number(pickXmlTag(b, 'SUBJ_ID')) || 1,
      subjectLabel: pickXmlTag(b, 'SUBJ_LABEL'),
      subjectName: pickXmlTag(b, 'TRANSLATED_SUBJECT_NAME') || pickXmlTag(b, 'SUBJ_LABEL'),
      baseUrl,
      candidates: [...new Set(candidates)],
      engineVersion: pickXmlTag(b, 'ENGINE_VERSION'),
      state: pickXmlTag(b, 'STATE') || 'OK'
    });
  }
  return list;
}

export async function getInstances(options = {}) {
  _verifyWm();
  const country = String(options.country || 'ID').toUpperCase();
  const force = Boolean(options.force);
  const cached = _instanceCache.get(country);
  if (!force && cached && Date.now() - cached.fetchedAt < INSTANCE_CACHE_TTL_MS) {
    return cached.instances;
  }

  const url = `${LB_BASE}/ws/instances_v3.php?media_id=${encodeURIComponent(MEDIA_ID)}&footprint=${encodeURIComponent(MEDIA_FOOTPRINT)}&code_pays=${encodeURIComponent(country)}&mode=https`;
  const res = await http.get(url, { responseType: 'text' });
  if (res.status < 200 || res.status >= 300 || !res.data) {
    throw new Error(`Gagal mengambil daftar server Akinator (HTTP ${res.status})`);
  }
  const instances = parseInstancesXml(res.data);
  if (!instances.length) {
    throw new Error('Daftar server Akinator kosong atau gagal diparsing.');
  }
  _instanceCache.set(country, { fetchedAt: Date.now(), instances });
  return instances;
}

export async function resolveInstance({ lang = 'id', subject = 'characters', country = 'ID' } = {}) {
  const instances = await getInstances({ country });
  const normLang = LANG_ALIASES[String(lang || 'id').toLowerCase().trim()] || String(lang || 'id').toLowerCase().trim();
  const normSubj = SUBJECT_ALIASES[String(subject ?? '1').toLowerCase().trim()] ?? (Number(subject) || 1);

  let match = instances.find((i) => i.lang === normLang && i.subjectId === normSubj && i.state === 'OK');
  if (!match) {
    match = instances.find((i) => i.lang === normLang && i.subjectId === normSubj);
  }
  if (!match && normSubj !== 1) {
    // Jika bahasa pilihan tidak punya tema selain karakter (misal ID hanya punya karakter),
    // fallback ke bahasa Inggris untuk tema tersebut agar tetap bisa dimainkan.
    const enTheme = instances.find((i) => i.lang === 'en' && i.subjectId === normSubj);
    if (enTheme) return { ...enTheme, fallbackNote: `Tema ${enTheme.subjectName} memakai bahasa EN` };
  }
  if (!match) {
    match = instances.find((i) => i.lang === normLang && i.subjectId === 1);
  }
  if (!match) {
    const langs = [...new Set(instances.map((i) => i.lang))].join(', ');
    throw new Error(`Server Akinator untuk bahasa '${lang}' / tema '${subject}' tidak ditemukan. Bahasa tersedia: ${langs}`);
  }
  return match;
}

export function parseAnswerInput(raw) {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 4) {
    return raw;
  }
  const s = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[!?.]+$/g, '')
    .replace(/\s+/g, ' ');
  if (!s) return null;

  // Support angka 1-5 (natural untuk chat user) & 0
  if (s === '1' || s === 'ya' || s === 'iya' || s === 'yes' || s === 'y' || s === 'betul' || s === 'benar' || s === 'hooh' || s === 'yup' || s === 'iy') {
    return ANSWER_CODES.YES;
  }
  if (s === '2' || s === 'tidak' || s === 'tdk' || s === 'no' || s === 'n' || s === 'ga' || s === 'gak' || s === 'nggak' || s === 'ngga' || s === 'enggak' || s === 'bukan' || s === 'salah') {
    return ANSWER_CODES.NO;
  }
  if (s === '3' || s === 'tidak tahu' || s === 'tidaktahu' || s === 'gatau' || s === 'ga tau' || s === 'gak tau' || s === 'kurang tau' || s === 'idk' || s === 'dont know' || s === "don't know" || s === 'entah' || s === 'bingung') {
    return ANSWER_CODES.DONT_KNOW;
  }
  if (s === '4' || s === 'mungkin' || s === 'mungkin ya' || s === 'mungkin iya' || s === 'probably' || s === 'maybe' || s === 'kayaknya' || s === 'keknya' || s === 'sepertinya') {
    return ANSWER_CODES.PROBABLY;
  }
  if (s === '5' || s === 'mungkin tidak' || s === 'mungkin enggak' || s === 'mungkin gak' || s === 'probably not' || s === 'kayaknya nggak' || s === 'kayaknya ga' || s === 'kemungkinan tidak') {
    return ANSWER_CODES.PROBABLY_NOT;
  }
  return null;
}

async function postForm(baseUrl, endpoint, params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null) body.append(k, String(v));
  }
  const res = await http.post(`${baseUrl}/${endpoint.replace(/^\/+/, '')}`, body.toString(), {
    headers: {
      'User-Agent': MOBILE_UA,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });
  const data = typeof res.data === 'string' ? (() => { try { return JSON.parse(res.data); } catch { return { raw: res.data }; } })() : res.data;
  if (res.status < 200 || res.status >= 300 || data?.error) {
    const errType = data?.error?.type || data?.error?.message || `HTTP ${res.status}`;
    const err = new Error(`Akinator API error (${endpoint}): ${errType}`);
    err.status = res.status;
    err.apiError = data?.error || null;
    throw err;
  }
  return data;
}

export class AkinatorSession {
  constructor(init = {}) {
    this.sessionId = init.sessionId || '';
    this.baseUrl = init.baseUrl || '';
    this.lang = init.lang || 'id';
    this.subjectId = init.subjectId || 1;
    this.subjectLabel = init.subjectLabel || 'characters';
    this.subjectName = init.subjectName || 'Karakter';
    this.fallbackNote = init.fallbackNote || '';
    this.childMode = Boolean(init.childMode);
    this.origin = init.origin || 'ID';
    this.deviceId = init.deviceId || crypto.randomUUID();

    this.engineStep = init.engineStep || 1;
    this.questionStep = init.questionStep || 0;
    this.hasQuestion = init.hasQuestion ?? 1;
    this.question = init.question || '';
    this.questionId = init.questionId || null;
    this.answers = Array.isArray(init.answers) ? init.answers : ['Iya', 'Tidak', 'Tidak tahu', 'Mungkin', 'Mungkin tidak'];
    this.trouvitude = Number(init.trouvitude) || 0;
    this.trouvitudeGain = Number(init.trouvitudeGain) || 0;

    this.mode = init.mode || 'question'; // 'question' | 'guess' | 'finished'
    this.guessCount = init.guessCount || 0;
    this.lastGuessStep = init.lastGuessStep ?? -10;
    this.toplist = Array.isArray(init.toplist) ? init.toplist : [];
    this.currentGuess = init.currentGuess || null;
    this.terminateInfo = init.terminateInfo || null;
  }

  _applyStepInfo(info) {
    if (!info) return;
    this.hasQuestion = info.hasQuestion ?? 1;
    this.question = info.question || '';
    this.questionId = info.questionId ?? null;
    if (Array.isArray(info.answers) && info.answers.length) {
      this.answers = info.answers;
    }
    this.trouvitude = Number(info.trouvitude) || 0;
    this.trouvitudeGain = Number(info.trouvitudeGain) || 0;
  }

  shouldPropose() {
    if (this.mode !== 'question') return false;
    if (this.hasQuestion === 0 || this.questionStep >= 79) return true;
    const sinceLast = this.questionStep - this.lastGuessStep;
    if (this.guessCount === 0) {
      return (this.trouvitude >= 80 && this.questionStep >= 3) || this.trouvitude >= 95;
    }
    if (this.guessCount === 1) {
      return this.trouvitude >= 85 && sinceLast >= 5;
    }
    return this.trouvitude >= 90 && sinceLast >= 5;
  }

  async answer(answerCode) {
    const code = parseAnswerInput(answerCode);
    if (code === null) {
      throw new Error(`Jawaban tidak valid: '${answerCode}'. Gunakan 0-4 atau 1-5 / ya / tidak / tidak tahu / mungkin / mungkin tidak.`);
    }
    if (this.mode !== 'question') {
      throw new Error(`Sesi tidak sedang menunggu jawaban pertanyaan (mode: ${this.mode}).`);
    }
    const data = await postForm(this.baseUrl, `game/sessions/${this.sessionId}/answer-question`, {
      queue_prio: '0',
      step: String(this.engineStep),
      answer: String(code)
    });
    this.engineStep += 1;
    this.questionStep += 1;
    this._applyStepInfo(data.result);
    return this.getState();
  }

  async cancelLastAnswer() {
    if (this.questionStep <= 0) {
      throw new Error('Sudah di pertanyaan pertama, tidak bisa kembali lagi.');
    }
    if (this.mode !== 'question') {
      throw new Error('Tidak bisa undo saat sedang tahap tebakan atau selesai.');
    }
    const data = await postForm(this.baseUrl, `game/sessions/${this.sessionId}/cancel-last-answer`, {
      queue_prio: '0',
      step: String(this.engineStep)
    });
    this.engineStep += 1;
    this.questionStep = Math.max(0, this.questionStep - 1);
    this._applyStepInfo(data.result);
    return this.getState();
  }

  async propose(size = 3) {
    const data = await postForm(this.baseUrl, `game/sessions/${this.sessionId}/set-and-get-toplist`, {
      queue_prio: '0',
      step: String(this.engineStep),
      size: String(Math.max(1, Math.min(10, Number(size) || 3))),
      add_question_mode: '0',
      trappable_user: '0'
    });
    this.engineStep += 1;
    const objects = (data?.result?.objects || []).map((o) => ({
      name: o.name || 'Tidak diketahui',
      description: o.description || '',
      proba: Number(o.proba) || 0,
      probabilityPercent: Math.round((Number(o.proba) || 0) * 1000) / 10,
      ramId: o.ramId,
      baseId: o.baseId,
      awardId: o.awardId,
      picturePath: o.picturePath || '',
      pictureUrl: o.absolutePicturePath || ''
    }));
    if (!objects.length) {
      throw new Error('Akinator belum menemukan kandidat yang cocok.');
    }
    this.toplist = objects;
    this.currentGuess = objects[0];
    this.guessCount += 1;
    this.lastGuessStep = this.questionStep;
    this.mode = 'guess';
    return this.getState();
  }

  async confirmGuess(ramId) {
    const targetRamId = ramId ?? this.currentGuess?.ramId;
    if (targetRamId === undefined || targetRamId === null) {
      throw new Error('Tidak ada tebakan aktif untuk dikonfirmasi.');
    }
    const data = await postForm(this.baseUrl, `game/sessions/${this.sessionId}/terminate-from-toplist`, {
      queue_prio: '0',
      step: String(this.engineStep),
      jackpot: '1',
      ram_id: String(targetRamId),
      user_id: ''
    });
    this.engineStep += 1;
    this.mode = 'finished';
    this.terminateInfo = data?.result || {};
    return this.getState();
  }

  async declineGuessAndContinue() {
    if (this.mode !== 'guess') {
      throw new Error('Tidak ada tebakan aktif untuk ditolak.');
    }
    await postForm(this.baseUrl, `game/sessions/${this.sessionId}/decline-toplist`, {
      queue_prio: '0',
      step: String(this.engineStep)
    });
    this.engineStep += 1;

    const res = await postForm(this.baseUrl, `game/sessions/${this.sessionId}/resume`, {
      queue_prio: '0',
      step: String(this.engineStep),
      ft_question_filter: ''
    });
    this.engineStep += 1;
    this.mode = 'question';
    this.currentGuess = null;
    this._applyStepInfo(res?.result);
    return this.getState();
  }

  getState() {
    return {
      sessionId: this.sessionId,
      baseUrl: this.baseUrl,
      lang: this.lang,
      subjectId: this.subjectId,
      subjectLabel: this.subjectLabel,
      subjectName: this.subjectName,
      fallbackNote: this.fallbackNote,
      childMode: this.childMode,
      mode: this.mode,
      step: this.questionStep,
      questionNumber: this.questionStep + 1,
      engineStep: this.engineStep,
      hasQuestion: this.hasQuestion,
      question: this.question,
      questionId: this.questionId,
      answers: this.answers,
      progression: Math.round(this.trouvitude * 100) / 100,
      shouldPropose: this.shouldPropose(),
      guessCount: this.guessCount,
      currentGuess: this.currentGuess,
      toplist: this.toplist,
      terminateInfo: this.terminateInfo
    };
  }
}

export async function createSession(options = {}) {
  _verifyWm();
  const lang = options.lang || 'id';
  const subject = options.subject || 'characters';
  const country = String(options.country || 'ID').toUpperCase();
  const childMode = Boolean(options.childMode);
  const deviceId = options.deviceId || crypto.randomUUID();

  const inst = await resolveInstance({ lang, subject, country });
  const payload = {
    queue_prio: '0',
    partner_id: PARTNER_ID,
    device_id: deviceId,
    session_prio: '1',
    client_version: CLIENT_VERSION,
    sensitivity_mode: childMode ? '3' : '1',
    learning_mode: '0',
    origin: country,
    ft_hard_constraint: "ETAT<>'AV'"
  };

  let lastErr = null;
  for (const candUrl of inst.candidates) {
    try {
      const data = await postForm(candUrl, 'game/sessions', payload);
      const result = data?.result;
      if (!result?.sessionId || !result?.stepInformation) {
        throw new Error('Response start session tidak lengkap.');
      }
      const stepInfo = result.stepInformation;
      return new AkinatorSession({
        sessionId: result.sessionId,
        baseUrl: candUrl,
        lang: inst.lang,
        subjectId: inst.subjectId,
        subjectLabel: inst.subjectLabel,
        subjectName: inst.subjectName,
        fallbackNote: inst.fallbackNote || '',
        childMode,
        origin: country,
        deviceId,
        engineStep: 1,
        questionStep: 0,
        hasQuestion: stepInfo.hasQuestion,
        question: stepInfo.question,
        questionId: stepInfo.questionId,
        answers: stepInfo.answers,
        trouvitude: stepInfo.trouvitude,
        trouvitudeGain: stepInfo.trouvitudeGain,
        mode: 'question'
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Semua server Akinator gagal dihubungi.');
}

export default {
  meta,
  SUBJECT_ALIASES,
  LANG_ALIASES,
  ANSWER_CODES,
  getInstances,
  resolveInstance,
  parseAnswerInput,
  createSession,
  AkinatorSession
};

// Optional CLI runner:
//   node scrape/akinator.js list
//   node scrape/akinator.js test [lang] [subject]
const _isDirect = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (_isDirect) {
  const mode = (process.argv[2] || 'test').toLowerCase();
  (async () => {
    if (mode === 'list') {
      const list = await getInstances();
      console.log(JSON.stringify(list, null, 2));
      return;
    }
    const lang = process.argv[3] || 'id';
    const subject = process.argv[4] || 'characters';
    const session = await createSession({ lang, subject });
    console.log('START:', JSON.stringify(session.getState(), null, 2));
    await session.answer('ya');
    console.log('AFTER YES:', JSON.stringify(session.getState(), null, 2));
    await session.cancelLastAnswer();
    console.log('AFTER UNDO:', JSON.stringify(session.getState(), null, 2));
  })().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
