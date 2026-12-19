import { useEffect, useState } from 'react';
import { Coins, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const emptyCurrency = () => ({
  code: '', symbol: '', name: { zh: '', ko: '', ja: '' }, rate: '', decimals: 0, visible: true,
});

export default function AdminCurrencies({ notify }) {
  const { t, lx } = useI18n();
  const [cfg, setCfg] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.currency().then(setCfg).catch((e) => notify?.(e.message));
  }, []);

  if (!cfg) return <div className="admin-content"><div className="empty-state">{t('common.loading')}</div></div>;

  const setField = (key, value) => setCfg((prev) => ({ ...prev, [key]: value }));
  const setCurrency = (index, key, value) => setCfg((prev) => ({
    ...prev,
    currencies: prev.currencies.map((c, i) => (i === index ? { ...c, [key]: value } : c)),
  }));
  const setName = (index, lang, value) => setCfg((prev) => ({
    ...prev,
    currencies: prev.currencies.map((c, i) => (i === index ? {
      ...c, name: { ...(c.name || {}), [lang]: value },
    } : c)),
  }));
  const addCurrency = () => setCfg((prev) => ({ ...prev, currencies: [...prev.currencies, emptyCurrency()] }));
  const removeCurrency = (index, code) => {
    if (code === 'KRW') return;
    setCfg((prev) => ({ ...prev, currencies: prev.currencies.filter((_, i) => i !== index) }));
  };
  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...cfg,
        currencies: cfg.currencies.map((c) => ({
          ...c,
          rate: Number(c.rate) || 0,
          decimals: Number(c.decimals) || 0,
        })),
      };
      const saved = await adminApi.saveCurrency(payload);
      setCfg(saved);
      notify?.(t('common.save'));
    } catch (e) { notify?.(e.message); } finally { setSaving(false); }
  };

  return (
    <div className="admin-content">
      <div className="admin-content-head">
        <div>
          <h2><Coins size={18} style={{ display: 'inline', verticalAlign: -3, marginRight: 8 }} />{t('admin.tabCurrencies')}</h2>
          <p>{t('admin.currencyDesc')}</p>
        </div>
        <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? t('common.loading') : t('common.save')}</button>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="form-row">
          <div className="form-group">
            <label>{t('admin.currencyDefault')}</label>
            <select className="select-input wide" value={cfg.default || 'KRW'} onChange={(e) => setField('default', e.target.value)}>
              {cfg.currencies.filter((c) => c.visible !== false).map((c) => (
                <option key={c.code} value={c.code}>{c.code} · {lx(c.name, c.code)}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>{t('admin.currencyEnabled')}</label>
            <select className="select-input wide" value={cfg.enabled !== false ? '1' : '0'} onChange={(e) => setField('enabled', e.target.value === '1')}>
              <option value="1">{t('admin.onShelf')}</option>
              <option value="0">{t('common.close')}</option>
            </select>
          </div>
        </div>
        <div className="demo-hint" style={{ marginTop: 10 }}>{t('admin.currencyRateHint')}</div>
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="section-head" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 15 }}>{t('admin.currencyList')}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={addCurrency}><Plus size={13} /> {t('admin.currencyAdd')}</button>
        </div>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>{t('admin.currencyCode')}</th>
                <th>{t('admin.currencySymbol')}</th>
                <th>{t('admin.currencyName')}</th>
                <th>{t('admin.currencyRate')}</th>
                <th>{t('admin.currencyDecimals')}</th>
                <th>{t('admin.onShelf')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cfg.currencies.map((c, i) => (
                <tr key={`${c.code}-${i}`}>
                  <td><input className="input" value={c.code} disabled={c.code === 'KRW'} onChange={(e) => setCurrency(i, 'code', e.target.value.toUpperCase())} placeholder="CNY" /></td>
                  <td><input className="input" value={c.symbol || ''} onChange={(e) => setCurrency(i, 'symbol', e.target.value)} placeholder="¥" style={{ width: 60 }} /></td>
                  <td>
                    <div className="currency-name-grid">
                      <input className="input" value={c.name?.zh || ''} onChange={(e) => setName(i, 'zh', e.target.value)} placeholder="中文" />
                      <input className="input" value={c.name?.ko || ''} onChange={(e) => setName(i, 'ko', e.target.value)} placeholder="한국어" />
                      <input className="input" value={c.name?.ja || ''} onChange={(e) => setName(i, 'ja', e.target.value)} placeholder="日本語" />
                    </div>
                  </td>
                  <td><input className="input" type="number" min="0" step="0.000001" value={c.rate} disabled={c.code === 'KRW'} onChange={(e) => setCurrency(i, 'rate', e.target.value)} /></td>
                  <td><input className="input" type="number" min="0" max="4" value={c.decimals} onChange={(e) => setCurrency(i, 'decimals', e.target.value)} style={{ width: 60 }} /></td>
                  <td><input type="checkbox" checked={c.visible !== false} onChange={(e) => setCurrency(i, 'visible', e.target.checked)} /></td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={c.code === 'KRW'} onClick={() => removeCurrency(i, c.code)} title={t('common.delete')}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
