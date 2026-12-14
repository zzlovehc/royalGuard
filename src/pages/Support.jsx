import { Navigate } from 'react-router-dom';
import SupportChat from '../components/SupportChat.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

export default function Support() {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  if (loading) return <div className="container empty-state">{t('common.loading')}</div>;
  if (!user) return <Navigate to="/login?next=/support" replace />;

  return (
    <div className="support-page">
      <div className="support-page-holder">
        <SupportChat embedded />
      </div>
    </div>
  );
}
