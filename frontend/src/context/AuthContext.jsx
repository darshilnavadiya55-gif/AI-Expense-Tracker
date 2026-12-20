import { useState, useCallback, useEffect } from 'react';
import { AuthContext } from './useAuth';

function synchronizeTabs() {
  localStorage.setItem('session-changed', String(Date.now()));
}

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setAuthenticated] = useState(() => {
    localStorage.removeItem('token');
    sessionStorage.removeItem('token');
    return document.cookie.split('; ').includes('expense_active=1');
  });
  useEffect(() => {
    const refresh = event => {
      if (event.key === 'session-changed') window.location.reload();
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  const login = useCallback(() => {
    setAuthenticated(true);
    synchronizeTabs();
  }, []);
  const expire = useCallback(() => {
    document.cookie = 'expense_active=; Path=/; Max-Age=0; SameSite=Strict';
    setAuthenticated(false);
  }, []);
  const logout = useCallback(async () => {
    const response = await fetch('/api/auth/logout', {
      method: 'POST', headers: { 'X-Expense-Client': 'browser' },
    });
    if (!response.ok) throw new Error('Sign out failed. Please retry.');
    expire();
    synchronizeTabs();
  }, [expire]);
  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout, expire }}>
      {children}
    </AuthContext.Provider>
  );
};
