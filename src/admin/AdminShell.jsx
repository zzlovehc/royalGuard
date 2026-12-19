import { useEffect, useState } from 'react';
import { CalendarCheck, Store, MessageSquare, Clapperboard, LogOut, ExternalLink, Users, Headset, Menu, Tag, Image as ImageIcon, Gift, Crown, Coins, Ticket, ShoppingBag, PackageCheck, Smartphone, CircleDollarSign } from 'lucide-react';
import { adminApi, clearAdminSession, getAdminUser } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';
import AdminLogin from './AdminLogin.jsx';
import Admin from '../pages/Admin.jsx';

const TABS = [
  { id: 'bookings', icon: CalendarCheck, key: 'tabBookings' },
  { id: 'users', icon: Users, key: 'tabUsers' },
  { id: 'support', icon: Headset, key: 'tabSupport' },
  { id: 'places', icon: Store, key: 'tabPlaces' },
  { id: 'badges', icon: Tag, key: 'tabBadges', child: true },
  { id: 'reviews', icon: MessageSquare, key: 'tabReviews' },
  { id: 'events', icon: Gift, key: 'tabEvents' },
  { id: 'ops', icon: Gift, key: 'tabOps', group: true },
  { id: 'levels', icon: Crown, key: 'tabLevels', child: true },
  { id: 'points', icon: Coins, key: 'tabPointsAdmin', child: true },
  { id: 'coupons', icon: Ticket, key: 'tabCouponsAdmin', child: true },
  { id: 'mall-products', icon: ShoppingBag, key: 'tabMallProducts', child: true },
  { id: 'mall-redemptions', icon: PackageCheck, key: 'tabMallRedemptions', child: true },
  { id: 'banner', icon: ImageIcon, key: 'tabBanner' },
  { id: 'currencies', icon: CircleDollarSign, key: 'tabCurrencies' },
  { id: 'app-download', icon: Smartphone, key: 'tabAppDownload' },
  { id: 'promo', icon: Clapperboard, key: 'tabPromo' },
  { id: 'menus', icon: Menu, key: 'tabMenus' },
];

export default function AdminShell() {
  const { t, locale, setLocale } = useI18n();
  const [user, setUser] = useState(getAdminUser);
  const [loading, setLoading] = useState(!!getAdminUser());
  const [tab, setTab] = useState('bookings');

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    adminApi.me().then((me) => setUser(me)).catch(() => {
      clearAdminSession(); setUser(null);
    }).finally(() => setLoading(false));
  }, []);

  const logout = () => { clearAdminSession(); setUser(null); };

  if (loading) return <div className="admin-login-page"><div className="admin-loading">{t('common.loading')}</div></div>;
  if (!user) return <AdminLogin onLogin={setUser} />;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-side-brand">
          <img src="/logo.png" alt="" />
          <div><strong>ROYAL GARDEN</strong><span>{t('admin.loginBrandSub')}</span></div>
        </div>
        <nav className="admin-side-nav">
          <div className="admin-side-nav-title">{t('admin.navTitle')}</div>
          {TABS.map(({ id, icon: Icon, key, child, group }) => group ? (
            <div key={id} className="admin-nav-group">{t(`admin.${key}`)}</div>
          ) : (
            <button key={id} className={`${child ? 'admin-subtab' : ''}${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
              <Icon size={child ? 14 : 16} /> {t(`admin.${key}`)}
            </button>
          ))}
        </nav>
        <div className="admin-side-bottom">
          <a href="/" target="_blank" rel="noreferrer"><ExternalLink size={15} /> {t('admin.viewPortal')}</a>
          <button onClick={logout}><LogOut size={15} /> {t('common.logout')}</button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <div className="admin-top-title">{t('admin.title')}</div>
            <div className="admin-top-sub">{t('admin.sub')}</div>
          </div>
          <div className="admin-top-actions">
            <div className="lang-switch" role="group" aria-label="Language">
              {locales.map((l) => (
                <button key={l.id} type="button" className={`lang-chip${locale === l.id ? ' active' : ''}`} onClick={() => setLocale(l.id)}>{l.short}</button>
              ))}
            </div>
            <span className="admin-admin-name">{user.name}</span>
          </div>
        </header>
        <div className="admin-body"><Admin tab={tab} /></div>
      </div>
    </div>
  );
}
