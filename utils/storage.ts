import { Language, Notification, Theme } from '../types';

const THEME_KEY = 'st-refka-theme';
const LANG_KEY = 'st-refka-lang';
const NOTIFICATIONS_PREFIX = 'st-refka-notifications-';

export const getStoredTheme = (): Theme => {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage errors (private mode / SSR)
  }
  return 'dark';
};

export const setStoredTheme = (theme: Theme): void => {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
};

export const getStoredLanguage = (): Language => {
  try {
    const val = localStorage.getItem(LANG_KEY);
    if (val === 'en' || val === 'ar') return val;
  } catch {
    // Ignore storage errors
  }
  return 'en';
};

export const setStoredLanguage = (language: Language): void => {
  try {
    localStorage.setItem(LANG_KEY, language);
  } catch {
    // Ignore storage errors
  }
};

export const getStoredNotifications = (userId: string): Notification[] => {
  try {
    const raw = localStorage.getItem(`${NOTIFICATIONS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const setStoredNotifications = (userId: string, notifications: Notification[]): void => {
  try {
    localStorage.setItem(`${NOTIFICATIONS_PREFIX}${userId}`, JSON.stringify(notifications.slice(0, 50)));
  } catch {
    // Ignore storage errors
  }
};
