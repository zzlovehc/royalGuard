import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // 登录成功后自动签到，只有本次确实完成签到才弹出面板
  const [checkinResult, setCheckinResult] = useState(null);

  useEffect(() => {
    if (!localStorage.getItem('nightpass_token')) {
      setLoading(false);
      return;
    }
    api.me()
      .then(setUser)
      .catch(() => localStorage.removeItem('nightpass_token'))
      .finally(() => setLoading(false));
  }, []);

  const saveSession = (token, u) => {
    localStorage.setItem('nightpass_token', token);
    localStorage.setItem('nightpass_user', JSON.stringify(u));
    setUser(u);
  };

  // 签到失败不影响登录；同一天已签到时后端返回 already=true，不再弹窗
  const autoCheckin = async (loggedInUser) => {
    try {
      const result = await api.checkin();
      if (result.already) return;
      const nextUser = { ...loggedInUser, points: result.totalPoints };
      setUser(nextUser);
      localStorage.setItem('nightpass_user', JSON.stringify(nextUser));
      setCheckinResult(result);
    } catch { /* 签到异常静默处理，不阻断登录 */ }
  };

  const value = useMemo(() => ({
    user,
    loading,
    checkinResult,
    dismissCheckin: () => setCheckinResult(null),
    login: async (data) => {
      const { token, user: u } = await api.login(data);
      saveSession(token, u);
      await autoCheckin(u);
      return u;
    },
    register: async (data) => {
      const { token, user: u } = await api.register(data);
      saveSession(token, u);
      await autoCheckin(u);
      return u;
    },
    socialLogin: async (provider) => {
      const { token, user: u } = await api.socialLogin(provider);
      saveSession(token, u);
      await autoCheckin(u);
      return u;
    },
    refreshUser: async () => {
      const u = await api.me();
      localStorage.setItem('nightpass_user', JSON.stringify(u));
      setUser(u);
      return u;
    },
    logout: () => {
      localStorage.removeItem('nightpass_token');
      localStorage.removeItem('nightpass_user');
      setUser(null);
      setCheckinResult(null);
    },
  }), [user, loading, checkinResult]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
