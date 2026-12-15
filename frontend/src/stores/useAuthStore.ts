import { create } from 'zustand';
import type { AuthUser } from '../types/api';

const TOKEN_STORAGE_KEY = 'datamind-auth-token';
const USER_STORAGE_KEY = 'datamind-auth-user';

function readStorage(key: string): string | null {
  if (typeof window === 'undefined' || typeof window.localStorage?.getItem !== 'function') {
    return null;
  }
  return window.localStorage.getItem(key);
}

function writeStorage(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  if (value === null) {
    if (typeof window.localStorage?.removeItem === 'function') {
      window.localStorage.removeItem(key);
    }
    return;
  }
  if (typeof window.localStorage?.setItem === 'function') {
    window.localStorage.setItem(key, value);
  }
}

function readInitialUser(): AuthUser | null {
  const raw = readStorage(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  setSession: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: readStorage(TOKEN_STORAGE_KEY),
  user: readInitialUser(),
  setSession: (token, user) => {
    writeStorage(TOKEN_STORAGE_KEY, token);
    writeStorage(USER_STORAGE_KEY, JSON.stringify(user));
    set({ token, user });
  },
  setUser: (user) => {
    writeStorage(USER_STORAGE_KEY, JSON.stringify(user));
    set({ user });
  },
  clearSession: () => {
    writeStorage(TOKEN_STORAGE_KEY, null);
    writeStorage(USER_STORAGE_KEY, null);
    set({ token: null, user: null });
  },
}));
