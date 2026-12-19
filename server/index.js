import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { store } from './store.js';
import { categories as seedCategories } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// 本地上传目录：陪玩师相册图片落盘到 public/uploads，前端可直接通过 /uploads 访问
const uploadsDir = path.join(root, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

const ok = (res, data) => res.json({ ok: true, data });
const fail = (res, status, message) => res.status(status).json({ ok: false, error: message });

// 统一的本地日期与积分发放工具：签到、预约完成奖励共用同一套流水格式
function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function logTime(date = new Date()) {
  return `${localDateKey(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

// 积分有效期：普通积分「当年获取、次年 12 月 31 日过期」；活动赠送积分按天数过期
function computeExpireAt(rules, activity = false) {
  const now = new Date();
  const dayEnd = (d) => `${localDateKey(d)} 23:59:59`;
  if (activity) return dayEnd(new Date(now.getTime() + (Number(rules.activityExpireDays) || 90) * 86400000));
  if (rules.expireMode === 'days') return dayEnd(new Date(now.getTime() + (Number(rules.expireDays) || 365) * 86400000));
  return `${now.getFullYear() + 1}-12-31 23:59:59`;
}

// 当月已获取积分（用于月度上限）。人工补发等不受上限约束的发放不占用额度
function monthEarned(userId, monthPrefix) {
  return (store.db.pointLogs || [])
    .filter((l) => l.userId === userId && l.type === 'earn' && !l.capIgnored && String(l.time || '').startsWith(monthPrefix))
    .reduce((sum, l) => sum + (Number(l.change) || 0), 0);
}

// 发放积分：同时累加成长值（只增不减）、写入到期时间、遵守月度上限
function awardPoints(user, amount, ref, admin = 'system', opts = {}) {
  const delta = Math.trunc(Number(amount) || 0);
  if (!user || delta <= 0) return null;
  const rules = normalizePointRules(store.db.pointRules || {});
  let granted = delta;
  if (!opts.ignoreCap && rules.monthlyCap > 0) {
    granted = Math.max(0, Math.min(delta, rules.monthlyCap - monthEarned(user.id, localDateKey().slice(0, 7))));
    if (granted <= 0) return null;
  }
  user.points = (user.points || 0) + granted;
  user.growth = (user.growth || 0) + granted;
  const log = {
    id: `pl-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
    userId: user.id,
    time: logTime(),
    type: 'earn',
    ref,
    change: granted,
    admin,
    source: opts.source || '',
    capIgnored: !!opts.ignoreCap,
    expireAt: opts.expireAt || computeExpireAt(rules, !!opts.activity),
    expired: false,
  };
  store.db.pointLogs = store.db.pointLogs || [];
  store.db.pointLogs.unshift(log);
  return log;
}

// 消耗积分：只扣可用余额，不影响成长值（花积分不降级）
function spendPoints(user, amount, ref, admin = 'system') {
  const delta = Math.trunc(Number(amount) || 0);
  if (!user || delta <= 0) return null;
  const actual = Math.min(delta, user.points || 0);
  if (actual <= 0) return null;
  user.points = (user.points || 0) - actual;
  const log = {
    id: `pl-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
    userId: user.id,
    time: logTime(),
    type: 'spend',
    ref,
    change: -actual,
    admin,
  };
  store.db.pointLogs = store.db.pointLogs || [];
  store.db.pointLogs.unshift(log);
  return log;
}

// 退还积分（订单取消/兑换取消）：不计入成长值，也不占用月度上限
function refundPoints(user, amount, ref, admin = 'system') {
  const delta = Math.trunc(Number(amount) || 0);
  if (!user || delta <= 0) return null;
  user.points = (user.points || 0) + delta;
  const log = {
    id: `pl-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
    userId: user.id,
    time: logTime(),
    type: 'refund',
    ref,
    change: delta,
    admin,
  };
  store.db.pointLogs = store.db.pointLogs || [];
  store.db.pointLogs.unshift(log);
  return log;
}

// 过期清扫：把已到期的获取流水转为「过期」扣减，每分钟最多执行一次
let lastExpireSweep = 0;
function expireSweep() {
  const now = Date.now();
  if (now - lastExpireSweep < 60000) return 0;
  lastExpireSweep = now;
  const logs = store.db.pointLogs || [];
  const nowStr = logTime();
  let expiredTotal = 0;
  for (const log of logs) {
    if (log.type !== 'earn' || !log.expireAt || log.expired) continue;
    if (String(log.expireAt) > nowStr) continue;
    log.expired = true;
    const user = (store.db.users || []).find((u) => u.id === log.userId);
    if (!user) continue;
    const amount = Math.min(Number(log.change) || 0, user.points || 0);
    if (amount <= 0) continue;
    user.points -= amount;
    logs.unshift({
      id: `pl-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
      userId: user.id,
      time: nowStr,
      type: 'expire',
      ref: `expire:${log.id}`,
      change: -amount,
      admin: 'system',
    });
    expiredTotal += amount;
  }
  if (expiredTotal > 0) store.persist();
  return expiredTotal;
}

// 即将到期的积分（用于提醒与展示）
function expiringPoints(userId, withinDays = 30) {
  const limit = logTime(new Date(Date.now() + withinDays * 86400000));
  const nowStr = logTime();
  return (store.db.pointLogs || [])
    .filter((l) => l.userId === userId && l.type === 'earn' && l.expireAt && !l.expired && String(l.expireAt) > nowStr && String(l.expireAt) <= limit)
    .reduce((sum, l) => sum + (Number(l.change) || 0), 0);
}

// 统一提取身份 token：兼容 Authorization 头、URL 查询参数与 Cookie
// 线上网关会过滤自定义请求头与查询参数，Cookie 是唯一可靠透传的载体
function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}
// 收集所有可能的 token 载体。线上网关会把 Authorization 头替换为自己的 token，
// 因此不能只取第一个，必须逐个尝试解析，取第一个校验通过的身份。
function tokenCandidates(req) {
  const list = [];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) list.push(header.slice(7));
  const q = req.query && (req.query._token || req.query.token);
  if (typeof q === 'string' && q) list.push(q);
  const c1 = readCookie(req, 'np_token');
  const c2 = readCookie(req, 'np_admin_token');
  if (c1) list.push(c1);
  if (c2) list.push(c2);
  return list;
}
function identity(req) {
  for (const t of tokenCandidates(req)) {
    const payload = store.parseToken(t);
    if (payload) return payload;
  }
  return null;
}

function auth(req, res, next) {
  const payload = identity(req);
  if (!payload) return fail(res, 401, '请先登录');
  const user = store.db.users.find((u) => u.id === payload.id);
  if (!user) return fail(res, 401, '登录状态已失效');
  if (user.status === 'disabled' && user.role !== 'admin') return fail(res, 403, '账号已被停用，请联系客服');
  expireSweep(); // 顺带清理到期积分（内部有频率限制）
  req.user = user;
  next();
}

function admin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return fail(res, 403, '需要管理员权限');
  next();
}

// 会话归属：登录用户用 user id，游客用浏览器 visitor id
function conversationOwner(req) {
  const payload = identity(req);
  if (payload) return `u:${payload.id}`;
  const vid = String((req.headers['x-visitor-id'] || '') || (req.query && req.query._vid) || readCookie(req, 'np_vid') || '').trim();
  return vid ? `v:${vid}` : null;
}

// ---------- 公共数据 ----------
app.get('/api/health', (_req, res) => ok(res, { status: 'ok', time: new Date().toISOString() }));

// 将菜单配置（可见性/排序/多语）与基础数据合并，供门户渲染
function mergeMenuItems(configs = [], baseList = [], extra = {}) {
  return configs
    .filter((c) => c.visible !== false)
    .map((c, i) => {
      const base = baseList.find((b) => b.id === c.id) || {};
      const item = { ...base, ...c, id: c.id, order: Number(c.order ?? i) };
      Object.entries(extra).forEach(([field, fallbackKey]) => {
        if (!item[field] && base[fallbackKey]) item[field] = { zh: base[fallbackKey] };
      });
      return item;
    })
    .sort((a, b) => a.order - b.order);
}

app.get('/api/bootstrap', (_req, res) => {
  const { categories, guides, places, reviews, siteMenus, placeBadges, homeBanner, currency } = store.db;
  const activePlaces = places.filter((p) => p.status === 'active');
  const menus = siteMenus || {};
  return ok(res, {
    categories: mergeMenuItems(menus.categories, categories, { label: 'name', short: 'short', icon: 'icon' }),
    guides: mergeMenuItems(menus.guides, guides, { label: 'title', desc: 'desc', tag: 'tag', icon: 'icon' }),
    placeBadges: (placeBadges || []).filter((b) => b.visible !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    homeBanner: homeBanner || null,
    currency: currency || null,
    siteMenus: {
      nav: (menus.nav || []).filter((n) => n.visible !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      sections: menus.sections || [],
    },
    stats: {
      places: activePlaces.length,
      reviews: reviews.length,
      districts: new Set(activePlaces.map((p) => p.district)).size,
    },
  });
});

app.get('/api/admin/menus', auth, admin, (_req, res) => ok(res, store.db.siteMenus));
app.put('/api/admin/menus', auth, admin, (req, res) => {
  const body = req.body || {};
  ['nav', 'categories', 'guides', 'sections'].forEach((key) => {
    if (Array.isArray(body[key])) store.db.siteMenus[key] = body[key];
  });
  store.persist();
  return ok(res, store.db.siteMenus);
});

// ---------- 管理员：卡片角标标签库 ----------
const normalizeBadge = (body = {}) => {
  const label = {};
  ['zh', 'ko', 'ja'].forEach((lang) => {
    const v = body.label?.[lang];
    label[lang] = v === undefined ? '' : String(v).trim();
  });
  return {
    id: String(body.id || '').trim(),
    label,
    tone: ['hot', 'late', 'new', 'star', 'purple', 'green', 'blue', 'orange'].includes(body.tone) ? body.tone : 'hot',
    visible: body.visible !== false,
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : 99,
  };
};

app.get('/api/admin/badges', auth, admin, (_req, res) => ok(res, store.db.placeBadges));
app.put('/api/admin/badges', auth, admin, (req, res) => {
  const body = req.body || {};
  if (!Array.isArray(body.badges)) return fail(res, 400, '标签数据格式不正确');
  const seen = new Set();
  const list = body.badges.map((item) => {
    const badge = normalizeBadge(item);
    if (!badge.id) badge.id = `badge-${crypto.randomUUID().slice(0, 8)}`;
    if (seen.has(badge.id)) badge.id = `${badge.id}-${crypto.randomUUID().slice(0, 4)}`;
    seen.add(badge.id);
    return badge;
  });
  store.db.placeBadges = list;
  store.persist();
  return ok(res, store.db.placeBadges);
});

app.get('/api/promo', (_req, res) => ok(res, store.db.promo));

app.patch('/api/admin/promo', auth, admin, (req, res) => {
  const current = store.db.promo;
  const body = req.body || {};
  const textFields = ['eyebrow', 'title', 'caption', 'skip', 'play', 'pause', 'soundOn', 'soundOff', 'enter'];
  if (body.enabled !== undefined) current.enabled = Boolean(body.enabled);
  if (body.frequency !== undefined && ['always', 'daily', 'weekly', 'once'].includes(body.frequency)) {
    current.frequency = body.frequency;
  }
  if (body.videoUrl !== undefined) current.videoUrl = String(body.videoUrl).trim();
  textFields.forEach((field) => {
    if (!body[field]) return;
    ['zh', 'ko', 'ja'].forEach((lang) => {
      if (body[field][lang] !== undefined) {
        if (!current[field] || typeof current[field] !== 'object') current[field] = {};
        current[field][lang] = String(body[field][lang]);
      }
    });
  });
  store.persist();
  return ok(res, current);
});

// ---------- 首页大图轮播 ----------
const normalizeI18nText = (value, fallback = '') => {
  const out = {};
  ['zh', 'ko', 'ja'].forEach((lang) => {
    const v = value?.[lang];
    out[lang] = v === undefined || v === null ? fallback : String(v);
  });
  return out;
};

const normalizeBanner = (body = {}) => {
  const clamp = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const slides = Array.isArray(body.slides) ? body.slides : [];
  return {
    enabled: body.enabled !== false,
    interval: clamp(body.interval, 1500, 20000, 4500),
    slides: slides.map((s, i) => ({
      id: String(s.id || `banner-${i + 1}`).trim(),
      visible: s.visible !== false,
      placeId: String(s.placeId || '').trim(),
      imageUrl: String(s.imageUrl || '').trim(),
      imageSettings: {
        fit: s.imageSettings?.fit === 'contain' ? 'contain' : 'cover',
        x: clamp(s.imageSettings?.x, 0, 100, 50),
        y: clamp(s.imageSettings?.y, 0, 100, 50),
      },
      eyebrow: normalizeI18nText(s.eyebrow, 'ROYAL GARDEN'),
      title: normalizeI18nText(s.title),
      subtitle: normalizeI18nText(s.subtitle),
      ctaText: normalizeI18nText(s.ctaText),
      ctaLink: String(s.ctaLink || '/places').trim() || '/places',
    })),
  };
};

app.get('/api/banner', (_req, res) => ok(res, store.db.homeBanner));
app.get('/api/admin/banner', auth, admin, (_req, res) => ok(res, store.db.homeBanner));
app.put('/api/admin/banner', auth, admin, (req, res) => {
  if (!req.body || !Array.isArray(req.body.slides)) return fail(res, 400, '轮播数据格式不正确');
  store.db.homeBanner = normalizeBanner(req.body);
  store.persist();
  return ok(res, store.db.homeBanner);
});

// ---------- APP 下载配置 ----------
const normalizeAppDownload = (body = {}) => {
  const links = Array.isArray(body.links) ? body.links : [];
  const platforms = ['ios', 'android', 'harmony', 'pc', 'other'];
  return {
    enabled: body.enabled !== false,
    eyebrow: normalizeI18nText(body.eyebrow, 'ROYAL GARDEN APP'),
    title: normalizeI18nText(body.title),
    subtitle: normalizeI18nText(body.subtitle),
    note: normalizeI18nText(body.note),
    links: links.map((l, i) => ({
      id: String(l.id || `app-${i + 1}`).trim(),
      platform: platforms.includes(l.platform) ? l.platform : 'other',
      label: normalizeI18nText(l.label),
      url: String(l.url || '').trim(),
      qr: String(l.qr || '').trim(),
      visible: l.visible !== false,
    })),
  };
};

app.get('/api/app-download', (_req, res) => ok(res, store.db.appDownload));
app.get('/api/admin/app-download', auth, admin, (_req, res) => ok(res, store.db.appDownload));
app.put('/api/admin/app-download', auth, admin, (req, res) => {
  if (!req.body) return fail(res, 400, '配置数据格式不正确');
  store.db.appDownload = normalizeAppDownload(req.body);
  store.persist();
  return ok(res, store.db.appDownload);
});

// ---------- 币种配置 ----------
app.get('/api/currency', (_req, res) => ok(res, store.db.currency));
app.get('/api/admin/currency', auth, admin, (_req, res) => ok(res, store.db.currency));
app.put('/api/admin/currency', auth, admin, (req, res) => {
  const body = req.body || {};
  const defaults = store.defaultCurrency ? store.defaultCurrency() : { base: 'KRW', currencies: [] };
  const incoming = Array.isArray(body.currencies) ? body.currencies : defaults.currencies;
  const currencies = incoming.map((c) => ({
    code: String(c.code || '').toUpperCase().slice(0, 8),
    symbol: String(c.symbol || '').slice(0, 8),
    name: c.name && typeof c.name === 'object' ? {
      zh: String(c.name.zh || ''), ko: String(c.name.ko || ''), ja: String(c.name.ja || ''),
    } : (c.name || ''),
    rate: Math.max(0, Number(c.rate) || 0),
    decimals: Math.min(4, Math.max(0, Number(c.decimals) || 0)),
    visible: c.visible !== false,
  })).filter((c) => c.code);
  if (!currencies.some((c) => c.code === 'KRW')) currencies.unshift(defaults.currencies[0]);
  store.db.currency = {
    base: 'KRW',
    enabled: body.enabled !== false,
    default: currencies.some((c) => c.code === body.default) ? body.default : 'KRW',
    currencies,
  };
  store.persist();
  return ok(res, store.db.currency);
});

// ---------- 活动与福利 ----------
const clampNum = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// 将后台表单规整为前台可直接渲染的活动结构
function normalizeEvent(body = {}, base = {}) {
  const i18nFields = ['badge', 'tag', 'eyebrow', 'title', 'dateText', 'dateNote', 'summary', 'ctaText'];
  // 高亮/详情段落：兼容字符串数组与 {zh,ko,ja} 多语数组
  const normalizeList = (value) => {
    const list = Array.isArray(value) ? value : parseList(value);
    return list.slice(0, 12).map((item) => (
      item && typeof item === 'object' ? normalizeI18nText(item, '') : normalizeI18nText({ zh: String(item ?? '').trim() }, '')
    ));
  };
  const out = {
    id: String(base.id || body.id || '').trim(),
    status: ['ongoing', 'ended'].includes(body.status) ? body.status : (base.status || 'ongoing'),
    visible: body.visible !== false && base.visible !== false,
    order: clampNum(body.order ?? base.order, 0, 999, 99),
    poster: String(body.poster ?? base.poster ?? '').trim(),
    highlights: normalizeList(body.highlights ?? base.highlights),
    details: normalizeList(body.details ?? base.details),
    ctaLink: String(body.ctaLink || base.ctaLink || '/events').trim() || '/events',
    createdAt: base.createdAt || new Date().toISOString(),
  };
  i18nFields.forEach((field) => {
    const incoming = body[field] ?? base[field];
    out[field] = normalizeI18nText(incoming, '');
  });
  return out;
}

const publicEvent = (event) => ({
  ...event,
  visible: undefined,
});

app.get('/api/events', (req, res) => {
  const { status = '' } = req.query;
  let items = (store.db.events || [])
    .filter((e) => e.visible !== false)
    .slice()
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  if (status === 'ongoing' || status === 'ended') items = items.filter((e) => e.status === status);
  const shaped = items.map(publicEvent);
  return ok(res, {
    items: shaped,
    ongoing: shaped.filter((e) => e.status === 'ongoing'),
    ended: shaped.filter((e) => e.status === 'ended'),
    total: shaped.length,
  });
});

app.get('/api/events/:id', (req, res) => {
  const event = (store.db.events || []).find((e) => e.id === req.params.id && e.visible !== false);
  if (!event) return fail(res, 404, '活动不存在或已下架');
  const others = (store.db.events || [])
    .filter((e) => e.visible !== false && e.id !== event.id)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .slice(0, 4)
    .map(publicEvent);
  return ok(res, { event: publicEvent(event), others });
});

app.get('/api/event-popup', (_req, res) => {
  const config = store.db.eventPopup || {};
  const ongoing = (store.db.events || [])
    .filter((e) => e.visible !== false && e.status === 'ongoing' && (!Array.isArray(config.eventIds) || !config.eventIds.length || config.eventIds.includes(e.id)))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map(publicEvent);
  return ok(res, { ...config, events: ongoing });
});

app.get('/api/admin/events', auth, admin, (_req, res) => {
  const items = (store.db.events || []).slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return ok(res, items);
});

app.post('/api/admin/events', auth, admin, (req, res) => {
  const id = `event-${crypto.randomUUID().slice(0, 8)}`;
  const event = normalizeEvent(req.body || {}, { id, status: 'ongoing', visible: true, order: (store.db.events?.length || 0) + 1 });
  event.id = id;
  store.db.events.push(event);
  store.persist();
  return ok(res, event);
});

app.patch('/api/admin/events/:id', auth, admin, (req, res) => {
  const index = store.db.events.findIndex((e) => e.id === req.params.id);
  if (index === -1) return fail(res, 404, '活动不存在');
  store.db.events[index] = normalizeEvent(req.body || {}, store.db.events[index]);
  store.db.events[index].id = req.params.id;
  store.persist();
  return ok(res, store.db.events[index]);
});

app.delete('/api/admin/events/:id', auth, admin, (req, res) => {
  const index = store.db.events.findIndex((e) => e.id === req.params.id);
  if (index === -1) return fail(res, 404, '活动不存在');
  store.db.events.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});

const normalizeEventPopup = (body = {}) => ({
  enabled: body.enabled !== false,
  trigger: ['all', 'login'].includes(body.trigger) ? body.trigger : 'all',
  frequency: ['once', 'daily', 'always'].includes(body.frequency) ? body.frequency : 'daily',
  delay: clampNum(body.delay, 0, 10000, 1200),
  interval: clampNum(body.interval, 2000, 20000, 5000),
  title: normalizeI18nText(body.title, ''),
  subtitle: normalizeI18nText(body.subtitle, ''),
  viewText: normalizeI18nText(body.viewText, ''),
  eventIds: Array.isArray(body.eventIds) ? body.eventIds.map((x) => String(x).trim()).filter(Boolean) : [],
});

app.get('/api/admin/event-popup', auth, admin, (_req, res) => ok(res, store.db.eventPopup));
app.put('/api/admin/event-popup', auth, admin, (req, res) => {
  store.db.eventPopup = normalizeEventPopup(req.body || {});
  store.persist();
  return ok(res, store.db.eventPopup);
});

// ---------- 在线咨询 ----------
const supportTopics = ['general', 'schedule', 'package', 'skill'];
const supportChannelIds = ['wechatMain', 'wechatAlt', 'line', 'telegram', 'kakao'];

const agentGreeting = (topic, placeName) => ({
  zh: `你好，我是${placeName}的预约客服，已收到你的「${{ general: '综合咨询', schedule: '档期咨询', package: '套餐费用', skill: '技能与风格' }[topic] || '综合咨询'}」。请问有什么可以帮你？`,
  ko: `안녕하세요, ${placeName} 예약 상담원입니다. 문의 주신 내용을 확인했습니다. 무엇을 도와드릴까요?`,
  ja: `こんにちは、${placeName}の予約担当です。お問い合わせを受け付けました。どのようなご用件でしょうか？`,
});
const agentAutoReply = (text, topic) => {
  const q = String(text || '');
  if (/价|费|多少钱|套餐|price|费用|요금|가격|料金|費用/.test(q) || topic === 'package') return {
    zh: '费用按所选时长套餐计算，页面上已公开参考价。确定日期时间后，客服会为你确认最终金额与支付方式。',
    ko: '비용은 선택하신 시간 패키지에 따라 계산됩니다. 날짜와 시간을 정하면 최종 금액과 결제 방법을 안내해 드립니다.',
    ja: '料金は選択した時間プランで決まります。日時を決めた後、担当者が最終金額と支払い方法をご案内します。',
  };
  if (/时|档期|预约|时间|几点|有空|일정|예약|시간|時間|予約/.test(q) || topic === 'schedule') return {
    zh: '可以在「立即预约」选择日期和开始时间提交，客服会确认陪玩师档期后回复你。热门时段建议提前 1 天预约。',
    ko: '"바로 예약"에서 날짜와 시작 시간을 선택해 주세요. 상담원이 가능 여부를 확인 후 회신드립니다.',
    ja: '「今すぐ予約」で日時を選択してください。担当者が空き状況を確認してご返信します。',
  };
  if (/段位|英雄|教学|语音|风格|技能|실력|영웅|음성|スキル|音声/.test(q) || topic === 'skill') return {
    zh: '陪玩师的段位、擅长位置和风格都写在资料页里。你也可以直接告诉我你的段位和需求，我帮你推荐合适的人选。',
    ko: '플레이어의 티어와 전문 포지션은 프로필에 나와 있습니다. 원하는 스타일을 알려주시면 추천해 드립니다.',
    ja: 'プレイヤーのランクや得意ポジションはプロフィールに記載されています。ご希望を教えていただければおすすめします。',
  };
  return {
    zh: '收到你的消息，客服正在查看。若想更快确认档期与费用，也可以直接点击「去预约」提交需求。',
    ko: '메시지를 확인했습니다. 일정과 비용을 빠르게 확인하려면 "예약하기"를 눌러 주세요.',
    ja: 'メッセージを確認しました。日時と料金を早く確認するには「予約する」からお申し込みください。',
  };
};
const msg = (role, text, extra = {}) => ({
  id: `m-${crypto.randomUUID().slice(0, 8)}`,
  role,
  text,
  at: new Date().toISOString(),
  readByAdmin: false,
  readByCustomer: false,
  ...extra,
});

// 会话归属对应的用户展示信息（登录用户 / 游客）
function customerInfo(owner) {
  if (!owner) return { name: '未知访客', username: '—', type: 'visitor' };
  if (owner.startsWith('u:')) {
    const id = owner.slice(2);
    const user = store.db.users.find((u) => u.id === id);
    if (!user) return { name: '已注销用户', username: id, type: 'user', userId: id };
    return { name: user.name, username: user.username, type: 'user', userId: user.id };
  }
  return { name: `游客 ${owner.slice(2)}`, username: '—', type: 'visitor' };
}

function messageText(message) {
  const value = message?.text;
  if (value && typeof value === 'object') return value.zh || value.ko || value.ja || '';
  return String(value || '');
}

// 后台会话列表统一结构，兼容旧数据
function shapeConversation(conversation) {
  const messages = conversation.messages || [];
  const last = messages[messages.length - 1];
  return {
    id: conversation.id,
    owner: conversation.owner,
    customer: conversation.customer || customerInfo(conversation.owner),
    placeId: conversation.placeId,
    placeName: conversation.placeName,
    placeImage: conversation.placeImage,
    placeTags: conversation.placeTags || [],
    priceFrom: conversation.priceFrom,
    topic: conversation.topic,
    status: conversation.status,
    followUp: conversation.followUp || 'pending',
    assignedTo: conversation.assignedTo || '',
    note: conversation.note || '',
    autoReply: conversation.autoReply !== false,
    unread: messages.filter((m) => m.role === 'user' && !m.readByAdmin).length,
    unreadCustomer: messages.filter((m) => m.role === 'agent' && !m.readByCustomer).length,
    lastMessage: messageText(last),
    lastRole: last?.role || '',
    messageCount: messages.length,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

app.get('/api/support/channels', (_req, res) => ok(res, store.db.supportChannels));

app.patch('/api/admin/support/channels', auth, admin, (req, res) => {
  const body = req.body || {};
  supportChannelIds.forEach((id) => {
    const channel = body[id];
    if (!channel) return;
    const current = store.db.supportChannels[id];
    if (channel.configured !== undefined) current.configured = Boolean(channel.configured);
    ['label', 'note'].forEach((field) => {
      if (!channel[field]) return;
      ['zh', 'ko', 'ja'].forEach((lang) => {
        if (channel[field][lang] !== undefined) current[field][lang] = String(channel[field][lang]);
      });
    });
    if (channel.value !== undefined) current.value = String(channel.value).trim();
  });
  store.persist();
  return ok(res, store.db.supportChannels);
});

app.get('/api/support/conversations', (req, res) => {
  const owner = conversationOwner(req);
  if (!owner) return ok(res, []);
  return ok(res, store.db.supportConversations.filter((c) => c.owner === owner && c.status !== 'deleted'));
});

app.post('/api/support/conversations', (req, res) => {
  const owner = conversationOwner(req);
  if (!owner) return fail(res, 400, '无法识别会话身份');
  const { placeId, topic = 'general' } = req.body || {};
  const place = store.db.places.find((p) => p.id === placeId && p.status === 'active');
  if (!place) return fail(res, 404, '陪玩师不存在或已下架');
  const safeTopic = supportTopics.includes(topic) ? topic : 'general';
  const existing = store.db.supportConversations.find(
    (c) => c.owner === owner && c.placeId === placeId && c.topic === safeTopic && c.status === 'active'
  );
  if (existing) return ok(res, existing);
  const conversation = {
    id: `C-${crypto.randomUUID().slice(0, 8)}`,
    owner,
    placeId,
    placeName: place.name,
    placeImage: place.images?.[0] || '',
    placeTags: (place.tags || []).slice(0, 3),
    priceFrom: place.priceFrom,
    topic: safeTopic,
    status: 'active',
    customer: customerInfo(owner),
    followUp: 'pending',
    assignedTo: '',
    note: '',
    autoReply: true,
    messages: [msg('system', 'support.started'), msg('agent', agentGreeting(safeTopic, place.name))],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.db.supportConversations.unshift(conversation);
  store.persist();
  return ok(res, conversation);
});

function findConversation(req, res) {
  const owner = conversationOwner(req);
  const conversation = store.db.supportConversations.find((c) => c.id === req.params.id && c.owner === owner && c.status !== 'deleted');
  if (!conversation) fail(res, 404, '会话不存在');
  return conversation;
}

app.get('/api/support/conversations/:id/messages', (req, res) => {
  const conversation = findConversation(req, res);
  if (!conversation) return;
  let changed = false;
  conversation.messages.forEach((m) => {
    if (m.role === 'agent' && !m.readByCustomer) { m.readByCustomer = true; changed = true; }
  });
  if (changed) store.persist();
  return ok(res, conversation.messages);
});

app.post('/api/support/conversations/:id/messages', (req, res) => {
  const conversation = findConversation(req, res);
  if (!conversation) return;
  if (conversation.status !== 'active') return fail(res, 400, '会话已结束');
  const text = String(req.body?.text || '').trim().slice(0, 500);
  if (!text) return fail(res, 400, '请输入消息内容');
  conversation.messages.push(msg('user', text));
  // 客服已手动接管（关闭自动回复）时不再追加机器人回复，避免与人工回复冲突
  if (conversation.autoReply !== false) {
    conversation.messages.push(msg('agent', agentAutoReply(text, conversation.topic), { source: 'auto' }));
  }
  conversation.updatedAt = new Date().toISOString();
  store.persist();
  return ok(res, conversation.messages);
});

app.post('/api/support/conversations/:id/close', (req, res) => {
  const conversation = findConversation(req, res);
  if (!conversation) return;
  conversation.status = 'closed';
  conversation.updatedAt = new Date().toISOString();
  store.persist();
  return ok(res, conversation);
});

app.delete('/api/support/conversations/:id', (req, res) => {
  const conversation = findConversation(req, res);
  if (!conversation) return;
  conversation.status = 'deleted';
  store.persist();
  return ok(res, { deleted: true });
});

app.get('/api/places', (req, res) => {
  const { q = '', category = '', district = '', region = '', late = '', sort = 'recommend' } = req.query;
  let list = store.db.places.filter((p) => p.status === 'active');
  if (category) list = list.filter((p) => p.category === category);
  if (district) list = list.filter((p) => p.district.includes(String(district)));
  if (region) list = list.filter((p) => p.region === String(region));
  if (late === '1') list = list.filter((p) => p.lateNight);
  if (q) {
    const k = String(q).toLowerCase();
    list = list.filter((p) =>
      [p.name, p.nameKo, p.summary, p.district, p.region, ...p.tags].join(' ').toLowerCase().includes(k)
    );
  }
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  else if (sort === 'price') list.sort((a, b) => a.priceFrom - b.priceFrom);
  else if (sort === 'popular') list.sort((a, b) => b.reviewCount - a.reviewCount);
  else list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);

  const counts = Object.fromEntries(
    seedCategories.map((c) => [c.id, list.filter((p) => p.category === c.id).length])
  );
  return ok(res, { items: list, total: list.length, counts });
});

app.get('/api/places/:id', (req, res) => {
  const place = store.db.places.find((p) => p.id === req.params.id && p.status === 'active');
  if (!place) return fail(res, 404, '陪玩师不存在或已下架');
  const reviews = store.db.reviews.filter((r) => r.placeId === place.id);
  const related = store.db.places
    .filter((p) => p.category === place.category && p.id !== place.id && p.status === 'active')
    .slice(0, 3);
  return ok(res, { place, reviews, related });
});

app.get('/api/guides', (_req, res) => ok(res, store.db.guides));
app.get('/api/guides/:id', (req, res) => {
  const guide = store.db.guides.find((g) => g.id === req.params.id);
  if (!guide) return fail(res, 404, '指南不存在');
  return ok(res, guide);
});

// ---------- 用户 ----------
app.post('/api/auth/register', (req, res) => {
  const { name, username, password } = req.body || {};
  if (!name || !username || !password) return fail(res, 400, '请填写姓名、账号和密码');
  const account = String(username).trim().toLowerCase();
  if (account.length < 3) return fail(res, 400, '账号至少 3 个字符');
  if (String(password).length < 6) return fail(res, 400, '密码至少 6 位');
  if (!/^[a-z0-9_-]+$/.test(account)) return fail(res, 400, '账号只能包含字母、数字、下划线和短横线');
  if (store.db.users.some((u) => (u.username || '').toLowerCase() === account)) return fail(res, 400, '该账号已被注册');
  const user = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    name,
    username: account,
    password: store.hashPassword(password),
    role: 'user',
    source: 'password',
    status: 'active',
    note: '',
    lastLoginAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.db.users.push(user);
  store.persist();
  return ok(res, { token: store.makeToken(user), user: store.publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const account = String(username || '').trim().toLowerCase();
  const user = store.db.users.find((u) => (u.username || '').toLowerCase() === account);
  if (!user || !store.verifyPassword(String(password || ''), user.password)) {
    return fail(res, 401, '账号或密码不正确');
  }
  if (user.status === 'disabled') return fail(res, 403, '账号已被停用，请联系客服');
  user.lastLoginAt = new Date().toISOString();
  store.persist();
  return ok(res, { token: store.makeToken(user), user: store.publicUser(user) });
});

// 演示环境的第三方快捷登录（Kakao / LINE）：模拟授权，返回平台账号
app.post('/api/auth/social', (req, res) => {
  const { provider } = req.body || {};
  if (!['kakao', 'line'].includes(provider)) return fail(res, 400, '不支持的快捷登录方式');
  let user = store.db.users.find((u) => u.provider === provider && u.socialId);
  if (!user) {
    const suffix = crypto.randomUUID().slice(0, 6);
    user = {
      id: `u-${provider}-${crypto.randomUUID().slice(0, 8)}`,
      name: `${provider === 'kakao' ? 'Kakao' : 'LINE'} 用户 ${suffix.slice(0, 4)}`,
      username: `${provider}_${suffix}`,
      password: '',
      provider,
      source: provider,
      socialId: crypto.randomUUID(),
      role: 'user',
      status: 'active',
      note: '',
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    store.db.users.push(user);
  }
  if (user.status === 'disabled') return fail(res, 403, '账号已被停用，请联系客服');
  user.lastLoginAt = new Date().toISOString();
  store.persist();
  return ok(res, { token: store.makeToken(user), user: store.publicUser(user) });
});

app.get('/api/auth/me', auth, (req, res) => ok(res, store.publicUser(req.user)));

// ---------- 每日签到（登录后自动签到，每天一次，连续签到有额外奖励）----------
function checkinRef(date) { return `daily_checkin:${date}`; }
function checkedToday(user, date) {
  return user.lastCheckInDate === date
    || (store.db.pointLogs || []).some((l) => l.userId === user.id && l.ref === checkinRef(date));
}
function checkinStatus(user, date, already, gained, log, extra = {}) {
  const levelInfo = store.resolveUserLevel(user);
  return {
    date,
    checkedIn: true,
    already,
    gained,
    totalPoints: user.points || 0,
    log: log || null,
    level: levelInfo.level,
    streak: user.checkInStreak || 0,
    ...extra,
  };
}
app.get('/api/checkin', auth, (req, res) => {
  const date = localDateKey();
  const rules = normalizePointRules(store.db.pointRules || {});
  const done = checkedToday(req.user, date);
  return ok(res, {
    date,
    checkedIn: done,
    totalPoints: req.user.points || 0,
    streak: req.user.checkInStreak || 0,
    streakDays: rules.signInStreakDays,
    streakBonus: rules.signInStreakBonus,
  });
});
app.post('/api/checkin', auth, (req, res) => {
  const date = localDateKey();
  if (checkedToday(req.user, date)) return ok(res, checkinStatus(req.user, date, true, 0, null));
  const rules = normalizePointRules(store.db.pointRules || {});
  // 连续签到：昨天签过则累加，否则从 1 开始
  const yesterday = localDateKey(new Date(Date.now() - 86400000));
  const streak = req.user.lastCheckInDate === yesterday ? (req.user.checkInStreak || 0) + 1 : 1;
  let amount = rules.enabled === false ? 0 : Math.trunc(Number(rules.signIn) || 0);
  let streakBonus = 0;
  if (rules.enabled !== false && rules.signInStreakDays > 0 && streak % rules.signInStreakDays === 0) {
    streakBonus = Math.trunc(Number(rules.signInStreakBonus) || 0);
    amount += streakBonus;
  }
  req.user.lastCheckInDate = date;
  req.user.checkInStreak = streak;
  const log = awardPoints(req.user, amount, checkinRef(date), 'system', { source: 'checkin' });
  store.persist();
  return ok(res, checkinStatus(req.user, date, false, log?.change || 0, log, { streakBonus }));
});

// 对外公开的积分规则摘要（用于门户展示「积分怎么赚、怎么花、什么时候过期」）
app.get('/api/points/rules', (_req, res) => {
  const rules = normalizePointRules(store.db.pointRules || {});
  const levels = (store.db.memberLevels || [])
    .filter((l) => l.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((l) => ({
      id: l.id,
      name: l.name,
      minGrowth: Number(l.minGrowth ?? l.minPoints ?? 0) || 0,
      pointMultiplier: Number(l.pointMultiplier ?? 1) || 1,
      maxDeductPercent: Number(l.maxDeductPercent ?? 20) || 0,
      benefit: l.benefit || '',
      color: l.color || '#9c96a8',
    }));
  return ok(res, {
    enabled: rules.enabled !== false,
    earn: {
      signIn: rules.signIn,
      signInStreakDays: rules.signInStreakDays,
      signInStreakBonus: rules.signInStreakBonus,
      review: rules.review,
      reviewWithImage: rules.reviewWithImage,
      reviewRequireOrder: rules.reviewRequireOrder,
      bookingRate: rules.bookingRate,
      booking: rules.booking,
      firstBooking: rules.firstBooking,
      profileComplete: rules.profileComplete,
      invite: rules.invite,
      birthday: rules.birthday,
      memberDay: rules.memberDayDouble ? rules.memberDay : 0,
    },
    spend: {
      deductEnabled: rules.deductEnabled,
      deductRate: rules.deductRate,
      maxDeductPercent: rules.maxDeductPercent,
      couponExchangeEnabled: rules.couponExchangeEnabled,
    },
    expire: {
      mode: rules.expireMode,
      days: rules.expireDays,
      activityDays: rules.activityExpireDays,
      notifyDays: rules.expireNotifyDays,
    },
    cap: { monthly: rules.monthlyCap },
    levels,
    note: rules.note,
  });
});

// ---------- 积分商城（门户）----------
app.get('/api/points-mall', (_req, res) => {
  const items = [...(store.db.mallProducts || [])]
    .filter((p) => p.status !== 'off')
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  return ok(res, { items, categories: MALL_CATEGORIES });
});

app.get('/api/points-mall/redemptions', auth, (req, res) => {
  const items = (store.db.mallRedemptions || [])
    .filter((r) => r.userId === req.user.id)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return ok(res, { items, total: items.length, points: req.user.points || 0 });
});

app.post('/api/points-mall/redeem', auth, (req, res) => {
  const { productId } = req.body || {};
  const product = (store.db.mallProducts || []).find((p) => p.id === productId && p.status !== 'off');
  if (!product) return fail(res, 404, '商品不存在或已下架');
  if ((product.stock || 0) <= 0) return fail(res, 400, '商品库存不足');
  const price = Math.trunc(Number(product.price) || 0);
  if ((req.user.points || 0) < price) return fail(res, 400, `积分不足，还差 ${price - (req.user.points || 0)} 积分`);

  product.stock = Math.max(0, (product.stock || 0) - 1);
  product.sold = (product.sold || 0) + 1;
  const now = new Date().toISOString();
  const redemption = {
    id: `mr-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
    userId: req.user.id,
    productId: product.id,
    productName: { ...(product.name || {}) },
    productImage: product.image || '',
    points: price,
    status: 'pending',
    note: '',
    createdAt: now,
    updatedAt: now,
  };
  store.db.mallRedemptions = store.db.mallRedemptions || [];
  store.db.mallRedemptions.unshift(redemption);
  spendPoints(req.user, price, `mall_redeem:${product.id}`, '积分商城');
  store.persist();
  return ok(res, { redemption, points: req.user.points });
});

// 可用积分兑换的优惠券列表
app.get('/api/points-mall/coupons', (_req, res) => {
  const rules = normalizePointRules(store.db.pointRules || {});
  const items = (store.db.couponTemplates || [])
    .filter((t) => t.active !== false && Math.trunc(Number(t.pointsPrice) || 0) > 0)
    .map((t) => ({
      id: t.id,
      title: t.title,
      amount: t.amount,
      condition: t.condition,
      validDays: t.validDays,
      note: t.note,
      pointsPrice: Math.trunc(Number(t.pointsPrice) || 0),
    }));
  return ok(res, { items, enabled: rules.enabled !== false && rules.couponExchangeEnabled !== false });
});

// 积分兑换优惠券
app.post('/api/points-mall/exchange-coupon', auth, (req, res) => {
  const rules = normalizePointRules(store.db.pointRules || {});
  if (rules.enabled === false || rules.couponExchangeEnabled === false) return fail(res, 400, '积分兑换优惠券暂未开放');
  const { templateId } = req.body || {};
  const tpl = (store.db.couponTemplates || []).find((t) => t.id === templateId && t.active !== false);
  if (!tpl) return fail(res, 404, '优惠券不存在或已停用');
  const price = Math.trunc(Number(tpl.pointsPrice) || 0);
  if (price <= 0) return fail(res, 400, '该优惠券不支持积分兑换');
  if ((req.user.points || 0) < price) return fail(res, 400, `积分不足，还差 ${price - (req.user.points || 0)} 积分`);

  const valid = new Date();
  valid.setDate(valid.getDate() + (tpl.validDays || 30));
  const validTo = localDateKey(valid);
  const coupon = {
    id: `c-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
    userId: req.user.id,
    title: tpl.title,
    amount: tpl.amount,
    condition: tpl.condition,
    status: 'available',
    validTo,
    note: tpl.note || '',
    templateId: tpl.id,
    issuedAt: new Date().toISOString(),
  };
  store.db.coupons = store.db.coupons || [];
  store.db.coupons.push(coupon);
  spendPoints(req.user, price, `coupon_exchange:${tpl.id}`, '积分兑换');
  store.persist();
  return ok(res, { coupon, points: req.user.points });
});

// ---------- 积分奖励：完善资料 / 生日 / 邀请裂变 ----------
function ensureInviteCode(user) {
  if (!user.inviteCode) user.inviteCode = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return user.inviteCode;
}

// 资料完善（一次性）与生日礼包（每年一次）在读取/更新资料时自动检测发放
function grantProfileRewards(user) {
  const rules = normalizePointRules(store.db.pointRules || {});
  if (rules.enabled === false || !user || user.role === 'admin') return [];
  const logs = store.db.pointLogs || [];
  const granted = [];
  if (rules.profileComplete > 0 && !logs.some((l) => l.userId === user.id && l.ref === 'profile_complete')) {
    const filled = [user.nickname, user.phone, user.birthday, user.email].every((v) => String(v || '').trim());
    if (filled) {
      const log = awardPoints(user, rules.profileComplete, 'profile_complete', 'system', { source: 'profile' });
      if (log) granted.push(log);
    }
  }
  if (rules.birthday > 0 && /^\d{4}-\d{2}-\d{2}$/.test(String(user.birthday || ''))) {
    const today = localDateKey();
    const ref = `birthday:${today.slice(0, 4)}`;
    if (String(user.birthday).slice(5) === today.slice(5) && !logs.some((l) => l.userId === user.id && l.ref === ref)) {
      const log = awardPoints(user, rules.birthday, ref, 'system', { source: 'birthday', activity: true });
      if (log) granted.push(log);
    }
  }
  if (granted.length) store.persist();
  return granted;
}

app.get('/api/invite', auth, (req, res) => {
  const rules = normalizePointRules(store.db.pointRules || {});
  const code = ensureInviteCode(req.user);
  const invited = (store.db.users || []).filter((u) => u.invitedBy === req.user.id);
  const rewarded = invited.filter((u) => (store.db.pointLogs || []).some((l) => l.ref === `invite:${u.id}`));
  store.persist();
  return ok(res, {
    code,
    invitedCount: invited.length,
    rewardedCount: rewarded.length,
    reward: rules.invite,
    minOrderAmount: rules.inviteMinOrderAmount,
    points: req.user.points || 0,
  });
});

app.post('/api/invite/bind', auth, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) return fail(res, 400, '请输入邀请码');
  if (req.user.invitedBy) return fail(res, 400, '已绑定过邀请人');
  const inviter = (store.db.users || []).find((u) => String(u.inviteCode || '').toUpperCase() === code);
  if (!inviter) return fail(res, 404, '邀请码无效');
  if (inviter.id === req.user.id) return fail(res, 400, '不能绑定自己的邀请码');
  req.user.invitedBy = inviter.id;
  store.persist();
  return ok(res, { inviter: { name: inviter.nickname || inviter.name || '好友' } });
});

// ---------- 个人中心 ----------
app.get('/api/profile', auth, (req, res) => {
  const u = req.user;
  grantProfileRewards(u);
  const pointLogs = (store.db.pointLogs || []).filter((x) => x.userId === u.id);
  const userReviews = (store.db.userReviews || []).filter((x) => x.userId === u.id);
  const coupons = (store.db.coupons || []).filter((x) => x.userId === u.id);
  const levelInfo = store.resolveUserLevel(u);
  const rules = normalizePointRules(store.db.pointRules || {});
  return ok(res, {
    profile: store.publicUser(u),
    pointLogs,
    userReviews,
    coupons,
    rules: {
      deductEnabled: rules.enabled !== false && rules.deductEnabled !== false,
      deductRate: rules.deductRate,
      maxDeductPercent: rules.maxDeductPercent,
      signIn: rules.signIn,
      signInStreakDays: rules.signInStreakDays,
      signInStreakBonus: rules.signInStreakBonus,
      bookingRate: rules.bookingRate,
    },
    stats: {
      points: u.points || 0,
      growth: levelInfo.growth,
      vipTarget: levelInfo.nextLevelGrowth || u.vipTarget || 1000,
      level: levelInfo.level,
      levelId: levelInfo.levelId,
      benefit: levelInfo.benefit,
      pointMultiplier: levelInfo.pointMultiplier,
      maxDeductPercent: Math.min(levelInfo.maxDeductPercent || 0, rules.maxDeductPercent || 0),
      expiringSoon: expiringPoints(u.id, 30),
      inviteCode: ensureInviteCode(u),
      memberSince: u.memberSince || (u.createdAt || '').slice(0, 10),
      bookingCount: (store.db.bookings || []).filter((b) => b.userId === u.id).length,
    },
  });
});

// 更新个人资料（昵称/头像/性别/生日/邮箱/手机号/地址）
app.patch('/api/profile', auth, (req, res) => {
  const { nickname, avatar, gender, birthday, email, phone, address } = req.body || {};
  const u = req.user;
  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  if (nickname !== undefined) u.nickname = clean(nickname, 40);
  if (avatar !== undefined) {
    const av = clean(avatar, 2000000);
    if (av && !/^(\/uploads\/|https?:\/\/|data:image\/)/i.test(av)) return fail(res, 400, '头像地址不合法');
    u.avatar = av;
  }
  if (gender !== undefined) u.gender = ['male', 'female', 'other', ''].includes(gender) ? gender : '';
  if (birthday !== undefined) u.birthday = clean(birthday, 20);
  if (email !== undefined) u.email = clean(email, 120);
  if (phone !== undefined) u.phone = clean(phone, 60);
  if (address !== undefined) u.address = clean(address, 200);
  const granted = grantProfileRewards(u);
  store.persist();
  return ok(res, { ...store.publicUser(u), pointAward: granted.map((l) => l.change) });
});

// ---------- 预约 ----------
// 计算本单可用的积分抵扣上限：取「等级上限」与「规则硬顶」的较小值
function deductLimit(user, price) {
  const rules = normalizePointRules(store.db.pointRules || {});
  if (rules.enabled === false || rules.deductEnabled === false) return { maxPoints: 0, maxAmount: 0, rate: rules.deductRate || 100 };
  const levelInfo = store.resolveUserLevel(user);
  const percent = Math.min(levelInfo.maxDeductPercent || 0, rules.maxDeductPercent || 0);
  const rate = Math.max(1, Number(rules.deductRate) || 100); // 100 积分 = ₩100
  const maxAmount = Math.floor((Number(price) || 0) * percent / 100);
  const maxPoints = Math.floor(maxAmount * 100 / rate);
  return { maxPoints, maxAmount, rate, percent };
}

app.get('/api/bookings/deduct-info', auth, (req, res) => {
  const price = Math.max(0, Number(req.query.price) || 0);
  const limit = deductLimit(req.user, price);
  const available = req.user.points || 0;
  const maxPoints = Math.min(limit.maxPoints, available);
  return ok(res, {
    available,
    maxPoints,
    maxAmount: Math.floor(maxPoints * limit.rate / 100),
    rate: limit.rate,
    percent: limit.percent || 0,
    level: store.resolveUserLevel(req.user).level,
  });
});

app.post('/api/bookings', (req, res) => {
  const { placeId, packageId, date, time, people, contactName, contactPhone, note, userId, pointsUsed } = req.body || {};
  const place = store.db.places.find((p) => p.id === placeId && p.status === 'active');
  if (!place) return fail(res, 404, '陪玩师不存在或已下架');
  const pkg = (place.packages || []).find((p) => p.id === packageId) || place.packages?.[0];
  if (!pkg) return fail(res, 400, '请选择套餐');
  if (!date || !time) return fail(res, 400, '请选择日期与时间');
  if (!contactName || !contactPhone) return fail(res, 400, '请填写联系人和手机号');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(res, 400, '日期格式不正确');

  let ownerId = userId || null;
  const payload = identity(req);
  if (payload) ownerId = payload.id;
  const owner = ownerId ? (store.db.users || []).find((u) => u.id === ownerId) : null;

  // 积分抵扣：需登录、余额充足、不超过本单上限
  let usedPoints = Math.max(0, Math.trunc(Number(pointsUsed) || 0));
  let discount = 0;
  if (usedPoints > 0) {
    if (!owner) return fail(res, 401, '使用积分抵扣需先登录');
    const limit = deductLimit(owner, pkg.price);
    if (limit.maxPoints <= 0) return fail(res, 400, '当前等级暂不支持积分抵扣');
    if (usedPoints > (owner.points || 0)) return fail(res, 400, '可用积分不足');
    usedPoints = Math.min(usedPoints, limit.maxPoints);
    discount = Math.floor(usedPoints * limit.rate / 100);
  }

  const booking = {
    id: store.nextBookingId(),
    userId: ownerId,
    placeId,
    placeName: place.name,
    placeImage: place.images?.[0],
    packageId: pkg.id,
    packageName: pkg.name,
    date,
    time,
    people: Number(people) || 1,
    contactName,
    contactPhone,
    note: String(note || '').slice(0, 300),
    price: pkg.price,
    pointsUsed: usedPoints,
    discount,
    payable: Math.max(0, (Number(pkg.price) || 0) - discount),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.db.bookings.unshift(booking);
  if (usedPoints > 0) spendPoints(owner, usedPoints, `booking_deduct:${booking.id}`, '积分抵扣');
  store.persist();
  return ok(res, { ...booking, points: owner ? owner.points || 0 : 0 });
});

app.get('/api/bookings/my', auth, (req, res) => {
  const mine = store.db.bookings.filter((b) => b.userId === req.user.id);
  return ok(res, mine);
});

app.post('/api/bookings/:id/cancel', auth, (req, res) => {
  const booking = store.db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return fail(res, 404, '预约不存在');
  if (booking.userId !== req.user.id && req.user.role !== 'admin') return fail(res, 403, '无权操作');
  if (!['pending', 'confirmed'].includes(booking.status)) return fail(res, 400, '当前状态无法取消');
  booking.status = 'cancelled';
  booking.cancelledAt = new Date().toISOString();
  // 取消订单时退还抵扣积分（不计入成长值）
  let refunded = 0;
  if (booking.pointsUsed > 0 && !booking.pointsRefunded) {
    const owner = (store.db.users || []).find((u) => u.id === booking.userId);
    if (owner) {
      const log = refundPoints(owner, booking.pointsUsed, `booking_refund:${booking.id}`, '订单取消退还');
      refunded = log?.change || 0;
      booking.pointsRefunded = true;
    }
  }
  store.persist();
  return ok(res, { ...booking, refundedPoints: refunded });
});

// ---------- 评价 ----------
app.get('/api/reviews', (_req, res) => ok(res, store.db.reviews));
app.post('/api/reviews', auth, (req, res) => {
  const { placeId, rating, text, bookingId, images } = req.body || {};
  if (!placeId || !rating || !text) return fail(res, 400, '请填写评分和内容');
  if (!store.db.places.some((p) => p.id === placeId)) return fail(res, 404, '陪玩师不存在');
  const rules = normalizePointRules(store.db.pointRules || {});
  const booking = bookingId
    ? (store.db.bookings || []).find((b) => b.id === bookingId && b.userId === req.user.id)
    : null;
  // 同一订单只能评价一次：既看奖励标记，也看已有评价记录（避免奖励被上限拦截时重复评价）
  const reviewed = booking && (booking.reviewAwarded
    || (store.db.reviews || []).some((r) => r.bookingId === booking.id));
  if (reviewed) return fail(res, 400, '该订单已评价过');
  const review = {
    id: `r-${crypto.randomUUID().slice(0, 8)}`,
    placeId,
    userId: req.user.id,
    user: req.user.name,
    rating: Math.min(5, Math.max(1, Number(rating))),
    text: String(text).slice(0, 500),
    images: Array.isArray(images) ? images.map((v) => String(v || '').slice(0, 300)).filter(Boolean).slice(0, 9) : [],
    bookingId: booking ? booking.id : '',
    date: new Date().toISOString().slice(0, 10),
  };
  store.db.reviews.unshift(review);
  const place = store.db.places.find((p) => p.id === placeId);
  place.reviewCount = (place.reviewCount || 0) + 1;

  // 评价奖励：默认必须关联已完成订单，且同一订单仅奖励一次
  let pointAward = null;
  let awardSkipped = '';
  if (rules.enabled !== false && rules.review > 0) {
    if (rules.reviewRequireOrder && !booking) awardSkipped = '评价奖励需关联已完成订单';
    else if (booking && booking.status !== 'completed') awardSkipped = '订单完成后才可获得评价奖励';
    else {
      const amount = rules.review + (review.images.length ? rules.reviewWithImage : 0);
      const log = awardPoints(req.user, amount, `review:${review.id}`, 'system', { source: 'review' });
      if (log) {
        if (booking) booking.reviewAwarded = true;
        pointAward = { points: log.change, totalPoints: req.user.points, log };
      } else {
        awardSkipped = '本月积分获取已达上限';
      }
    }
  }
  store.persist();
  return ok(res, { ...review, pointAward, awardSkipped });
});

// ---------- 管理后台（独立登录）----------
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const account = String(username || '').trim().toLowerCase();
  const user = store.db.users.find((u) => (u.username || '').toLowerCase() === account);
  if (!user || user.role !== 'admin' || !store.verifyPassword(String(password || ''), user.password)) {
    return fail(res, 401, '管理员账号或密码不正确');
  }
  return ok(res, { token: store.makeToken(user), user: store.publicUser(user) });
});

app.get('/api/admin/me', auth, admin, (req, res) => ok(res, store.publicUser(req.user)));

app.get('/api/admin/overview', auth, admin, (_req, res) => {
  const { bookings, places, reviews, users } = store.db;
  const revenue = bookings.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.price, 0);
  return ok(res, {
    stats: {
      bookings: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      revenue,
      places: places.length,
      reviews: reviews.length,
      users: users.filter((u) => u.role !== 'admin').length,
      usersActive: users.filter((u) => u.role !== 'admin' && (u.status || 'active') === 'active').length,
      usersPassword: users.filter((u) => u.role !== 'admin' && (u.source || u.provider || 'password') === 'password').length,
      usersSocial: users.filter((u) => u.role !== 'admin' && (u.source || u.provider || 'password') !== 'password').length,
      conversations: store.db.supportConversations.filter((c) => c.status !== 'deleted').length,
      supportOpen: store.db.supportConversations.filter((c) => c.status === 'active').length,
      supportUnread: store.db.supportConversations
        .filter((c) => c.status !== 'deleted')
        .reduce((sum, c) => sum + (c.messages || []).filter((m) => m.role === 'user' && !m.readByAdmin).length, 0),
    },
    bookings,
    places,
    reviews,
  });
});

// ---------- 后台：平台用户管理 ----------
function shapeAdminUser(user) {
  const { password, socialId, ...rest } = user;
  const coupons = (store.db.coupons || []).filter((c) => c.userId === user.id);
  const levelInfo = store.resolveUserLevel(user);
  return {
    ...rest,
    source: user.source || user.provider || 'password',
    status: user.status || 'active',
    note: user.note || '',
    nickname: user.nickname || user.name || '',
    level: levelInfo.level,
    growth: levelInfo.growth,
    vipTarget: levelInfo.nextLevelGrowth || user.vipTarget || 1000,
    points: user.points || 0,
    memberSince: user.memberSince || (user.createdAt || '').slice(0, 10),
    lastLoginAt: user.lastLoginAt || null,
    bookingCount: store.db.bookings.filter((b) => b.userId === user.id).length,
    couponCount: coupons.length,
    couponAvailableCount: coupons.filter((c) => c.status === 'available').length,
    conversationCount: store.db.supportConversations.filter(
      (c) => c.owner === `u:${user.id}` && c.status !== 'deleted'
    ).length,
  };
}

// 后台查看单个用户的会员等级、积分、优惠券与预约记录
app.get('/api/admin/users/:id/detail', auth, admin, (req, res) => {
  const user = store.db.users.find((u) => u.id === req.params.id && u.role !== 'admin');
  if (!user) return fail(res, 404, '用户不存在');
  const coupons = (store.db.coupons || []).filter((c) => c.userId === user.id);
  const bookings = (store.db.bookings || []).filter((b) => b.userId === user.id)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const pointLogs = (store.db.pointLogs || []).filter((x) => x.userId === user.id);
  return ok(res, {
    profile: store.publicUser(user),
    stats: {
      level: store.resolveUserLevel(user).level,
      points: user.points || 0,
      vipTarget: user.vipTarget || 1000,
      memberSince: user.memberSince || (user.createdAt || '').slice(0, 10),
      bookingCount: bookings.length,
      couponCount: coupons.length,
      couponAvailableCount: coupons.filter((c) => c.status === 'available').length,
    },
    pointLogs,
    coupons,
    bookings,
  });
});

app.get('/api/admin/users', auth, admin, (req, res) => {
  const { q = '', source = '', status = '' } = req.query;
  const keyword = String(q).trim().toLowerCase();
  let items = store.db.users.filter((u) => u.role !== 'admin');
  if (keyword) items = items.filter((u) => [u.name, u.username, u.id].join(' ').toLowerCase().includes(keyword));
  if (source) items = items.filter((u) => (u.source || u.provider || 'password') === source);
  if (status) items = items.filter((u) => (u.status || 'active') === status);
  items = items.map(shapeAdminUser).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return ok(res, { items, total: items.length });
});

app.patch('/api/admin/users/:id', auth, admin, (req, res) => {
  const user = store.db.users.find((u) => u.id === req.params.id && u.role !== 'admin');
  if (!user) return fail(res, 404, '用户不存在');
  const body = req.body || {};
  if (body.status !== undefined) {
    if (!['active', 'disabled'].includes(body.status)) return fail(res, 400, '用户状态无效');
    user.status = body.status;
  }
  if (body.note !== undefined) user.note = String(body.note).slice(0, 500);
  if (body.name !== undefined && String(body.name).trim()) user.name = String(body.name).trim().slice(0, 40);
  store.persist();
  return ok(res, shapeAdminUser(user));
});

// ---------- 后台：运营活动（会员等级 / 积分 / 优惠券）----------
function normalizeLevel(body = {}, base = {}) {
  const color = String(body.color ?? base.color ?? '');
  const minGrowth = Math.max(0, Math.min(10000000, Math.trunc(Number(body.minGrowth ?? base.minGrowth ?? base.minPoints ?? 0) || 0)));
  return {
    id: base.id || String(body.id || '').trim() || `lv-${Date.now()}`,
    name: String(body.name ?? base.name ?? '').trim().slice(0, 30) || '新等级',
    minGrowth,
    minPoints: minGrowth, // 历史字段，保持与成长值阈值一致
    pointMultiplier: Math.max(1, Math.min(5, Number(body.pointMultiplier ?? base.pointMultiplier ?? 1) || 1)),
    maxDeductPercent: Math.max(0, Math.min(100, Math.trunc(Number(body.maxDeductPercent ?? base.maxDeductPercent ?? 20) || 0))),
    color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#9c96a8',
    benefit: String(body.benefit ?? base.benefit ?? '').trim().slice(0, 200),
    order: Math.max(1, Math.trunc(Number(body.order ?? base.order ?? 1) || 1)),
    active: body.active === undefined ? base.active !== false : !!body.active,
  };
}

// 积分规则：获取 / 上限 / 有效期 / 消耗。数值统一做范围保护，避免后台误填导致成本失控
function normalizePointRules(body = {}, base = {}) {
  const num = (v, fallback, max = 100000) => Math.max(0, Math.min(max, Math.trunc(Number(v ?? fallback) || 0)));
  const bool = (v, fallback) => (v === undefined ? fallback : !!v);
  const mode = body.expireMode ?? base.expireMode;
  const notifyDays = Array.isArray(body.expireNotifyDays)
    ? body.expireNotifyDays.map((n) => Math.trunc(Number(n) || 0)).filter((n) => n > 0 && n <= 365).slice(0, 5)
    : (Array.isArray(base.expireNotifyDays) ? base.expireNotifyDays : [30, 7, 1]);
  return {
    enabled: bool(body.enabled, base.enabled !== false),
    // 获取
    signIn: num(body.signIn, base.signIn ?? 5, 10000),
    signInStreakDays: num(body.signInStreakDays, base.signInStreakDays ?? 7, 365),
    signInStreakBonus: num(body.signInStreakBonus, base.signInStreakBonus ?? 20, 10000),
    review: num(body.review, base.review ?? 15, 10000),
    reviewWithImage: num(body.reviewWithImage, base.reviewWithImage ?? 15, 10000),
    reviewRequireOrder: bool(body.reviewRequireOrder, base.reviewRequireOrder !== false),
    booking: num(body.booking, base.booking ?? 0, 100000),
    bookingRate: num(body.bookingRate, base.bookingRate ?? 2, 100),
    bookingMinPoints: num(body.bookingMinPoints, base.bookingMinPoints ?? 0, 100000),
    firstBooking: num(body.firstBooking, base.firstBooking ?? 200, 100000),
    profileComplete: num(body.profileComplete, base.profileComplete ?? 50, 10000),
    invite: num(body.invite, base.invite ?? 300, 100000),
    inviteMinOrderAmount: num(body.inviteMinOrderAmount, base.inviteMinOrderAmount ?? 20000, 10000000),
    birthday: num(body.birthday, base.birthday ?? 200, 100000),
    memberDayDouble: bool(body.memberDayDouble, base.memberDayDouble !== false),
    memberDay: Math.max(1, Math.min(31, Math.trunc(Number(body.memberDay ?? base.memberDay ?? 1) || 1))),
    // 上限
    monthlyCap: num(body.monthlyCap, base.monthlyCap ?? 5000, 1000000),
    dailyReviewThreshold: num(body.dailyReviewThreshold, base.dailyReviewThreshold ?? 2000, 1000000),
    // 有效期
    expireMode: mode === 'days' ? 'days' : 'yearEnd',
    expireDays: num(body.expireDays, base.expireDays ?? 365, 3650),
    activityExpireDays: num(body.activityExpireDays, base.activityExpireDays ?? 90, 3650),
    expireNotifyDays: notifyDays,
    revivePercent: num(body.revivePercent, base.revivePercent ?? 50, 100),
    reviveLimit: num(body.reviveLimit, base.reviveLimit ?? 1, 10),
    // 消耗
    deductEnabled: bool(body.deductEnabled, base.deductEnabled !== false),
    deductRate: num(body.deductRate, base.deductRate ?? 100, 10000),
    maxDeductPercent: num(body.maxDeductPercent, base.maxDeductPercent ?? 40, 100),
    couponExchangeEnabled: bool(body.couponExchangeEnabled, base.couponExchangeEnabled !== false),
    note: String(body.note ?? base.note ?? '').trim().slice(0, 300),
  };
}

function normalizeCouponTemplate(body = {}, base = {}) {
  return {
    id: base.id || String(body.id || '').trim() || `ct-${Date.now()}`,
    title: String(body.title ?? base.title ?? '').trim().slice(0, 60) || '新优惠券',
    amount: Math.max(0, Math.min(1000000, Math.trunc(Number(body.amount ?? base.amount ?? 0) || 0))),
    condition: String(body.condition ?? base.condition ?? '').trim().slice(0, 100),
    validDays: Math.max(1, Math.min(3650, Math.trunc(Number(body.validDays ?? base.validDays ?? 30) || 30))),
    pointsPrice: Math.max(0, Math.min(1000000, Math.trunc(Number(body.pointsPrice ?? base.pointsPrice ?? 0) || 0))),
    note: String(body.note ?? base.note ?? '').trim().slice(0, 200),
    active: body.active === undefined ? base.active !== false : !!body.active,
  };
}

const MALL_CATEGORIES = ['featured', 'hot', 'cash', 'new'];
const MALL_REDEEM_STATUSES = ['pending', 'processing', 'completed', 'cancelled'];

function normalizeMallI18n(value, fallback = {}, max = 120) {
  const out = {};
  ['zh', 'ko', 'ja'].forEach((lang) => {
    let v = value && typeof value === 'object' ? value[lang] : value;
    if (v === undefined || v === null) v = fallback[lang];
    out[lang] = String(v ?? '').trim().slice(0, max);
  });
  return out;
}

function normalizeMallProduct(body = {}, base = {}) {
  const num = (v, fallback, max) => Math.max(0, Math.min(max, Math.trunc(Number(v ?? fallback) || 0)));
  const name = normalizeMallI18n(body.name, base.name || { zh: '新商品', ko: '새 상품', ja: '新商品' }, 80);
  if (!name.zh && !name.ko && !name.ja) name.zh = '新商品';
  const image = String(body.image ?? base.image ?? '').trim().slice(0, 2000000);
  return {
    id: base.id || String(body.id || '').trim() || `mall-${Date.now()}`,
    name,
    badge: normalizeMallI18n(body.badge, base.badge || {}, 30),
    description: normalizeMallI18n(body.description, base.description || {}, 160),
    category: MALL_CATEGORIES.includes(body.category) ? body.category : (MALL_CATEGORIES.includes(base.category) ? base.category : 'featured'),
    price: num(body.price, base.price ?? 0, 1000000),
    stock: num(body.stock, base.stock ?? 0, 1000000),
    sold: num(body.sold, base.sold ?? 0, 1000000),
    image: image && !/^(\/uploads\/|https?:\/\/)/i.test(image) ? '' : image,
    status: body.status === undefined ? (base.status === 'off' ? 'off' : 'active') : (body.status === 'off' ? 'off' : 'active'),
    order: Math.max(1, Math.min(9999, Math.trunc(Number(body.order ?? base.order ?? 1) || 1))),
    createdAt: base.createdAt || new Date().toISOString(),
  };
}

function shapeMallRedemption(r) {
  const u = (store.db.users || []).find((x) => x.id === r.userId);
  return {
    ...r,
    userName: u?.nickname || u?.name || r.userName || '',
    userUsername: u?.username || r.userUsername || '',
  };
}

function userMap() {
  const map = new Map();
  (store.db.users || []).forEach((u) => map.set(u.id, u));
  return map;
}

// 会员等级配置与用户分布
app.get('/api/admin/member-levels', auth, admin, (_req, res) => {
  const levels = [...(store.db.memberLevels || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const items = levels.map((l) => ({
    ...l,
    userCount: (store.db.users || []).filter((u) => store.resolveUserLevel(u).levelId === l.id).length,
  }));
  return ok(res, { items, total: items.length });
});
app.post('/api/admin/member-levels', auth, admin, (req, res) => {
  const level = normalizeLevel(req.body || {});
  if ((store.db.memberLevels || []).some((l) => l.id === level.id)) return fail(res, 400, '等级 ID 已存在');
  store.db.memberLevels.push(level);
  store.persist();
  return ok(res, level);
});
app.patch('/api/admin/member-levels/:id', auth, admin, (req, res) => {
  const index = (store.db.memberLevels || []).findIndex((l) => l.id === req.params.id);
  if (index < 0) return fail(res, 404, '等级不存在');
  const level = normalizeLevel(req.body || {}, store.db.memberLevels[index]);
  store.db.memberLevels[index] = level;
  store.persist();
  return ok(res, level);
});
app.delete('/api/admin/member-levels/:id', auth, admin, (req, res) => {
  const index = (store.db.memberLevels || []).findIndex((l) => l.id === req.params.id);
  if (index < 0) return fail(res, 404, '等级不存在');
  if (store.db.memberLevels.length <= 1) return fail(res, 400, '至少保留一个会员等级');
  store.db.memberLevels.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});

// 积分规则与积分流水
app.get('/api/admin/point-rules', auth, admin, (_req, res) => ok(res, normalizePointRules(store.db.pointRules || {})));
app.put('/api/admin/point-rules', auth, admin, (req, res) => {
  store.db.pointRules = normalizePointRules(req.body || {}, store.db.pointRules || {});
  store.persist();
  return ok(res, store.db.pointRules);
});
app.get('/api/admin/point-logs', auth, admin, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const map = userMap();
  let items = (store.db.pointLogs || []).map((log) => {
    const u = map.get(log.userId);
    return { ...log, userName: u?.name || '', userUsername: u?.username || '', admin: log.admin || '' };
  });
  if (q) items = items.filter((x) => [x.userName, x.userUsername, x.ref, x.type, x.id, x.admin].join(' ').toLowerCase().includes(q));
  items.sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));
  return ok(res, { items, total: items.length });
});
app.post('/api/admin/points/adjust', auth, admin, (req, res) => {
  const { userId, amount, reason } = req.body || {};
  const user = (store.db.users || []).find((u) => u.id === userId && u.role !== 'admin');
  if (!user) return fail(res, 404, '用户不存在');
  const delta = Math.trunc(Number(amount));
  if (!Number.isFinite(delta) || delta === 0) return fail(res, 400, '积分变动值不能为 0');
  if (Math.abs(delta) > 100000) return fail(res, 400, '单次调整不能超过 100000 积分');
  if (delta < 0 && (user.points || 0) + delta < 0) return fail(res, 400, '用户可用积分不足');
  const ref = String(reason || 'admin_adjust').trim().slice(0, 100);
  const operator = req.user?.name || '管理员';
  // 人工补发不占月度上限、按活动积分短有效期计；扣减不影响成长值
  const log = delta > 0
    ? awardPoints(user, delta, ref, operator, { ignoreCap: true, activity: true, source: 'admin' })
    : spendPoints(user, Math.abs(delta), ref, operator);
  store.persist();
  return ok(res, { points: user.points || 0, growth: user.growth || 0, log });
});

// 优惠券模板与发放记录
app.get('/api/admin/coupon-templates', auth, admin, (_req, res) => {
  const items = [...(store.db.couponTemplates || [])].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return ok(res, { items, total: items.length });
});
app.post('/api/admin/coupon-templates', auth, admin, (req, res) => {
  const tpl = normalizeCouponTemplate(req.body || {});
  if ((store.db.couponTemplates || []).some((t) => t.id === tpl.id)) return fail(res, 400, '模板 ID 已存在');
  store.db.couponTemplates.push(tpl);
  store.persist();
  return ok(res, tpl);
});
app.patch('/api/admin/coupon-templates/:id', auth, admin, (req, res) => {
  const index = (store.db.couponTemplates || []).findIndex((t) => t.id === req.params.id);
  if (index < 0) return fail(res, 404, '优惠券模板不存在');
  store.db.couponTemplates[index] = normalizeCouponTemplate(req.body || {}, store.db.couponTemplates[index]);
  store.persist();
  return ok(res, store.db.couponTemplates[index]);
});
app.delete('/api/admin/coupon-templates/:id', auth, admin, (req, res) => {
  const index = (store.db.couponTemplates || []).findIndex((t) => t.id === req.params.id);
  if (index < 0) return fail(res, 404, '优惠券模板不存在');
  store.db.couponTemplates.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});
app.get('/api/admin/coupons', auth, admin, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '');
  const map = userMap();
  let items = (store.db.coupons || []).map((c) => {
    const u = map.get(c.userId);
    return { ...c, userName: u?.name || '', userUsername: u?.username || '' };
  });
  if (status) items = items.filter((c) => c.status === status);
  if (q) items = items.filter((c) => [c.userName, c.userUsername, c.title, c.id, c.condition].join(' ').toLowerCase().includes(q));
  items.sort((a, b) => String(b.validTo || '').localeCompare(String(a.validTo || '')));
  return ok(res, { items, total: items.length });
});
app.post('/api/admin/coupons/issue', auth, admin, (req, res) => {
  const { templateId, userIds, all } = req.body || {};
  const tpl = (store.db.couponTemplates || []).find((t) => t.id === templateId && t.active !== false);
  if (!tpl) return fail(res, 404, '优惠券模板不存在或已停用');
  const users = all
    ? (store.db.users || []).filter((u) => u.role !== 'admin' && (u.status || 'active') === 'active')
    : (Array.isArray(userIds) ? userIds.map((id) => store.db.users.find((u) => u.id === id)).filter(Boolean) : []);
  if (!users.length) return fail(res, 400, '请选择要发放的用户');
  const valid = new Date();
  valid.setDate(valid.getDate() + (tpl.validDays || 30));
  const validTo = `${valid.getFullYear()}-${String(valid.getMonth() + 1).padStart(2, '0')}-${String(valid.getDate()).padStart(2, '0')}`;
  store.db.coupons = store.db.coupons || [];
  const issued = [];
  users.forEach((u) => {
    const coupon = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: u.id,
      title: tpl.title,
      amount: tpl.amount,
      condition: tpl.condition,
      status: 'available',
      validTo,
      note: tpl.note || '',
      templateId: tpl.id,
      issuedAt: new Date().toISOString(),
    };
    store.db.coupons.push(coupon);
    issued.push(coupon);
  });
  store.persist();
  return ok(res, { issued: issued.length });
});
app.patch('/api/admin/coupons/:id', auth, admin, (req, res) => {
  const coupon = (store.db.coupons || []).find((c) => c.id === req.params.id);
  if (!coupon) return fail(res, 404, '优惠券不存在');
  const status = String(req.body?.status || '');
  if (!['available', 'used', 'expired'].includes(status)) return fail(res, 400, '优惠券状态无效');
  coupon.status = status;
  store.persist();
  return ok(res, coupon);
});
app.delete('/api/admin/coupons/:id', auth, admin, (req, res) => {
  const index = (store.db.coupons || []).findIndex((c) => c.id === req.params.id);
  if (index < 0) return fail(res, 404, '优惠券不存在');
  store.db.coupons.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});

// ---------- 后台：积分商城 ----------
app.get('/api/admin/mall/products', auth, admin, (_req, res) => {
  const items = [...(store.db.mallProducts || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const redeemed = store.db.mallRedemptions || [];
  return ok(res, {
    items: items.map((p) => ({ ...p, redemptionCount: redeemed.filter((r) => r.productId === p.id).length })),
    total: items.length,
  });
});
app.post('/api/admin/mall/products', auth, admin, (req, res) => {
  const product = normalizeMallProduct(req.body || {});
  if ((store.db.mallProducts || []).some((p) => p.id === product.id)) return fail(res, 400, '商品 ID 已存在');
  store.db.mallProducts = store.db.mallProducts || [];
  store.db.mallProducts.push(product);
  store.persist();
  return ok(res, product);
});
app.patch('/api/admin/mall/products/:id', auth, admin, (req, res) => {
  const index = (store.db.mallProducts || []).findIndex((p) => p.id === req.params.id);
  if (index < 0) return fail(res, 404, '商品不存在');
  const product = normalizeMallProduct(req.body || {}, store.db.mallProducts[index]);
  product.id = req.params.id;
  store.db.mallProducts[index] = product;
  store.persist();
  return ok(res, product);
});
app.delete('/api/admin/mall/products/:id', auth, admin, (req, res) => {
  if ((store.db.mallRedemptions || []).some((r) => r.productId === req.params.id)) {
    return fail(res, 400, '该商品已有兑换记录，不能删除，请改为下架');
  }
  const index = (store.db.mallProducts || []).findIndex((p) => p.id === req.params.id);
  if (index < 0) return fail(res, 404, '商品不存在');
  store.db.mallProducts.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});

app.get('/api/admin/mall/redemptions', auth, admin, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '');
  let items = (store.db.mallRedemptions || []).map(shapeMallRedemption);
  if (status && MALL_REDEEM_STATUSES.includes(status)) items = items.filter((r) => r.status === status);
  if (q) items = items.filter((r) => [r.id, r.userName, r.userUsername, r.productName?.zh, r.productName?.ko, r.productName?.ja, r.note].join(' ').toLowerCase().includes(q));
  items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return ok(res, { items, total: items.length });
});
app.patch('/api/admin/mall/redemptions/:id', auth, admin, (req, res) => {
  const redemption = (store.db.mallRedemptions || []).find((r) => r.id === req.params.id);
  if (!redemption) return fail(res, 404, '兑换记录不存在');
  const { status, note } = req.body || {};
  if (status !== undefined && !MALL_REDEEM_STATUSES.includes(status)) return fail(res, 400, '发放状态无效');
  if (redemption.status === 'cancelled' && status && status !== 'cancelled') return fail(res, 400, '已取消的兑换不能恢复');
  const previous = redemption.status;
  if (status) redemption.status = status;
  if (note !== undefined) redemption.note = String(note).trim().slice(0, 300);
  redemption.handledBy = req.user?.name || '管理员';
  redemption.updatedAt = new Date().toISOString();
  if (status === 'cancelled' && previous !== 'cancelled') {
    const user = (store.db.users || []).find((u) => u.id === redemption.userId);
    const product = (store.db.mallProducts || []).find((p) => p.id === redemption.productId);
    if (user) {
      refundPoints(user, redemption.points || 0, `mall_refund:${redemption.id}`, req.user?.name || '管理员');
    }
    if (product) {
      product.stock = (product.stock || 0) + 1;
      product.sold = Math.max(0, (product.sold || 0) - 1);
    }
  }
  store.persist();
  return ok(res, shapeMallRedemption(redemption));
});

// ---------- 后台：客服咨询与跟单 ----------
app.get('/api/admin/support/conversations', auth, admin, (req, res) => {
  const { q = '', status = '', followUp = '' } = req.query;
  const keyword = String(q).trim().toLowerCase();
  let items = store.db.supportConversations.filter((c) => c.status !== 'deleted');
  if (status) items = items.filter((c) => c.status === status);
  if (followUp) items = items.filter((c) => (c.followUp || 'pending') === followUp);
  if (keyword) items = items.filter((c) => {
    const shaped = shapeConversation(c);
    return [shaped.customer?.name, shaped.customer?.username, shaped.placeName, shaped.id, shaped.lastMessage]
      .join(' ').toLowerCase().includes(keyword);
  });
  items = items.map(shapeConversation).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return ok(res, { items, total: items.length });
});

app.get('/api/admin/support/conversations/:id', auth, admin, (req, res) => {
  const conversation = store.db.supportConversations.find((c) => c.id === req.params.id && c.status !== 'deleted');
  if (!conversation) return fail(res, 404, '会话不存在');
  let changed = false;
  conversation.messages.forEach((m) => {
    if (m.role === 'user' && !m.readByAdmin) { m.readByAdmin = true; changed = true; }
  });
  if (!conversation.customer) { conversation.customer = customerInfo(conversation.owner); changed = true; }
  if (changed) store.persist();
  return ok(res, shapeConversation(conversation));
});

app.get('/api/admin/support/conversations/:id/messages', auth, admin, (req, res) => {
  const conversation = store.db.supportConversations.find((c) => c.id === req.params.id && c.status !== 'deleted');
  if (!conversation) return fail(res, 404, '会话不存在');
  let changed = false;
  conversation.messages.forEach((m) => {
    if (m.role === 'user' && !m.readByAdmin) { m.readByAdmin = true; changed = true; }
  });
  if (changed) store.persist();
  return ok(res, conversation.messages);
});

app.post('/api/admin/support/conversations/:id/messages', auth, admin, (req, res) => {
  const conversation = store.db.supportConversations.find((c) => c.id === req.params.id && c.status !== 'deleted');
  if (!conversation) return fail(res, 404, '会话不存在');
  if (conversation.status !== 'active') return fail(res, 400, '会话已结束，无法回复');
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) return fail(res, 400, '请输入回复内容');
  conversation.messages.push(msg('agent', text, {
    source: 'admin', author: req.user.name, readByAdmin: true,
  }));
  // 人工回复后默认接管会话，停止自动回复；客服可手动重新开启
  conversation.autoReply = false;
  if (!conversation.assignedTo) conversation.assignedTo = req.user.name;
  if ((conversation.followUp || 'pending') === 'pending') conversation.followUp = 'following';
  conversation.updatedAt = new Date().toISOString();
  store.persist();
  return ok(res, conversation.messages);
});

app.patch('/api/admin/support/conversations/:id', auth, admin, (req, res) => {
  const conversation = store.db.supportConversations.find((c) => c.id === req.params.id && c.status !== 'deleted');
  if (!conversation) return fail(res, 404, '会话不存在');
  const body = req.body || {};
  if (body.followUp !== undefined) {
    if (!['pending', 'following', 'done'].includes(body.followUp)) return fail(res, 400, '跟单状态无效');
    conversation.followUp = body.followUp;
  }
  if (body.note !== undefined) conversation.note = String(body.note).slice(0, 1000);
  if (body.assignedTo !== undefined) conversation.assignedTo = String(body.assignedTo).trim().slice(0, 40);
  if (body.autoReply !== undefined) conversation.autoReply = Boolean(body.autoReply);
  if (body.status !== undefined) {
    if (!['active', 'closed'].includes(body.status)) return fail(res, 400, '会话状态无效');
    conversation.status = body.status;
  }
  conversation.updatedAt = new Date().toISOString();
  store.persist();
  return ok(res, shapeConversation(conversation));
});

app.get('/api/admin/bookings', auth, admin, (_req, res) => ok(res, store.db.bookings));
app.patch('/api/admin/bookings/:id', auth, admin, (req, res) => {
  const booking = store.db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return fail(res, 404, '预约不存在');
  const { status } = req.body || {};
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) return fail(res, 400, '状态无效');
  const previous = booking.status;
  booking.status = status;
  booking.updatedAt = new Date().toISOString();

  // 预约奖励仅在状态首次变为“已完成”时发放，重复更新或取消后重新完成不重复加分
  // 发放公式：实付金额 × 比例 + 固定分，再乘等级倍率；会员日双倍；首单与邀请另有奖励
  let pointAward = null;
  if (status === 'completed' && previous !== 'completed' && booking.userId) {
    const ref = `booking_complete:${booking.id}`;
    const user = (store.db.users || []).find((u) => u.id === booking.userId);
    const logs = store.db.pointLogs || [];
    const alreadyAwarded = booking.pointAwarded || logs.some((l) => l.userId === booking.userId && l.ref === ref);
    const rules = normalizePointRules(store.db.pointRules || {});
    if (user && !alreadyAwarded && rules.enabled !== false) {
      const levelInfo = store.resolveUserLevel(user);
      const paid = Math.max(0, (Number(booking.price) || 0) - (Number(booking.discount) || 0));
      let amount = Math.trunc(Number(rules.booking) || 0);
      if (rules.bookingRate > 0) amount += Math.round(paid * rules.bookingRate / 100);
      amount = Math.max(amount, Math.trunc(Number(rules.bookingMinPoints) || 0));
      amount = Math.round(amount * (levelInfo.pointMultiplier || 1));
      const doubleDay = rules.memberDayDouble && new Date().getDate() === Number(rules.memberDay);
      if (doubleDay) amount *= 2;
      const log = awardPoints(user, amount, ref, req.user?.name || '管理员', { source: 'booking' });
      booking.pointAwarded = true;
      const breakdown = { base: amount, multiplier: levelInfo.pointMultiplier || 1, doubleDay, firstBooking: 0, invite: 0 };

      // 首单奖励：每个用户仅一次
      const firstRef = 'first_booking';
      const hasCompletedBefore = (store.db.bookings || []).some((b) => b.userId === booking.userId && b.id !== booking.id && b.status === 'completed');
      if (rules.firstBooking > 0 && !hasCompletedBefore && !logs.some((l) => l.userId === booking.userId && l.ref === firstRef)) {
        const firstLog = awardPoints(user, rules.firstBooking, firstRef, 'system', { source: 'first_booking' });
        if (firstLog) breakdown.firstBooking = firstLog.change;
      }

      // 邀请奖励：被邀请人首单实付达到门槛后，邀请人与被邀请人各得一份
      if (user.invitedBy && paid >= (rules.inviteMinOrderAmount || 0) && rules.invite > 0) {
        const inviteRef = `invite:${user.id}`;
        if (!logs.some((l) => l.ref === inviteRef)) {
          const inviter = (store.db.users || []).find((u) => u.id === user.invitedBy);
          const inviteeLog = awardPoints(user, rules.invite, inviteRef, 'system', { source: 'invite' });
          if (inviter) awardPoints(inviter, rules.invite, inviteRef, 'system', { source: 'invite' });
          if (inviteeLog) breakdown.invite = inviteeLog.change;
        }
      }

      pointAward = {
        points: (log?.change || 0) + breakdown.firstBooking + breakdown.invite,
        totalPoints: user.points,
        log,
        breakdown,
      };
    }
  }
  store.persist();
  return ok(res, { ...booking, pointAward });
});

const DEFAULT_PLACE_IMAGE = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80';

// 将后台表单输入规整为前端详情页直接可用的数据结构
function parseList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

// 相册显示设置：每张图片独立记录裁剪焦点与显示方式，兼容旧数据（默认居中裁剪）
function normalizeImageSettings(value, count) {
  const clamp = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50;
  };
  const list = Array.isArray(value) ? value : [];
  return Array.from({ length: count }, (_, i) => {
    const item = list[i] && typeof list[i] === 'object' ? list[i] : {};
    return {
      fit: item.fit === 'contain' ? 'contain' : 'cover',
      x: clamp(item.x),
      y: clamp(item.y),
    };
  });
}

// 规范化套餐多币种价格：以 KRW 为基准，未填写的币种按当前汇率换算
function normalizeMultiPrice(value, krwPrice) {
  const base = Math.max(0, Number(krwPrice) || 0);
  const out = { KRW: base };
  const curr = store.db.currency || {};
  (curr.currencies || []).forEach((c) => {
    if (c.code === 'KRW') return;
    const rate = Number(c.rate) || 0;
    const provided = value && value[c.code] !== undefined && value[c.code] !== '' ? Number(value[c.code]) : NaN;
    out[c.code] = Number.isFinite(provided) ? Math.max(0, provided) : Math.round(base * rate * 100) / 100;
  });
  return out;
}

function normalizePackages(value, fallbackPrice = 0) {
  const list = Array.isArray(value) ? value : [];
  const items = list
    .filter((p) => p && String(p.name || '').trim())
    .map((p, i) => ({
      id: String(p.id || `p${i + 1}`).trim(),
      name: String(p.name).trim().slice(0, 80),
      price: Math.max(0, Number(p.price) || 0),
      prices: normalizeMultiPrice(p.prices, p.price),
      duration: String(p.duration || '').trim().slice(0, 40),
      capacity: String(p.capacity || '').trim().slice(0, 40),
      includes: parseList(p.includes).slice(0, 12),
      note: String(p.note || '').trim().slice(0, 300),
    }));
  if (!items.length && Number(fallbackPrice) > 0) {
    items.push({
      id: 'p1', name: '标准套餐', price: Number(fallbackPrice),
      duration: '3 小时', capacity: '1 位玩家', includes: ['语音沟通'], note: '',
    });
  }
  return items;
}

function applyPlaceFields(target, body, creating = false) {
  const data = body || {};
  ['name', 'nameKo', 'category', 'district', 'region', 'address', 'summary', 'hours'].forEach((key) => {
    if (data[key] !== undefined) target[key] = String(data[key]).trim();
  });
  if (creating) {
    target.id = `place-${crypto.randomUUID().slice(0, 8)}`;
    target.rating = 0;
    target.reviewCount = 0;
    target.createdAt = new Date().toISOString();
  }
  if (data.rating !== undefined) target.rating = Math.min(5, Math.max(0, Number(data.rating) || 0));
  if (data.reviewCount !== undefined) target.reviewCount = Math.max(0, Number(data.reviewCount) || 0);
  if (data.tags !== undefined) target.tags = parseList(data.tags);
  if (data.features !== undefined) target.features = parseList(data.features);
  if (data.notices !== undefined) target.notices = parseList(data.notices);
  if (data.description !== undefined) target.description = parseList(data.description);
  if (data.images !== undefined) {
    const images = parseList(data.images).slice(0, 6);
    target.images = images;
    const source = data.imageSettings !== undefined ? data.imageSettings : (target.imageSettings || []);
    target.imageSettings = normalizeImageSettings(source, images.length);
  } else if (data.imageSettings !== undefined && target.images) {
    target.imageSettings = normalizeImageSettings(data.imageSettings, target.images.length);
  }
  if (data.lateNight !== undefined) target.lateNight = Boolean(data.lateNight);
  if (data.featured !== undefined) target.featured = Boolean(data.featured);
  if (data.badges !== undefined) {
    target.badges = (Array.isArray(data.badges) ? data.badges : parseList(data.badges)).map((x) => String(x).trim()).filter(Boolean);
  } else if (creating) target.badges = [];
  if (data.status !== undefined) target.status = ['active', 'inactive'].includes(data.status) ? data.status : 'active';
  else if (creating) target.status = 'active';

  if (data.packages !== undefined || creating) {
    const packages = normalizePackages(data.packages, data.priceFrom || target.priceFrom);
    target.packages = packages;
    if (packages.length) {
      target.priceFrom = data.priceFrom !== undefined
        ? (Number(data.priceFrom) || 0)
        : Math.min(...packages.map((p) => p.price));
    }
  } else if (data.priceFrom !== undefined) {
    target.priceFrom = Number(data.priceFrom) || 0;
  }
  // 多币种价格：起价按当前汇率/提交值规范化
  if (data.priceFromPrices !== undefined || target.priceFrom !== undefined) {
    target.priceFromPrices = normalizeMultiPrice(data.priceFromPrices, target.priceFrom);
  }
  if (creating && !target.images?.length) target.images = [DEFAULT_PLACE_IMAGE];
  target.imageSettings = normalizeImageSettings(target.imageSettings, target.images.length);
  return target;
}

app.post('/api/admin/places', auth, admin, (req, res) => {
  const body = req.body || {};
  if (!String(body.name || '').trim() || !String(body.category || '').trim()) {
    return fail(res, 400, '请填写昵称和游戏分类');
  }
  const place = applyPlaceFields({
    nameKo: '', district: '韩服', region: '韩国--首尔', address: '', summary: '', description: [], images: [],
    priceFrom: 0, priceFromPrices: normalizeMultiPrice(null, 0), hours: '', lateNight: false, features: [], packages: [], notices: [], badges: [],
    featured: false, status: 'active',
  }, body, true);
  store.db.places.push(place);
  store.persist();
  return ok(res, place);
});

app.patch('/api/admin/places/:id', auth, admin, (req, res) => {
  const place = store.db.places.find((p) => p.id === req.params.id);
  if (!place) return fail(res, 404, '陪玩师不存在');
  applyPlaceFields(place, req.body || {}, false);
  store.persist();
  return ok(res, place);
});

app.delete('/api/admin/places/:id', auth, admin, (req, res) => {
  const index = store.db.places.findIndex((p) => p.id === req.params.id);
  if (index === -1) return fail(res, 404, '陪玩师不存在');
  store.db.places.splice(index, 1);
  store.persist();
  return ok(res, { deleted: true });
});

// ---------- 本地图片上传（管理员专用） ----------
const IMAGE_MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// 校验并保存 base64 图片，返回 { url, name, size } 或 { error }
function saveImageData(raw, prefix = 'place') {
  const match = String(raw || '').match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
  if (!match) return { error: '图片格式不正确' };
  const mime = match[1].toLowerCase();
  const ext = IMAGE_MIME_EXT[mime];
  if (!ext) return { error: '仅支持 PNG / JPG / WEBP / GIF 图片' };
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) return { error: '图片内容为空' };
  if (buffer.length > 8 * 1024 * 1024) return { error: '图片不能超过 8MB' };
  const isPng = buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isGif = buffer.slice(0, 3).toString('ascii').toUpperCase() === 'GIF';
  const isWebp = buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP';
  if (!(isPng || isJpg || isGif || isWebp)) return { error: '不是有效的图片文件' };
  const filename = `${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);
  return { url: `/uploads/${filename}`, name: filename, size: buffer.length };
}

app.post('/api/admin/upload', auth, admin, (req, res) => {
  const result = saveImageData(req.body?.data, 'place');
  if (result.error) return fail(res, 400, result.error);
  return ok(res, result);
});

// 头像上传（登录用户）
app.post('/api/profile/avatar', auth, (req, res) => {
  const result = saveImageData(req.body?.data, 'avatar');
  if (result.error) return fail(res, 400, result.error);
  req.user.avatar = result.url;
  store.persist();
  return ok(res, { ...result, profile: store.publicUser(req.user) });
});

app.delete('/api/admin/upload', auth, admin, (req, res) => {
  const url = String(req.body?.url || '');
  if (!url.startsWith('/uploads/')) return fail(res, 400, '非法的图片地址');
  const filename = path.basename(url);
  const target = path.join(uploadsDir, filename);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  return ok(res, { deleted: true });
});

// ---------- 安卓 APK 下载 ----------
// 优先从 dist（构建后 public 会被复制进去）读取，开发期回退到 public
function apkPath() {
  const inDist = path.join(root, 'dist', 'royal-garden.apk');
  if (fs.existsSync(inDist)) return inDist;
  return path.join(root, 'public', 'royal-garden.apk');
}
function serveApk(_req, res) {
  const file = apkPath();
  if (!fs.existsSync(file)) return fail(res, 404, 'APK 文件不存在');
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="royal-garden.apk"; filename*=UTF-8\'\'%E7%9A%87%E5%AE%B6%E8%8A%B1%E5%9B%AD.apk');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(file);
}
app.get('/download/royal-garden.apk', serveApk);
app.get('/download/app', serveApk);

// ---------- 生产环境静态资源 ----------
const dist = path.join(root, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  fail(res, 500, '服务器内部错误');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ROYAL GARDEN API running at http://localhost:${PORT}`);
});
