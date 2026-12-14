import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Apple, Smartphone, Monitor, Download, QrCode, ArrowRight, Gift, ShieldCheck, Coins, CalendarCheck } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';

const PLATFORM_ICONS = { ios: Apple, android: Smartphone, harmony: Smartphone, pc: Monitor, other: Download };

export default function AppDownload() {
  const { t, lx, locale } = useI18n();
  const [config, setConfig] = useState(null);

  useEffect(() => {
    api.appDownload().then(setConfig).catch(() => setConfig(null));
  }, []);

  const links = (config?.links || []).filter((l) => l.visible !== false);

  return (
    <>
      <div className="page-head"><div className="container">
        <div className="breadcrumb">{t('common.home')} / {t('appDownload.breadcrumb')}</div>
        <h1>{lx(config?.title, t('appDownload.title'))}</h1>
        <p>{lx(config?.subtitle, t('appDownload.subtitle'))}</p>
      </div></div>

      <div className="container section app-download-page">
        <div className="app-download-hero">
          <div className="app-download-copy">
            <span className="app-download-eyebrow">{lx(config?.eyebrow, 'ROYAL GARDEN APP')}</span>
            <h2>{lx(config?.title, t('appDownload.title'))}</h2>
            <p>{lx(config?.subtitle, t('appDownload.subtitle'))}</p>
            <div className="app-download-links">
              {links.map((link) => {
                const Icon = PLATFORM_ICONS[link.platform] || Download;
                const hasUrl = !!(link.url || '').trim();
                const inner = <><Icon size={20} /> <span>{lx(link.label, link.platform || t('appDownload.download'))}</span></>;
                return hasUrl ? (
                  <a key={link.id} className="app-download-btn" href={link.url} target="_blank" rel="noreferrer">{inner}</a>
                ) : (
                  <button key={link.id} className="app-download-btn disabled" type="button" disabled title={t('appDownload.comingSoon')}>{inner}</button>
                );
              })}
              {!links.length && <span className="app-download-empty">{t('appDownload.noLinks')}</span>}
            </div>
          </div>
          <div className="app-download-visual" aria-hidden="true">
            <div className="app-phone">
              <div className="app-phone-notch" />
              <div className="app-phone-brand">ROYAL GARDEN</div>
              <div className="app-phone-title">{t('common.brand')}</div>
              <div className="app-phone-lines"><span /><span /><span /></div>
              <div className="app-phone-btn" />
            </div>
          </div>
        </div>

        <div className="app-download-grid">
          {[
            { icon: CalendarCheck, key: 'feature1' },
            { icon: Gift, key: 'feature2' },
            { icon: Coins, key: 'feature3' },
            { icon: ShieldCheck, key: 'feature4' },
          ].map(({ icon: Icon, key }) => (
            <div className="app-download-feature" key={key}>
              <div className="app-download-feature-icon"><Icon size={22} /></div>
              <h4>{t(`appDownload.${key}Title`)}</h4>
              <p>{t(`appDownload.${key}Desc`)}</p>
            </div>
          ))}
        </div>

        <div className="app-download-qr-panel">
          <div className="app-download-qr-icon"><QrCode size={26} /></div>
          <div>
            <h3>{t('appDownload.qrTitle')}</h3>
            <p>{lx(config?.note, t('appDownload.note'))}</p>
          </div>
          <div className="app-download-qr-list">
            {links.filter((l) => (l.qr || '').trim()).map((link) => (
              <div className="app-download-qr-item" key={link.id}>
                <img src={link.qr} alt={lx(link.label, '')} />
                <span>{lx(link.label, link.platform)}</span>
              </div>
            ))}
            {!links.some((l) => (l.qr || '').trim()) && <span className="app-download-empty">{t('appDownload.noQr')}</span>}
          </div>
        </div>

        <div className="cta-band" style={{ marginTop: 40 }}>
          <div><h3>{t('home.ctaTitle')}</h3><p>{t('home.ctaSub')}</p></div>
          <Link to="/places" className="btn btn-light">{t('events.join')} <ArrowRight /></Link>
        </div>
      </div>
    </>
  );
}
