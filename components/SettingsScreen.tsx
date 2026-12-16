import React, { useState } from 'react';
import { Moon, Sun, Globe, Check, User as UserIcon, Lock, ShieldCheck, Loader2, Bell, BellOff, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Theme, Language, User } from '../types';
import { TranslationSet } from '../constants';
import { AuthResult } from '../hooks/useAuth';
import { PushPermissionState, SubscribeResult, TestPushResult } from '../hooks/usePushNotifications';
import { supabase } from '../supabaseClient';
import { validatePassword } from '../utils/password';
import { PasswordFeedback } from './PasswordFeedback';
import { useToast } from './ToastProvider';

export interface PushSettingsControl {
  isSupported: boolean;
  isIosInstallRequired: boolean;
  isConfigured: boolean;
  permission: PushPermissionState;
  isSubscribed: boolean;
  isLoading: boolean;
  isSendingTest: boolean;
  onEnable: () => Promise<SubscribeResult>;
  onDisable: () => Promise<{ ok: boolean; error?: string }>;
  onSendTest: () => Promise<TestPushResult>;
}

interface SettingsScreenProps {
  theme: Theme;
  language: Language;
  setTheme: (t: Theme) => void;
  setLanguage: (l: Language) => void;
  translations: TranslationSet;
  user: User;
  onUpdateProfileName: (newName: string) => Promise<AuthResult>;
  pushNotifications?: PushSettingsControl;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  theme,
  language,
  setTheme,
  setLanguage,
  translations: t,
  user,
  onUpdateProfileName,
  pushNotifications,
}) => {
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState(user.name);
  const [isUpdatingName, setIsUpdatingName] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || isUpdatingName) return;
    setIsUpdatingName(true);
    try {
      const res = await onUpdateProfileName(displayName);
      if (res.error) {
        showToast(res.error, 'error');
      } else {
        showToast(t.profileUpdated, 'success');
      }
    } catch {
      showToast(t.failedToUpdateProfile, 'error');
    } finally {
      setIsUpdatingName(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePassword(newPassword);
    if (validation === 'too_short') {
      showToast(t.passwordTooShort, 'error');
      return;
    }
    if (validation === 'needs_letter_and_number') {
      showToast(t.passwordNeedsNumber, 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(t.passwordsDoNotMatch, 'error');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      showToast(t.passwordUpdated, 'success');
    } catch {
      showToast(t.failedToUpdatePassword, 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleTogglePush = async () => {
    if (!pushNotifications || pushNotifications.isLoading) return;
    if (pushNotifications.isSubscribed) {
      const res = await pushNotifications.onDisable();
      if (res.ok) {
        showToast(t.pushDisabledSuccess, 'info');
      } else {
        showToast(res.error || t.pushDisableFailed, 'error');
      }
      return;
    }

    const res = await pushNotifications.onEnable();
    if (res.ok) {
      showToast(t.pushEnabledSuccess, 'success');
    } else if (res.reason === 'ios_install_required') {
      showToast(t.pushIosHint, 'info');
    } else if (res.reason === 'permission_denied') {
      showToast(t.pushBlockedHint, 'error');
    } else if (res.reason === 'not_configured') {
      showToast(t.pushNotConfigured, 'error');
    } else {
      showToast(res.error || t.pushEnableFailed, 'error');
    }
  };

  const handleTestPush = async () => {
    if (!pushNotifications || pushNotifications.isSendingTest) return;
    const res = await pushNotifications.onSendTest();
    if (res.ok) {
      showToast(t.testPushSent, 'success');
    } else {
      showToast(res.error || t.testPushFailed, 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="space-y-6">
        {/* Appearance Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Moon size={20} /> {t.appearance}
            </h2>
          </div>
          <div className="p-6 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">{t.darkMode}</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.darkModeDesc}</p>
            </div>
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-950 rounded-lg p-1 border border-zinc-200 dark:border-zinc-800 shrink-0">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-2 rounded-md flex items-center gap-2 transition-all ${
                  theme === 'light'
                    ? 'bg-white shadow-sm text-indigo-600'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
                }`}
              >
                <Sun size={18} />
                <span className="text-sm font-medium hidden sm:inline">{t.light}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-2 rounded-md flex items-center gap-2 transition-all ${
                  theme === 'dark'
                    ? 'bg-zinc-800 shadow-sm text-indigo-400'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
                }`}
              >
                <Moon size={18} />
                <span className="text-sm font-medium hidden sm:inline">{t.dark}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Language Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Globe size={20} /> {t.language}
            </h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setLanguage('ar')}
                className={`relative flex items-center gap-4 p-4 rounded-xl border transition-all ${
                  language === 'ar'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 ring-1 ring-indigo-500'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-700 bg-white dark:bg-zinc-950'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">🇪🇬</span>
                <div className="text-start">
                  <p
                    className={`font-semibold ${
                      language === 'ar' ? 'text-indigo-700 dark:text-indigo-300' : 'text-zinc-900 dark:text-white'
                    }`}
                  >
                    العربية
                  </p>
                  <p className="text-xs text-zinc-500">{t.arabicSublabel}</p>
                </div>
                {language === 'ar' && (
                  <div className="absolute top-4 end-4 text-indigo-500">
                    <Check size={18} />
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`relative flex items-center gap-4 p-4 rounded-xl border transition-all ${
                  language === 'en'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 ring-1 ring-indigo-500'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-700 bg-white dark:bg-zinc-950'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">🇺🇸</span>
                <div className="text-start">
                  <p
                    className={`font-semibold ${
                      language === 'en' ? 'text-indigo-700 dark:text-indigo-300' : 'text-zinc-900 dark:text-white'
                    }`}
                  >
                    English
                  </p>
                  <p className="text-xs text-zinc-500">{t.englishSublabel}</p>
                </div>
                {language === 'en' && (
                  <div className="absolute top-4 end-4 text-indigo-500">
                    <Check size={18} />
                  </div>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Push Notifications Section */}
        {pushNotifications && (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                <Bell size={20} /> {t.pushNotifications}
              </h2>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  pushNotifications.isSubscribed
                    ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : pushNotifications.permission === 'denied'
                    ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {pushNotifications.isSubscribed
                  ? t.pushEnabled
                  : pushNotifications.permission === 'denied'
                  ? t.pushBlocked
                  : !pushNotifications.isSupported
                  ? t.pushUnsupported
                  : t.pushDisabled}
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">{t.pushNotifications}</p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.pushNotificationsDesc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {pushNotifications.isSubscribed && (
                    <button
                      type="button"
                      onClick={() => void handleTestPush()}
                      disabled={pushNotifications.isSendingTest || pushNotifications.isLoading}
                      className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {pushNotifications.isSendingTest ? (
                        <Loader2 className="animate-spin" size={16} />
                      ) : (
                        <Send size={16} />
                      )}
                      {t.sendTestPush}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleTogglePush()}
                    disabled={
                      pushNotifications.isLoading ||
                      (!pushNotifications.isSubscribed &&
                        (!pushNotifications.isSupported ||
                          !pushNotifications.isConfigured ||
                          pushNotifications.permission === 'denied'))
                    }
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${
                      pushNotifications.isSubscribed
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {pushNotifications.isLoading ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : pushNotifications.isSubscribed ? (
                      <BellOff size={16} />
                    ) : (
                      <Bell size={16} />
                    )}
                    {pushNotifications.isSubscribed ? t.disablePush : t.enablePush}
                  </button>
                </div>
              </div>

              {pushNotifications.isIosInstallRequired && (
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 rounded-xl px-3.5 py-2.5">
                  {t.pushIosHint}
                </p>
              )}

              {!pushNotifications.isIosInstallRequired && pushNotifications.permission === 'denied' && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-xl px-3.5 py-2.5">
                  {t.pushBlockedHint}
                </p>
              )}

              {!pushNotifications.isConfigured && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5">
                  {t.pushNotConfigured}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Account Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <UserIcon size={20} /> {t.account}
            </h2>
          </div>

          <div className="p-6 space-y-8">
            {/* Update Display Name */}
            <form onSubmit={handleUpdateName} className="space-y-3">
              <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 block">
                {t.displayName}
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="flex-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={isUpdatingName || !displayName.trim() || displayName.trim() === user.name}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isUpdatingName && <Loader2 className="animate-spin" size={16} />}
                  {t.updateProfile}
                </button>
              </div>
            </form>

            <hr className="border-zinc-200 dark:border-zinc-800" />

            {/* Change Password */}
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                <Lock size={16} /> {t.changePassword}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block mb-1.5">
                    {t.newPassword}
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block mb-1.5">
                    {t.confirmPassword}
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <PasswordFeedback
                password={newPassword}
                confirmPassword={confirmPassword}
                t={t}
                showMatch={true}
              />
              <div>
                <button
                  type="submit"
                  disabled={isUpdatingPassword || !newPassword}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isUpdatingPassword && <Loader2 className="animate-spin" size={16} />}
                  {t.updatePassword}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Legal Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <ShieldCheck size={20} /> {t.legal}
            </h2>
          </div>
          <div className="p-6 flex flex-wrap gap-4">
            <Link
              to="/privacy"
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:border-indigo-500 hover:text-indigo-500 transition-colors"
            >
              {t.privacyPolicy}
            </Link>
            <Link
              to="/terms"
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:border-indigo-500 hover:text-indigo-500 transition-colors"
            >
              {t.termsOfService}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
