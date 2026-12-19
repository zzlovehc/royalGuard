// 后台管理独立 API 客户端：使用独立登录态存储键，与门户用户完全隔离
const BASE = '/api';
const TOKEN_KEY = 'royal_admin_token';
const USER_KEY = 'royal_admin_user';

export function getAdminToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAdminSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAdminSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getAdminUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

// 线上网关会过滤自定义请求头与查询参数，Cookie 是唯一可靠透传的载体。
function syncAdminCookie() {
  const t = getAdminToken();
  try {
    if (t) document.cookie = `np_admin_token=${encodeURIComponent(t)}; path=/; max-age=604800; SameSite=Lax`;
    else document.cookie = 'np_admin_token=; path=/; max-age=0; SameSite=Lax';
  } catch { /* 忽略 */ }
}

async function request(path, options = {}) {
  syncAdminCookie();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...options, headers, credentials: 'same-origin' });
  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error('服务器返回异常');
  }
  if (!res.ok || !json.ok) throw new Error(json.error || '请求失败');
  return json.data;
}

export const adminApi = {
  login: (data) => request('/admin/login', { method: 'POST', body: JSON.stringify(data) }),
  me: () => request('/admin/me'),
  overview: () => request('/admin/overview'),
  updateBookingStatus: (id, status) => request(`/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  addPlace: (data) => request('/admin/places', { method: 'POST', body: JSON.stringify(data) }),
  updatePlace: (id, data) => request(`/admin/places/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deletePlace: (id) => request(`/admin/places/${id}`, { method: 'DELETE' }),
  uploadImage: (dataUrl) => request('/admin/upload', { method: 'POST', body: JSON.stringify({ data: dataUrl }) }),
  deleteImage: (url) => request('/admin/upload', { method: 'DELETE', body: JSON.stringify({ url }) }),
  promo: () => request('/promo'),
  updatePromo: (data) => request('/admin/promo', { method: 'PATCH', body: JSON.stringify(data) }),
  banner: () => request('/admin/banner'),
  saveBanner: (data) => request('/admin/banner', { method: 'PUT', body: JSON.stringify(data) }),
  appDownload: () => request('/admin/app-download'),
  saveAppDownload: (data) => request('/admin/app-download', { method: 'PUT', body: JSON.stringify(data) }),
  currency: () => request('/admin/currency'),
  saveCurrency: (data) => request('/admin/currency', { method: 'PUT', body: JSON.stringify(data) }),
  events: () => request('/admin/events'),
  addEvent: (data) => request('/admin/events', { method: 'POST', body: JSON.stringify(data) }),
  updateEvent: (id, data) => request(`/admin/events/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteEvent: (id) => request(`/admin/events/${id}`, { method: 'DELETE' }),
  eventPopup: () => request('/admin/event-popup'),
  saveEventPopup: (data) => request('/admin/event-popup', { method: 'PUT', body: JSON.stringify(data) }),
  menus: () => request('/admin/menus'),
  saveMenus: (data) => request('/admin/menus', { method: 'PUT', body: JSON.stringify(data) }),
  badges: () => request('/admin/badges'),
  saveBadges: (data) => request('/admin/badges', { method: 'PUT', body: JSON.stringify({ badges: data }) }),
  supportChannels: () => request('/support/channels'),
  updateSupportChannels: (data) => request('/admin/support/channels', { method: 'PATCH', body: JSON.stringify(data) }),
  users: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/admin/users${qs ? `?${qs}` : ''}`);
  },
  updateUser: (id, data) => request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  userDetail: (id) => request(`/admin/users/${id}/detail`),

  // 运营活动：会员等级
  memberLevels: () => request('/admin/member-levels'),
  addMemberLevel: (data) => request('/admin/member-levels', { method: 'POST', body: JSON.stringify(data) }),
  updateMemberLevel: (id, data) => request(`/admin/member-levels/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMemberLevel: (id) => request(`/admin/member-levels/${id}`, { method: 'DELETE' }),
  // 运营活动：积分
  pointRules: () => request('/admin/point-rules'),
  savePointRules: (data) => request('/admin/point-rules', { method: 'PUT', body: JSON.stringify(data) }),
  pointLogs: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/admin/point-logs${qs ? `?${qs}` : ''}`);
  },
  adjustPoints: (data) => request('/admin/points/adjust', { method: 'POST', body: JSON.stringify(data) }),
  // 运营活动：优惠券
  couponTemplates: () => request('/admin/coupon-templates'),
  addCouponTemplate: (data) => request('/admin/coupon-templates', { method: 'POST', body: JSON.stringify(data) }),
  updateCouponTemplate: (id, data) => request(`/admin/coupon-templates/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCouponTemplate: (id) => request(`/admin/coupon-templates/${id}`, { method: 'DELETE' }),
  issuedCoupons: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/admin/coupons${qs ? `?${qs}` : ''}`);
  },
  issueCoupons: (data) => request('/admin/coupons/issue', { method: 'POST', body: JSON.stringify(data) }),
  updateCoupon: (id, data) => request(`/admin/coupons/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCoupon: (id) => request(`/admin/coupons/${id}`, { method: 'DELETE' }),
  // 运营活动：积分商城
  mallProducts: () => request('/admin/mall/products'),
  addMallProduct: (data) => request('/admin/mall/products', { method: 'POST', body: JSON.stringify(data) }),
  updateMallProduct: (id, data) => request(`/admin/mall/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMallProduct: (id) => request(`/admin/mall/products/${id}`, { method: 'DELETE' }),
  mallRedemptions: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/admin/mall/redemptions${qs ? `?${qs}` : ''}`);
  },
  updateMallRedemption: (id, data) => request(`/admin/mall/redemptions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  supportConversations: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/admin/support/conversations${qs ? `?${qs}` : ''}`);
  },
  supportConversation: (id) => request(`/admin/support/conversations/${id}`),
  supportMessages: (id) => request(`/admin/support/conversations/${id}/messages`),
  replySupport: (id, text) => request(`/admin/support/conversations/${id}/messages`, {
    method: 'POST', body: JSON.stringify({ text }),
  }),
  updateConversation: (id, data) => request(`/admin/support/conversations/${id}`, {
    method: 'PATCH', body: JSON.stringify(data),
  }),
};
