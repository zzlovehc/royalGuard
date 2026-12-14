import { useState } from 'react';
import { ShieldCheck, LockKeyhole, UserRound } from 'lucide-react';
import { adminApi, setAdminSession } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

export default function AdminLogin({ onLogin }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { token, user } = await adminApi.login(form);
      setAdminSession(token, user);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <img src="/logo.png" alt="" />
          <div><strong>ROYAL GARDEN</strong><span>{t('admin.loginBrandSub')}</span></div>
        </div>
        <h1>{t('admin.loginTitle')}</h1>
        <p className="admin-login-sub">{t('admin.loginSub')}</p>
        <form onSubmit={submit}>
          <label className="admin-field"><UserRound size={15} /><input
            value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })}
            placeholder={t('admin.loginAccount')} autoComplete="username" required
          /></label>
          <label className="admin-field"><LockKeyhole size={15} /><input
            type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={t('admin.loginPassword')} autoComplete="current-password" required
          /></label>
          {error && <div className="admin-login-error">{error}</div>}
          <button className="admin-login-btn" type="submit" disabled={busy}>
            {busy ? t('login.wait') : t('admin.loginBtn')}
          </button>
        </form>
        <div className="admin-login-hint">
          <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: -3, marginRight: 5 }} />
          {t('admin.loginDemo')}：admin / admin123
        </div>
        <a className="admin-back-portal" href="/">← {t('admin.backPortal')}</a>
      </div>
    </div>
  );
}
