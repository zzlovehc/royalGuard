import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pause, Play, Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import { setPromoState } from '../promoBus.js';

const STATE_KEY = 'promo_state';

const pick = (field, locale, fallback) => {
  if (!field) return fallback;
  if (typeof field === 'string') return field;
  return field[locale] || field.zh || fallback;
};

// 本地日期（非 UTC），与后端签到口径一致
const localDateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function readState() {
  try { return JSON.parse(localStorage.getItem(STATE_KEY)) || {}; } catch { return {}; }
}
function writeState(state) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

// 依据后台频率判断本次访问是否弹出
function shouldShow(frequency, state) {
  // 用户勾选「今日不再弹出」优先级最高，覆盖所有频率
  if (state.skipDate === localDateKey()) return false;
  const freq = frequency || 'daily';
  if (freq === 'always') return true;
  const last = state.lastShownAt;
  if (!last) return true;
  if (freq === 'daily') return localDateKey(new Date(last)) !== localDateKey();
  if (freq === 'weekly') return Date.now() - last >= 7 * 24 * 60 * 60 * 1000;
  if (freq === 'once') return false; // 弹过一次就不再弹
  return true;
}

export default function PromoVideo() {
  const { locale, t } = useI18n();
  const [config, setConfig] = useState(null);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [noToday, setNoToday] = useState(true);
  const videoRef = useRef(null);

  useEffect(() => {
    let alive = true;
    api.promo().then((cfg) => {
      if (!alive) return;
      // 无论是否弹出，都要通知「已决策完成」，否则活动弹窗会一直等待
      const state = readState();
      if (!cfg?.enabled || !shouldShow(cfg.frequency, state)) {
        setPromoState({ decided: true, active: false });
        return;
      }
      // 记录本次实际弹出时间，供频率判断使用
      writeState({ ...state, lastShownAt: Date.now() });
      setPromoState({ decided: true, active: true });
      setConfig(cfg);
      setOpen(true);
    }).catch(() => {
      if (alive) setPromoState({ decided: true, active: false });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('promo-active', open);
    return () => document.body.classList.remove('promo-active');
  }, [open]);

  useEffect(() => {
    if (!open || !videoRef.current) return;
    const video = videoRef.current;
    video.muted = true;
    setMuted(true);
    video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [open, config?.videoUrl]);

  const close = () => {
    if (noToday) {
      const state = readState();
      writeState({ ...state, skipDate: localDateKey() });
    }
    setOpen(false);
    // 视频弹窗关闭后，允许活动提示弹窗接续弹出
    setPromoState({ active: false });
    if (videoRef.current) videoRef.current.pause();
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) { video.play().then(() => setPlaying(true)).catch(() => {}); }
    else { video.pause(); setPlaying(false); }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  if (!open || !config) return null;

  return (
    <div className="promo-overlay" role="dialog" aria-modal="true">
      <div className="promo-top">
        <div className="promo-brand">
          <img src="/logo.png" alt="" />
          <div><strong>{t('common.brand')}</strong><span>{pick(config.eyebrow, locale, '')}</span></div>
        </div>
        <button className="promo-skip" onClick={close}>{pick(config.skip, locale, '跳过视频')} <ArrowUpRight size={14} /></button>
      </div>

      <div className="promo-stage">
        <video
          ref={videoRef}
          className="promo-video"
          src={config.videoUrl || '/promo.mp4'}
          playsInline
          loop
          muted
          onEnded={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <div className="promo-caption">{pick(config.caption, locale, '')}</div>
      </div>

      <div className="promo-bottom">
        <div className="promo-heading">
          <span className="promo-heading-kicker">{pick(config.eyebrow, locale, '')}</span>
          <h2>{pick(config.title, locale, '')}</h2>
        </div>
        <div className="promo-controls">
          <label className="promo-check">
            <input type="checkbox" checked={noToday} onChange={(e) => setNoToday(e.target.checked)} />
            <span>{t('promo.noToday')}</span>
          </label>
          <button onClick={togglePlay} title={pick(playing ? config.pause : config.play, locale, '')}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            <span>{pick(playing ? config.pause : config.play, locale, '')}</span>
          </button>
          <button onClick={toggleMute} title={pick(muted ? config.soundOn : config.soundOff, locale, '')}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{pick(muted ? config.soundOn : config.soundOff, locale, '')}</span>
          </button>
          <button className="promo-enter" onClick={close}>
            {pick(config.enter, locale, '进入首页')} <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
