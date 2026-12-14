import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { imageSettingAt } from '../imageDisplay.js';

const DEFAULT_SLIDES = [
  {
    id: 'default-1', placeId: '', imageUrl: '', imageSettings: null, ctaLink: '/places',
    eyebrow: { zh: 'ROYAL GARDEN', ko: 'ROYAL GARDEN', ja: 'ROYAL GARDEN' },
    title: { zh: '开黑搭子，随时就位', ko: '함께할 팀원, 언제든 준비', ja: '相棒とすぐ、ゲーム開始' },
    subtitle: { zh: '在线语音陪玩，想玩就约', ko: '온라인 음성 동반, 원할 때 바로 매칭', ja: 'オンライン音声で、遊びたいときにすぐ' },
    ctaText: { zh: '开始发现', ko: '둘러보기 시작', ja: '探してみる' },
  },
  {
    id: 'default-2', placeId: '', imageUrl: '', imageSettings: null, ctaLink: '/places',
    eyebrow: { zh: 'ROYAL GARDEN', ko: 'ROYAL GARDEN', ja: 'ROYAL GARDEN' },
    title: { zh: '高手陪练，快速上分', ko: '고수와 함께, 빠른 실력 향상', ja: '上級者と練習、ランクアップ' },
    subtitle: { zh: '段位与费用公开，先听语音再决定', ko: '티어와 비용 공개, 음성 먼저 확인하세요', ja: 'ランクと料金公開、まず音声で確認' },
    ctaText: { zh: '开始发现', ko: '둘러보기 시작', ja: '探してみる' },
  },
  {
    id: 'default-3', placeId: '', imageUrl: '', imageSettings: null, ctaLink: '/places',
    eyebrow: { zh: 'ROYAL GARDEN', ko: 'ROYAL GARDEN', ja: 'ROYAL GARDEN' },
    title: { zh: '夜间也在，陪你到最后', ko: '밤에도 함께, 끝까지', ja: '夜も一緒に、最後まで' },
    subtitle: { zh: '多款热门游戏，夜间也能约', ko: '다양한 인기 게임, 야간에도 예약 가능', ja: '人気ゲーム多数、夜間も予約可能' },
    ctaText: { zh: '开始发现', ko: '둘러보기 시작', ja: '探してみる' },
  },
];

export default function HeroBanner({ places = [] }) {
  const { t, lx } = useI18n();
  const { data: siteData } = useSite();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const config = siteData?.homeBanner;
  const enabled = config?.enabled !== false;

  const imagePlaces = places.filter((p) => p.images?.length);
  const configuredSlides = Array.isArray(config?.slides)
    ? config.slides.filter((s) => s.visible !== false)
    : [];

  const slides = configuredSlides.length
    ? configuredSlides.map((slide, i) => ({ ...slide, fallbackIndex: i }))
    : DEFAULT_SLIDES.map((slide, i) => ({ ...slide, fallbackIndex: i }));

  const renderedSlides = slides.map((slide, i) => {
    const linked = slide.placeId ? places.find((p) => p.id === slide.placeId) : null;
    const fallback = !slide.placeId && !slide.imageUrl ? imagePlaces[i] : null;
    const place = linked || fallback;
    const src = slide.imageUrl || place?.images?.[0] || '';
    const hasOwnImage = Boolean(slide.imageUrl || slide.placeId);
    const rawSetting = hasOwnImage ? slide.imageSettings : place?.imageSettings?.[0];
    const setting = imageSettingAt(rawSetting ? [rawSetting] : place?.imageSettings, 0);
    return { ...slide, src, setting };
  });

  const total = Math.max(renderedSlides.length, 1);
  const cur = index % total;
  const interval = Math.min(20000, Math.max(1500, Number(config?.interval) || 4500));

  useEffect(() => {
    if (!enabled || paused || total <= 1) return undefined;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % total), interval);
    return () => window.clearInterval(timer);
  }, [enabled, paused, total, interval]);

  if (!enabled) {
    return (
      <div className="hero-banner is-disabled">
        <div className="hb-fallback" />
        <div className="hb-shade" />
      </div>
    );
  }

  const go = (n) => setIndex((i) => (i + n + total) % total);
  const current = renderedSlides[cur] || renderedSlides[0] || {};
  const fallbackN = (current.fallbackIndex ?? cur) % 3 + 1;
  const title = lx(current.title, t(`hero.banner${fallbackN}Title`)) || t('hero.banner1Title');
  const subtitle = lx(current.subtitle, t(`hero.banner${fallbackN}Sub`));
  const eyebrow = lx(current.eyebrow, 'ROYAL GARDEN') || 'ROYAL GARDEN';
  const ctaText = lx(current.ctaText, t('home.start')) || t('home.start');
  const ctaLink = current.ctaLink || '/places';
  const isExternal = /^(https?:)?\/\//i.test(ctaLink);
  const CtaTag = isExternal ? 'a' : Link;
  const ctaProps = isExternal
    ? { href: ctaLink, target: '_blank', rel: 'noreferrer' }
    : { to: ctaLink };

  return (
    <div
      className="hero-banner"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {renderedSlides.map((slide, i) => (
        <div key={slide.id || i}>
          {slide.setting.fit === 'contain' && i === cur && slide.src && (
            <div className="hb-fit-bg" style={{ backgroundImage: `url("${slide.src}")` }} aria-hidden="true" />
          )}
          {slide.src && (
            <img
              src={slide.src}
              alt=""
              className={`hb-img${i === cur ? ' active' : ''}${slide.setting.fit === 'contain' ? ' is-contain' : ''}`}
              style={{ objectPosition: `${slide.setting.x}% ${slide.setting.y}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      ))}
      {!renderedSlides.some((s) => s.src) && <div className="hb-fallback" />}
      <div className="hb-shade" />
      <div className="hb-content" key={cur}>
        <span className="hb-kicker"><Sparkles size={14} /> {eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <CtaTag className="hb-cta" {...ctaProps}>{ctaText} <ArrowRight size={16} /></CtaTag>
      </div>
      {total > 1 && (
        <>
          <button className="hb-arrow hb-prev" onClick={() => go(-1)} aria-label={t('common.prev')}><ChevronLeft /></button>
          <button className="hb-arrow hb-next" onClick={() => go(1)} aria-label={t('common.next')}><ChevronRight /></button>
          <div className="hb-dots">
            {Array.from({ length: total }, (_, i) => (
              <button key={i} className={i === cur ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`${i + 1}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
