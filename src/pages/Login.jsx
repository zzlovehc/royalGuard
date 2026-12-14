import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

function KakaoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#3c1e1e" d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1.1 3.9c-.1.4.3.7.6.4l4.7-3.1c.4 0 .7.1 1.1.1 5.5 0 10-3.6 10-8s-4.5-8-10-8Z" />
    </svg>
  );
}

function LineIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#fff" d="M12 3C6.9 3 2.8 6.5 2.8 10.9c0 3.8 3.2 7 7.4 7.7.4.1.7.2.8.6.1.3.1.6 0 .9l-.3 1.5c-.1.4.3.7.6.5 4.2-1.3 9.9-4.5 10.7-10.2C21.8 6.2 17.5 3 12 3Z" />
      <text x="12" y="12.7" textAnchor="middle" fontSize="6.2" fontWeight="800" fill="#06c755">LINE</text>
    </svg>
  );
}

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { login, register, socialLogin } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState('');

  const doSocial = async (provider) => {
    setSocialBusy(provider); setError('');
    try {
      await socialLogin(provider);
      navigate(params.get('next') || '/my-bookings');
    } catch (err) { setError(err.message); }
    finally { setSocialBusy(''); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const next = params.get('next');
      if (mode === 'login') await login(form);
      else await register(form);
      navigate(next || '/my-bookings');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="container">
      <div className="panel auth-card">
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>{t('login.loginTab')}</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>{t('login.registerTab')}</button>
        </div>
        <h2 style={{ fontSize: 24, marginBottom: 6 }}>{mode === 'login' ? t('login.loginTitle') : t('login.registerTitle')}</h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 24 }}>{t('login.loginSub')}</p>
        {params.get('next') === '/support' && (
          <div className="demo-hint" style={{ marginBottom: 18, color: '#6b3bbd', background: '#f1e8ff' }}>
            <MessageCircle size={13} style={{ display: 'inline', verticalAlign: -2 }} /> {t('support.loginToChat')}
          </div>
        )}
        <form onSubmit={submit}>
          {mode === 'register' && <div className="form-group"><label>{t('login.name')}</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('login.namePlaceholder')} required /></div>}
          <div className="form-group"><label>{t('login.account')}</label><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder={t('login.accountPlaceholder')} autoComplete="username" required />
            {mode === 'register' && <p style={{ fontSize: 11, color: '#9c96a8', marginTop: 6 }}>{t('login.accountRule')}</p>}
          </div>
          <div className="form-group"><label>{t('login.password')}</label><input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={mode === 'register' ? t('login.password') : t('login.password')} required /></div>
          {error && <div className="demo-hint" style={{ color: 'var(--red)', background: '#fff0f1' }}>{error}</div>}
          <button className="btn btn-primary btn-block" type="submit" style={{ padding: 13, marginTop: 8 }} disabled={busy}>{busy ? t('login.wait') : mode === 'login' ? t('login.loginBtn') : t('login.registerBtn')}</button>
        </form>
        <div className="login-divider"><span>{t('login.socialTitle')}</span></div>
        <div className="social-login">
          <button className="social-btn social-kakao" type="button" disabled={busy || !!socialBusy} onClick={() => doSocial('kakao')}>
            <KakaoIcon /> {socialBusy === 'kakao' ? t('login.signing') : t('login.kakao')}
          </button>
          <button className="social-btn social-line" type="button" disabled={busy || !!socialBusy} onClick={() => doSocial('line')}>
            <LineIcon /> {socialBusy === 'line' ? t('login.signing') : t('login.line')}
          </button>
        </div>
        <p className="social-note">{t('login.socialNote')}</p>
        <div className="demo-hint">
          <strong><ShieldCheck size={13} style={{ display: 'inline', verticalAlign: -2 }} /> {t('login.demoTitle')}</strong><br />
          {t('login.normal')}：demo / demo123<br />
          {t('login.admin')}：admin / admin123
        </div>
      </div>
    </div>
  );
}
