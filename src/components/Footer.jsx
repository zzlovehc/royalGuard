import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Footer() {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand">
              <img className="brand-logo" src="/logo.png" alt="" />
              <span className="brand-text">{t('common.brand')}<small>ROYAL GARDEN</small></span>
            </Link>
            <p style={{ marginTop: 16, maxWidth: 320 }}>{t('footer.tagline')}</p>
          </div>
          <div>
            <h5>{t('footer.explore')}</h5>
            <Link to="/places?category=karaoke"><p>{t('footer.karaoke')}</p></Link>
            <Link to="/places?category=club"><p>{t('footer.club')}</p></Link>
            <Link to="/places?category=bar"><p>{t('footer.bar')}</p></Link>
            <Link to="/places?category=dining"><p>{t('footer.dining')}</p></Link>
          </div>
          <div>
            <h5>{t('footer.help')}</h5>
            <Link to="/guides"><p>{t('footer.guides')}</p></Link>
            <Link to="/my-bookings"><p>{t('footer.myBookings')}</p></Link>
            {!user && <Link to="/login"><p>{t('footer.login')}</p></Link>}
            <p><ShieldCheck size={13} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} /> {t('footer.compliant')}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{t('footer.copyright')}</span>
          <span>{t('footer.disclaimer')}</span>
        </div>
      </div>
    </footer>
  );
}
