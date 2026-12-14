import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const SiteContext = createContext({ data: null, loading: true });

export function SiteProvider({ children }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => api.bootstrap().then((r) => { setData(r); setLoading(false); }).catch(() => setLoading(false));

  useEffect(() => { load(); }, []);

  return <SiteContext.Provider value={{ data, loading, reload: load }}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);

// 从站点配置里按 id 找分类/指南项
export function findMenuItem(list, id) {
  return (list || []).find((x) => x.id === id) || null;
}
