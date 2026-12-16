const BASE = '/api';

function token() {
  return localStorage.getItem('nightpass_token');
}

function visitorId() {
  let id = localStorage.getItem('nightpass_visitor');
  if (!id) {
    id = `v-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('nightpass_visitor', id);
  }
  return id;
}

// 线上网关会过滤自定义请求头与查询参数，Cookie 是唯一可靠透传的载体。
// 每次请求前把门户 token 同步到 cookie（同源、可随请求自动携带）。
function syncTokenCookie() {
  const t = token();
  try {
    if (t) document.cookie = `np_token=${encodeURIComponent(t)}; path=/; max-age=604800; SameSite=Lax`;
    else document.cookie = 'np_token=; path=/; max-age=0; SameSite=Lax';
    document.cookie = `np_vid=${encodeURIComponent(visitorId())}; path=/; max-age=604800; SameSite=Lax`;
  } catch { /* 忽略隐私模式下的写入失败 */ }
}

async function request(path, options = {}) {
  syncTokenCookie();
  const headers = { 'Content-Type': 'application/json', 'X-Visitor-Id': visitorId(), ...(options.headers || {}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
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

export const api = {
  health: () => request('/health'),
  bootstrap: () => request('/bootstrap'),
  promo: () => request('/promo'),
  updatePromo: (data) => request('/admin/promo', { method: 'PATCH', body: JSON.stringify(data) }),
  places: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/places${qs ? `?${qs}` : ''}`);
  },
  place: (id) => request(`/places/${id}`),
  events: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/events${qs ? `?${qs}` : ''}`);
  },
  event: (id) => request(`/events/${id}`),
  eventPopup: () => request('/event-popup'),
  appDownload: () => request('/app-download'),
  guides: () => request('/guides'),
  guide: (id) => request(`/guides/${id}`),
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  socialLogin: (provider) => request('/auth/social', { method: 'POST', body: JSON.stringify({ provider }) }),
  me: () => request('/auth/me'),
  checkin: () => request('/checkin', { method: 'POST' }),
  mallProducts: () => request('/points-mall'),
  mallCoupons: () => request('/points-mall/coupons'),
  exchangeCoupon: (templateId) => request('/points-mall/exchange-coupon', { method: 'POST', body: JSON.stringify({ templateId }) }),
  myRedemptions: () => request('/points-mall/redemptions'),
  redeemProduct: (productId) => request('/points-mall/redeem', { method: 'POST', body: JSON.stringify({ productId }) }),
  profile: () => request('/profile'),
  updateProfile: (data) => request('/profile', { method: 'PATCH', body: JSON.stringify(data) }),
  uploadAvatar: (data) => request('/profile/avatar', { method: 'POST', body: JSON.stringify(data) }),
  createBooking: (data) => request('/bookings', { method: 'POST', body: JSON.stringify(data) }),
  deductInfo: (price) => request(`/bookings/deduct-info?price=${encodeURIComponent(price)}`),
  myBookings: () => request('/bookings/my'),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
  reviews: () => request('/reviews'),
  addReview: (data) => request('/reviews', { method: 'POST', body: JSON.stringify(data) }),
  adminOverview: () => request('/admin/overview'),
  adminBookings: () => request('/admin/bookings'),
  updateBookingStatus: (id, status) => request(`/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  addPlace: (data) => request('/admin/places', { method: 'POST', body: JSON.stringify(data) }),
  updatePlace: (id, data) => request(`/admin/places/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deletePlace: (id) => request(`/admin/places/${id}`, { method: 'DELETE' }),
  supportChannels: () => request('/support/channels'),
  supportConversations: () => request('/support/conversations'),
  startConversation: (data) => request('/support/conversations', { method: 'POST', body: JSON.stringify(data) }),
  supportMessages: (id) => request(`/support/conversations/${id}/messages`),
  sendSupportMessage: (id, text) => request(`/support/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify({ text }) }),
  closeConversation: (id) => request(`/support/conversations/${id}/close`, { method: 'POST' }),
  deleteConversation: (id) => request(`/support/conversations/${id}`, { method: 'DELETE' }),
  updateSupportChannels: (data) => request('/admin/support/channels', { method: 'PATCH', body: JSON.stringify(data) }),
};

export const formatKRW = (value) => `₩${Number(value || 0).toLocaleString('ko-KR')}`;
export const statusText = (status) => ({ pending: '待确认', confirmed: '已确认', completed: '已完成', cancelled: '已取消' }[status] || status);
export const categoryName = (id) => ({ karaoke: '卡拉OK · KTV', club: '夜店', bar: '酒吧', dining: '餐饮', spa: '汗蒸幕 · SPA' }[id] || id);
