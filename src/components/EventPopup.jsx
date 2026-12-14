import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, Gift, Sparkles } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getPromoState, subscribePromo } from '../promoBus.js';
import EventPoster from './EventPoster.jsx';

const STORAGE_KEY = 'royal_event_popup_seen';
const dayKey = () => new Date().toISOString().slice(0, 10);

function allowedByFrequency(frequency) {
  if (frequency === 'always') return true;
  let seen = null;
  try { seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { seen = null; }
  if (!seen) return true;
  if (frequency === 'once') return false;
  // daily
  return seen.day !== dayKey();
}

function markSeen() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: dayKey(), at: Date.now() })); } catch { /* ignore */ }
}

export default function EventPopup() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { lx, t } = useI18n();
  const { data: siteData, loading: siteLoading } = useSite();
  const { user, loading: authLoading, checkinResult } = useAuth();
  const [config, setConfig] = useState(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [promo, setPromo] = useState(() => getPromoState());
  const timerRef = useRef(null);

  // 拉取弹窗配置（含进行中活动）
  useEffect(() => {
    api.eventPopup().then((cfg) => setConfig(cfg)).catch(() => {});
  }, []);

  // 订阅首页视频弹窗状态，视频显示期间暂不弹出活动面板
  useEffect(() => subscribePromo(setPromo), []);

  const events = useMemo(() => (config?.events || []).filter((e) => e && e.id), [config]);

  // 规则判断：启用 + 触发人群 + 频率 + 有可展示活动
  useEffect(() => {
    if (!config || siteLoading || authLoading) return;
    // 仅在首页弹出
    if (pathname !== '/') return;
    if (config.enabled === false || !events.length) return;
    // 登录后先展示签到面板，关闭后再允许活动弹窗
    if (checkinResult) return;
    // 等首页视频弹窗完成决策并关闭（点「进入首页」或「跳过视频」）后再弹出
    if (!promo.decided || promo.active) return;
    if (config.trigger === 'login' && !user) return;
    if (!allowedByFrequency(config.frequency)) return;
    const delay = Number.isFinite(Number(config.delay)) ? Math.max(0, Number(config.delay)) : 1200;
    timerRef.current = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(timerRef.current);
  }, [config, events.length, siteLoading, authLoading, user, pathname, checkinResult, promo.decided, promo.active]);

  // 自动轮播
  useEffect(() => {
    if (!open || events.length < 2) return;
    const interval = Math.max(2000, Number(config?.interval) || 5000);
    const id = setInterval(() => setIndex((i) => (i + 1) % events.length), interval);
    return () => clearInterval(id);
  }, [open, events.length, config?.interval]);

  useEffect(() => {
    document.body.classList.toggle('event-popup-active', open);
    return () => document.body.classList.remove('event-popup-active');
  }, [open]);

  if (!open || !events.length) return null;

  const event = events[index % events.length];
  const close = () => { markSeen(); setOpen(false); };
  const view = () => {
    markSeen();
    setOpen(false);
    navigate(`/events/${event.id}`);
  };
  const go = (dir) => setIndex((i) => (i + dir + events.length) % events.length);

  return (
    <div className="event-popup-overlay" role="dialog" aria-modal="true" aria-label={lx(config.title, t('events.popupTitle'))} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="event-popup-card">
        <div className="event-popup-top">
          <div className="event-popup-brand">
            <img src="/logo.png" alt="" />
            <div>
              <strong>{lx(config.title, t('events.popupTitle'))}</strong>
              <span>{lx(config.subtitle, t('events.sub'))}</span>
            </div>
          </div>
          <button className="event-popup-x" onClick={close} title={t('events.popupClose')}><X size={18} /></button>
        </div>

        <div className="event-popup-body">
          <div className="event-popup-meta">
            <span className="event-popup-tag">{lx(event.tag, t('events.ongoing'))}</span>
            <span className="event-popup-date">{lx(event.dateText, '')}</span>
          </div>
          <button className="event-popup-poster" onClick={view}>
            <EventPoster event={event} lx={lx} />
          </button>
          <h3 className="event-popup-title">{lx(event.title, '')}</h3>
          <p className="event-popup-summary">{lx(event.summary, '')}</p>
        </div>

        <div className="event-popup-nav">
          <button onClick={() => go(-1)}><ChevronLeft size={14} /> {t('common.prev')}</button>
          <span className="event-popup-count">{index + 1} / {events.length}</span>
          <button onClick={() => go(1)}>{t('common.next')} <ChevronRight size={14} /></button>
        </div>
        <div className="event-popup-dots">
          {events.map((e, i) => <button key={e.id} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`${i + 1}`} />)}
        </div>

        <div className="event-popup-actions">
          <button className="btn btn-ghost" onClick={close}>{t('events.popupClose')}</button>
          <button className="btn btn-primary" onClick={view}><Gift size={15} /> {lx(config.viewText, t('events.popupView'))}</button>
        </div>
      </div>
    </div>
  );
}
