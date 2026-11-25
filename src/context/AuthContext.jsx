import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken, clearToken } from '@/lib/api';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadUser = async () => {
      if (!getToken()) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const data = await api.get('/auth/me');
        if (mounted) setUser(data.user);
      } catch {
        clearToken();
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadUser();

    const handleUnauthorized = () => setUser(null);
    window.addEventListener('linguflow:unauthorized', handleUnauthorized);
    return () => {
      mounted = false;
      window.removeEventListener('linguflow:unauthorized', handleUnauthorized);
    };
  }, []);

  const signUp = async ({ email, password, name, role = 'student', inviteCode }) => {
    try {
      const data = await api.post('/auth/register', {
        email,
        password,
        name,
        role,
        inviteCode,
      });
      setToken(data.token);
      setUser(data.user);
      return { data };
    } catch (error) {
      return { error: error.message };
    }
  };

  const signIn = async (email, password) => {
    try {
      const data = await api.post('/auth/login', { email, password });
      setToken(data.token);
      setUser(data.user);
      return { data };
    } catch (error) {
      return { error: error.message };
    }
  };

  const signOut = async () => {
    clearToken();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      return null;
    }
  };

  const value = { user, loading, signUp, signIn, signOut, refreshUser };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
