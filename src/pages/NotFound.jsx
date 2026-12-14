import { Link } from 'react-router-dom';
import { useI18n } from '../i18n.jsx';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container empty-state" style={{ padding: '110px 20px' }}>
      <h1 style={{ fontSize: 64, color: 'var(--violet)' }}>404</h1>
      <h2 style={{ marginTop: 8 }}>{t('notFound.title')}</h2>
      <p style={{ marginTop: 8 }}>{t('notFound.sub')}</p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: 22 }}>{t('notFound.home')}</Link>
    </div>
  );
}
