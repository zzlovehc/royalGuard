import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const CurrencyContext = createContext(null);
const STORAGE_KEY = 'nightpass_currency';

// 默认币种配置（接口未就绪时的兜底，与后端 defaultCurrency 保持一致）
const FALLBACK = {
  base: 'KRW', enabled: true, default: 'KRW',
  currencies: [
    { code: 'KRW', symbol: '₩', rate: 1, decimals: 0, name: { zh: '韩元' } },
    { code: 'CNY', symbol: '¥', rate: 0.0052, decimals: 2, name: { zh: '人民币' } },
    { code: 'USD', symbol: '$', rate: 0.00074, decimals: 2, name: { zh: '美元' } },
  ],
};

function savedCurrency() {
  try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; }
}

export function CurrencyProvider({ children }) {
  const [config, setConfig] = useState(FALLBACK);
  const [currency, setCurrencyState] = useState(() => savedCurrency() || 'KRW');

  // 从 bootstrap 拉取币种配置（与站点配置同源）
  useEffect(() => {
    api.bootstrap().then((r) => {
      if (r?.currency && Array.isArray(r.currency.currencies) && r.currency.currencies.length) {
        setConfig(r.currency);
        const saved = savedCurrency();
        const codes = r.currency.currencies.filter((c) => c.visible !== false).map((c) => c.code);
        if (!saved || !codes.includes(saved)) {
          const def = codes.includes(r.currency.default) ? r.currency.default : (codes[0] || 'KRW');
          setCurrencyState(def);
          try { localStorage.setItem(STORAGE_KEY, def); } catch { /* ignore */ }
        }
      }
    }).catch(() => { /* 保留兜底配置 */ });
  }, []);

  const setCurrency = useCallback((code) => {
    setCurrencyState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
  }, []);

  const visible = useMemo(() => config.currencies.filter((c) => c.visible !== false), [config]);
  const current = useMemo(
    () => config.currencies.find((c) => c.code === currency) || config.currencies[0],
    [config, currency]
  );

  // 格式化价格：优先用套餐自带的多币种价格，否则按汇率由韩元基准换算
  const format = useCallback((krwValue, prices) => {
    const cur = current || FALLBACK.currencies[0];
    let amount;
    if (prices && typeof prices === 'object' && prices[cur.code] !== undefined && prices[cur.code] !== '') {
      amount = Number(prices[cur.code]);
    } else {
      amount = (Number(krwValue) || 0) * (Number(cur.rate) || 0);
    }
    if (!Number.isFinite(amount)) amount = 0;
    const decimals = Number(cur.decimals) || 0;
    const num = amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    return `${cur.symbol || ''}${num}`;
  }, [current]);

  const value = useMemo(
    () => ({ config, currency, setCurrency, current, visible, format, enabled: config.enabled !== false }),
    [config, currency, setCurrency, current, visible, format]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext);
