import type { StoredUserInfo } from "../types";

const TOKEN_KEY = "shoptify_admin_token";
const USER_KEY = "shoptify_admin_user";

const authListeners = new Set<() => void>();

function notifyAuthChange() {
  for (const listener of authListeners) {
    listener();
  }
}

export function subscribeAuthChange(listener: () => void): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage quota errors.
  }
  notifyAuthChange();
}

export function getStoredUser(): StoredUserInfo | null {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredUserInfo;
  } catch {
    return null;
  }
}

export function setStoredUser(info: StoredUserInfo): void {
  try {
    window.localStorage.setItem(USER_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage quota errors.
  }
}

export function clearAuth(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage access errors.
  }
  notifyAuthChange();
}

export function isAuthenticated(): boolean {
  return Boolean(getToken());
}
