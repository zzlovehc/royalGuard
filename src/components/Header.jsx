import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { MoonStar, CalendarDays, UserRound, LogOut, Gift, UserCircle2, ChevronDown, Coins, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n, locales } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';

const DEFAULT_NAV = [
  { id: 'places', path: '/places', labelKey: 'common.navDiscover' },
  { id: 'events', path: '/events', labelKey: 'common.navEvents' },
  { id: 'points-mall', path: '/points-mall', labelKey: 'common.navMall' },
  { id: 'guides', path: '/guides', labelKey: 'common.navGuides' },
  { id: 'my-bookings', path: '/my-bookings', labelKey: 'common.navBookings' },
];

function UserMenu() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const go = (path) => { setOpen(false); navigate(path); };
  const doLogout = () => { setOpen(false); logout(); navigate('/'); };

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className={`avatar-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={user?.nickname || user?.name}
      >
        {user?.avatar
          ? <img className="avatar-img" src={user.avatar} alt="" />
          : <UserRound className="avatar-icon" />}
        <ChevronDown className="avatar-caret" size={14} />
      </button>
      {open && (
        <div className="user-dropdown" role="menu">
          <div className="user-dropdown-head">
            <strong>{user?.nickname || user?.name}</strong>
            <span>@{user?.username}</span>
          </div>
          <button type="button" onClick={() => go('/profile')} role="menuitem">
            <UserCircle2 size={16} /> {t('common.profile')}
          </button>
          <button type="button" onClick={() => go('/my-bookings')} role="menuitem">
            <CalendarDays size={16} /> {t('common.navBookings')}
          </button>
          <button type="button" className="danger" onClick={doLogout} role="menuitem">
            <LogOut size={16} /> {t('common.logout')}
          </button>
        </div>
      )}
    </div>
  );
}

function CurrencySwitch() {
  const { currency, setCurrency, current, visible, enabled } = useCurrency();
  const { lx } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  if (!enabled || !visible?.length) return null;

  const pick = (code) => { setCurrency(code); setOpen(false); };

  return (
    <div className="currency-switch" ref={ref}>
      <button
        type="button"
        className={`currency-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={current?.code}
      >
        <span className="currency-symbol">{current?.symbol}</span>
        <span className="currency-code">{current?.code}</span>
        <ChevronDown className="currency-caret" size={13} />
      </button>
      {open && (
        <div className="currency-dropdown" role="menu">
          <div className="currency-dropdown-title">{lx({ zh: '选择币种', ko: '통화 선택', ja: '通貨選択' })}</div>
          {visible.map((c) => (
            <button
              key={c.code}
              type="button"
              className={`currency-option${currency === c.code ? ' active' : ''}`}
              onClick={() => pick(c.code)}
              role="menuitem"
            >
              <span className="currency-option-symbol">{c.symbol}</span>
              <span className="currency-option-name">{lx(c.name, c.code)}</span>
              <span className="currency-option-code">{c.code}</span>
              {currency === c.code && <Check size={14} className="currency-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { user } = useAuth();
  const { t, lx, locale, setLocale } = useI18n();
  const { data } = useSite();
  const navItems = data?.siteMenus?.nav?.length
    ? data.siteMenus.nav
    : DEFAULT_NAV;

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label={t('common.brand')}>
          <img className="brand-logo" src="/logo.png" alt="" />
          <span className="brand-text">{t('common.brand')}<small>ROYAL GARDEN</small></span>
        </Link>
        <nav className="main-nav">
          {navItems.map((item) => (
            <NavLink key={item.id} to={item.path}>{item.label ? lx(item.label) : t(item.labelKey || 'common.navDiscover')}</NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {locales.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`lang-chip${locale === l.id ? ' active' : ''}`}
                onClick={() => setLocale(l.id)}
                aria-pressed={locale === l.id}
                title={l.label}
              >
                {l.short}
              </button>
            ))}
          </div>
          <CurrencySwitch />
          {user ? <UserMenu /> : (
            <Link className="btn btn-primary btn-sm" to="/login">{t('common.login')}</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  const { t } = useI18n();
  const items = [
    { to: '/', label: t('common.home'), icon: MoonStar, end: true },
    { to: '/places', label: t('common.discover'), icon: CalendarDays },
    { to: '/events', label: t('common.navEvents'), icon: Gift },
    { to: '/points-mall', label: t('common.navMall'), icon: Coins },
    { to: '/my-bookings', label: t('common.bookings'), icon: UserRound },
  ];
  return (
    <nav className="mobile-nav">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end}>
          <Icon /> {label}
        </NavLink>
      ))}
    </nav>
  );
}
