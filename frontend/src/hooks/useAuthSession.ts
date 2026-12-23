import { useCallback, useEffect, useState } from 'react';
import { auth } from '../api/client';
import type { Account, User } from '../types';

interface AuthSession {
  user: User | null;
  accounts: Account[];
  authLoading: boolean;
  login: (user: User) => void;
  logout: () => Promise<void>;
}

export function useAuthSession(): AuthSession {
  const [user, setUser] = useState<User | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    auth.me()
      .then((data) => {
        if (cancelled) return;
        setUser(data.user);
        setAccounts(data.user.accounts);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback((nextUser: User) => {
    setUser(nextUser);
    setAccounts(nextUser.accounts);
  }, []);

  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } catch {
      // La cookie puede ya no existir; la sesión local se cierra igualmente.
    }
    setUser(null);
    setAccounts([]);
  }, []);

  return { user, accounts, authLoading, login, logout };
}