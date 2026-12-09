/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/xmzai.js
// Standalone scraper & client XMZ AI (ai.xemzz.web.id): daftar model & multiplier token, config/status, statistik global & harian, detail model, serta chat API (dengan API key sk-xmz-)

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'xmzai',
  description: 'Scraper & client XMZ AI (ai.xemzz.web.id): daftar model, harga token, status/config, statistik global & harian, serta chat via API key',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d593cfd77ab3a7daeed1d535d33473');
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
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'application/json,text/plain,*/*'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function formatApiError(err, fallback) {
  const msg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || fallback;
  const status = err?.response?.status;
  return new Error(status ? `[HTTP ${status}] ${msg}` : msg);
}

function normalizeModel(cfgModel = {}, v1Model = {}) {
  const id = cfgModel.id || v1Model.id || '';
  const maintenance = Boolean(cfgModel.maintenance) || (v1Model.status && v1Model.status !== 'active');
  return {
    id,
    name: cfgModel.name || v1Model.name || id,
    owner: cfgModel.owner || v1Model.owned_by || null,
    description: cfgModel.desc || '',
    contextLength: cfgModel.context ?? v1Model.context_length ?? null,
    pricing: {
      inputMultiplier: cfgModel.in ?? v1Model.pricing?.input_multiplier ?? null,
      outputMultiplier: cfgModel.out ?? v1Model.pricing?.output_multiplier ?? null
    },
    vision: Boolean(cfgModel.vision ?? v1Model.vision),
    maxImages: cfgModel.max_images ?? null,
    uncensored: Boolean(cfgModel.uncensored),
    dailyLimit: cfgModel.daily_limit ?? v1Model.daily_limit ?? null,
    status: v1Model.status || (maintenance ? 'maintenance' : 'active'),
    maintenance,
    maintenanceLabel: cfgModel.maintenance_label ?? v1Model.maintenance_label ?? null
  };
}

export async function getConfig() {
  try {
    const { data } = await http.get(`${BASE_URL}/api/config`);
    const models = Array.isArray(data?.models) ? data.models.map((m) => normalizeModel(m)) : [];
    return {
      name: data?.name || 'XMZ AI',
      siteUrl: data?.site_url || BASE_URL,
      baseUrl: data?.base_url || `${BASE_URL}/v1`,
      devUrl: data?.dev_url || null,
      keyPrefix: data?.key_prefix || 'sk-xmz-',
      weeklyQuota: data?.weekly_quota ?? null,
      referralBonus: data?.referral_bonus ?? null,
      referralMax: data?.referral_max ?? null,
      ratePerMin: data?.rate_per_min ?? null,
      announcement: data?.announcement || null,
      apiMaintenance: data?.api_maintenance || null,
      popup: data?.popup || null,
      totalModels: models.length,
      models
    };
  } catch (err) {
    throw formatApiError(err, 'Gagal mengambil config XMZ AI.');
  }
}

export async function getModels({ owner, search, activeOnly = false, uncensored } = {}) {
  try {
    const [cfgRes, v1Res] = await Promise.all([
      http.get(`${BASE_URL}/api/config`),
      http.get(`${BASE_URL}/v1/models`).catch(() => ({ data: { data: [] } }))
    ]);

    const cfgModels = Array.isArray(cfgRes.data?.models) ? cfgRes.data.models : [];
    const v1List = Array.isArray(v1Res.data?.data) ? v1Res.data.data : [];
    const v1Map = new Map(v1List.map((m) => [m.id, m]));

    const seen = new Set();
    let models = [];

    for (const cm of cfgModels) {
      seen.add(cm.id);
      models.push(normalizeModel(cm, v1Map.get(cm.id)));
    }
    for (const vm of v1List) {
      if (!seen.has(vm.id)) models.push(normalizeModel({}, vm));
    }

    if (owner) {
      const o = String(owner).trim().toLowerCase();
      models = models.filter((m) => String(m.owner || '').toLowerCase() === o);
    }
    if (search) {
      const q = String(search).trim().toLowerCase();
      models = models.filter((m) =>
        `${m.id} ${m.name} ${m.owner || ''} ${m.description}`.toLowerCase().includes(q)
      );
    }
    if (activeOnly) {
      models = models.filter((m) => !m.maintenance && m.status === 'active');
    }
    if (typeof uncensored === 'boolean') {
      models = models.filter((m) => m.uncensored === uncensored);
    }

    return {
      source: `${BASE_URL}/v1/models`,
      checkedAt: new Date().toISOString(),
      total: models.length,
      models
    };
  } catch (err) {
    throw formatApiError(err, 'Gagal mengambil daftar model XMZ AI.');
  }
}

export async function getStats() {
  try {
    const { data } = await http.get(`${BASE_URL}/api/stats`);
    return {
      checkedAt: new Date().toISOString(),
      users: data?.users ?? 0,
      keys: data?.keys ?? 0,
      referrals: data?.referrals ?? 0,
      requests: data?.requests ?? 0,
      tokens: data?.tokens ?? 0,
      promptTokens: data?.prompt_tokens ?? 0,
      completionTokens: data?.completion_tokens ?? 0,
      successRate: data?.success_rate ?? null,
      last24h: data?.last_24h ?? 0,
      byModel: Array.isArray(data?.by_model) ? data.by_model : [],
      daily: Array.isArray(data?.daily) ? data.daily : []
    };
  } catch (err) {
    throw formatApiError(err, 'Gagal mengambil statistik XMZ AI.');
  }
}

export async function getModelDetail(modelQuery) {
  const q = String(modelQuery || '').trim().toLowerCase();
  if (!q) throw new Error('Parameter modelId wajib diisi.');

  const [{ models }, stats] = await Promise.all([getModels(), getStats()]);
  const found =
    models.find((m) => m.id.toLowerCase() === q) ||
    models.find((m) => m.name.toLowerCase() === q) ||
    models.find((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q));

  if (!found) {
    throw new Error(`Model "${modelQuery}" tidak ditemukan. Model tersedia: ${models.map((m) => m.id).join(', ')}`);
  }

  const statRow = stats.byModel.find((r) => r.model === found.id) || { model: found.id, requests: 0, tokens: 0 };
  const totalReq = stats.byModel.reduce((acc, r) => acc + Number(r.requests || 0), 0);

  return {
    ...found,
    usageStats: {
      requests: statRow.requests || 0,
      tokens: statRow.tokens || 0,
      requestSharePercent: totalReq > 0 ? Number(((statRow.requests / totalReq) * 100).toFixed(2)) : 0
    }
  };
}

export async function getOverview() {
  const [config, stats] = await Promise.all([getConfig(), getStats()]);
  const activeModels = config.models.filter((m) => !m.maintenance).length;
  return {
    checkedAt: new Date().toISOString(),
    name: config.name,
    siteUrl: config.siteUrl,
    baseUrl: config.baseUrl,
    devUrl: config.devUrl,
    announcement: config.announcement,
    apiMaintenance: config.apiMaintenance,
    quota: {
      weeklyQuota: config.weeklyQuota,
      referralBonus: config.referralBonus,
      referralMax: config.referralMax,
      ratePerMin: config.ratePerMin
    },
    stats: {
      users: stats.users,
      keys: stats.keys,
      referrals: stats.referrals,
      requests: stats.requests,
      tokens: stats.tokens,
      successRate: stats.successRate,
      last24h: stats.last24h
    },
    modelsSummary: {
      total: config.totalModels,
      active: activeModels,
      maintenance: config.totalModels - activeModels,
      ids: config.models.map((m) => m.id)
    },
    topModels: stats.byModel.slice(0, 5)
  };
}

export async function chat({
  prompt,
  messages,
  model = 'deepseek-v4-flash',
  system,
  maxTokens,
  temperature,
  apiKey = process.env.XMZ_API_KEY
} = {}) {
  const key = String(apiKey || '').trim();
  if (!key) {
    throw new Error('API key XMZ AI wajib diisi (format sk-xmz-...). Login di https://ai.xemzz.web.id untuk membuat API key, lalu kirim lewat opsi apiKey atau env XMZ_API_KEY.');
  }

  let msgList = Array.isArray(messages) ? [...messages] : [];
  if (!msgList.length) {
    if (!String(prompt || '').trim()) {
      throw new Error('Parameter prompt atau messages wajib diisi.');
    }
    if (system) msgList.push({ role: 'system', content: String(system) });
    msgList.push({ role: 'user', content: String(prompt) });
  }

  const payload = {
    model,
    messages: msgList,
    stream: false
  };
  if (Number(maxTokens) > 0) payload.max_tokens = Number(maxTokens);
  if (typeof temperature === 'number' && !Number.isNaN(temperature)) payload.temperature = temperature;

  try {
    const { data } = await http.post(`${BASE_URL}/v1/chat/completions`, payload, {
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      }
    });
    const choice = data?.choices?.[0] || {};
    return {
      id: data?.id || null,
      model: data?.model || model,
      reply: choice?.message?.content || '',
      reasoning: choice?.message?.reasoning_content || null,
      finishReason: choice?.finish_reason || null,
      usage: data?.usage || null,
      xmz: data?.xmz || null
    };
  } catch (err) {
    throw formatApiError(err, 'Gagal melakukan chat ke XMZ AI.');
  }
}

export async function getAccount({ cookie = process.env.XMZ_COOKIE } = {}) {
  const rawCookie = String(cookie || '').trim();
  if (!rawCookie) {
    throw new Error('Cookie sesi XMZ AI wajib diisi lewat opsi cookie atau env XMZ_COOKIE.');
  }
  try {
    const headers = { Cookie: rawCookie };
    const [meRes, statsRes] = await Promise.all([
      http.get(`${BASE_URL}/api/me`, { headers }),
      http.get(`${BASE_URL}/api/me/stats`, { headers }).catch(() => ({ data: null }))
    ]);
    return {
      checkedAt: new Date().toISOString(),
      account: meRes.data,
      stats: statsRes.data
    };
  } catch (err) {
    throw formatApiError(err, 'Gagal mengambil data akun XMZ AI.');
  }
}

export default {
  meta,
  getConfig,
  getModels,
  getModelDetail,
  getStats,
  getOverview,
  chat,
  getAccount
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const args = process.argv.slice(2);
  const cmd = (args[0] || 'overview').toLowerCase();

  const pickFlag = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };

  (async () => {
    let out;
    if (cmd === 'config') {
      out = await getConfig();
    } else if (cmd === 'models') {
      out = await getModels({ search: args[1] });
    } else if (cmd === 'model' || cmd === 'detail') {
      out = await getModelDetail(args[1] || 'deepseek-v4-flash');
    } else if (cmd === 'stats') {
      out = await getStats();
    } else if (cmd === 'chat') {
      const model = pickFlag('--model') || 'deepseek-v4-flash';
      const apiKey = pickFlag('--key') || process.env.XMZ_API_KEY;
      const filtered = [];
      for (let i = 1; i < args.length; i++) {
        if (args[i] === '--model' || args[i] === '--key') {
          i++;
          continue;
        }
        filtered.push(args[i]);
      }
      out = await chat({ prompt: filtered.join(' '), model, apiKey });
    } else if (cmd === 'account') {
      out = await getAccount({ cookie: pickFlag('--cookie') || process.env.XMZ_COOKIE });
    } else {
      out = await getOverview();
    }
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[xmzai]', err?.message || err);
    process.exit(1);
  });
}
