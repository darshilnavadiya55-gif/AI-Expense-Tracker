import { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { api } from '../services/api';

const DEFAULT_BUDGET = 2500;

const DEFAULT_PROFILE = {
  name: 'User',
  email: '',
  currency: 'USD',
  budget: DEFAULT_BUDGET,
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
  darkMode: false,
};

export const useExpenses = () => {
  const { isAuthenticated } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [profile, setProfile] = useState(() => ({ ...DEFAULT_PROFILE, darkMode: localStorage.getItem('theme') === 'dark' }));
  const [loading, setLoading] = useState(isAuthenticated);

  const [loadError, setLoadError] = useState(null);

  // Re-fetch whenever auth state changes (login / logout)
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    const loadBackendData = async () => {
      try {

        // Fetch profile and expenses in parallel
        const [userProfile, list] = await Promise.all([
          api.getProfile(),
          api.getExpenses(),
        ]);

        if (!active) return;
        setProfile((prev) => ({
          ...prev,
          ...userProfile,
          avatar: userProfile.avatar || prev.avatar,
          email: userProfile.email || prev.email,
          id: userProfile.id,
        }));

        setExpenses(list);
      } catch (err) {
        if (active) setLoadError(err.message);
        console.error('Failed to load session data:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBackendData();
    return () => { active = false; };
  }, [isAuthenticated]);

  // Sync dark mode class on html element
  useEffect(() => {
    document.documentElement.classList.toggle('dark', profile.darkMode);
    if (!loading && !loadError) localStorage.setItem('theme', profile.darkMode ? 'dark' : 'light');
  }, [profile.darkMode, loading, loadError]);

  // ── CRUD Operations ───────────────────────────────────────────────────────

  const addExpense = async (expense) => {
    const saved = await api.addExpense(expense);
    setExpenses((prev) => [saved, ...prev]);
    return saved;
  };

  const deleteExpense = async (id) => {
    await api.deleteExpense(id);
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
  };

  const updateProfile = async (updates) => {
    if (!isAuthenticated) {
      setProfile(prev => ({ ...prev, ...updates }));
      return;
    }
    const saved = await api.updateProfile(updates);
    setProfile(prev => ({ ...saved, avatar: saved.avatar || prev.avatar }));
  };

  const clearAllData = () => {
    // Auth context handles token removal; we just clear local state here
    setExpenses([]);
    setProfile(DEFAULT_PROFILE);
  };

  return {
    expenses,
    profile,
    loading,
    loadError,
    addExpense,
    deleteExpense,
    updateProfile,
    clearAllData,
  };
};
