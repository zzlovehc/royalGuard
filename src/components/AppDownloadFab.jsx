import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';

// 依据 UA 判断设备类型：ios / android / other
function detectDevice() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'other';
}

export default function AppDownloadFab() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [config, setConfig] = useState(null);

  useEffect(() => {
    let alive = true;
    api.appDownload().then((c) => { if (alive) setConfig(c); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // 客服独立页与 APP 下载页本身已有下载入口，隐藏浮窗避免重复
  const hide = location.pathname === '/support' || location.pathname === '/app-download';
  if (hide) return null;

  const handleClick = () => {
    const links = (config?.links || []).filter((l) => l.visible !== false);
    const urlOf = (platform) => {
      const link = links.find((l) => l.platform === platform && (l.url || '').trim());
      return link ? String(link.url).trim() : '';
    };
    const device = detectDevice();

    if (device === 'android') {
      const url = urlOf('android');
      if (url) {
        // 用临时链接触发下载，不离开当前页面（服务端返回 attachment 下载头）
        const a = document.createElement('a');
        a.href = url;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      navigate('/app-download');
      return;
    }

    if (device === 'ios') {
      const url = urlOf('ios');
      if (url) { window.location.href = url; return; }
      // 未配置 App Store 地址时，回退到下载说明页
      navigate('/app-download');
      return;
    }

    // 其他设备：进入下载说明页，由用户选择对应渠道
    navigate('/app-download');
  };

  return (
    <button className="app-download-fab" onClick={handleClick} aria-label={t('appDownload.fab')}>
      <Download size={18} />
      <span>{t('appDownload.fab')}</span>
    </button>
  );
}
