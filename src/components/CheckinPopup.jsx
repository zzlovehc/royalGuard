import { useEffect } from 'react';
import { Sparkles, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

export default function CheckinPopup() {
  const { checkinResult, dismissCheckin } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    document.body.classList.toggle('checkin-popup-active', !!checkinResult);
    return () => document.body.classList.remove('checkin-popup-active');
  }, [checkinResult]);

  if (!checkinResult) return null;

  return (
    <div className="checkin-overlay" role="dialog" aria-modal="true" aria-label={t('checkin.title')} onMouseDown={(e) => { if (e.target === e.currentTarget) dismissCheckin(); }}>
      <div className="checkin-card">
        <button className="checkin-x" onClick={dismissCheckin} title={t('common.close') || '关闭'}><X size={18} /></button>
        <div className="checkin-icon"><Sparkles size={30} /></div>
        <span className="checkin-kicker">ROYAL GARDEN</span>
        <h2>{t('checkin.title')}</h2>
        <p className="checkin-subtitle">{t('checkin.subtitle')}</p>
        <div className="checkin-points">
          <span>+</span><strong>{checkinResult.gained}</strong><em>P</em>
        </div>
        <div className="checkin-meta">
          <div><span>{t('checkin.date')}</span><strong>{checkinResult.date}</strong></div>
          <div><span>{t('checkin.total')}</span><strong>{checkinResult.totalPoints} P</strong></div>
          <div><span>{t('checkin.level')}</span><strong>{checkinResult.level}</strong></div>
        </div>
        <button className="btn btn-primary btn-block checkin-btn" onClick={dismissCheckin}>
          {t('checkin.button')} <ArrowRight size={15} />
        </button>
        <p className="checkin-note">{t('checkin.note')}</p>
      </div>
    </div>
  );
}
