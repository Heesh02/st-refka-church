import React, { useEffect, useRef, useState } from 'react';
import { Lock, ArrowRight, Loader2, XCircle, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '../supabaseClient';
import { TRANSLATIONS } from '../constants';
import { getStoredLanguage } from '../utils/storage';
import { validatePassword } from '../utils/password';
import { PasswordFeedback } from './PasswordFeedback';

export const ResetPasswordScreen: React.FC = () => {
  const language = getStoredLanguage();
  const t = TRANSLATIONS[language];

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const hasHandledRef = useRef(false);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (hasHandledRef.current) return;
    hasHandledRef.current = true;

    const handlePasswordResetToken = async () => {
      try {
        const queryParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

        const urlError =
          queryParams.get('error_description') ||
          queryParams.get('error') ||
          hashParams.get('error_description') ||
          hashParams.get('error');

        if (urlError) {
          setIsError(true);
          setMessage(decodeURIComponent(urlError));
          setHasValidSession(false);
          return;
        }

        const code = queryParams.get('code');
        const tokenHash = queryParams.get('token_hash') || queryParams.get('token');
        const type = queryParams.get('type');
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setIsError(true);
            setMessage(
              /code verifier|non-empty/i.test(error.message || '')
                ? t.resetPasswordSameDevice
                : error.message || t.invalidResetLink
            );
            setHasValidSession(false);
            return;
          }
        } else if (tokenHash && (!type || type === 'recovery')) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (error) {
            setIsError(true);
            setMessage(error.message || t.invalidResetLink);
            setHasValidSession(false);
            return;
          }
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            setIsError(true);
            setMessage(error.message || t.invalidResetLink);
            setHasValidSession(false);
            return;
          }
        }

        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session) {
          setIsError(true);
          setMessage(sessionError?.message || t.invalidResetLink);
          setHasValidSession(false);
          return;
        }

        setHasValidSession(true);
        window.history.replaceState({}, document.title, '/reset-password');
      } catch (err) {
        setIsError(true);
        setMessage(err instanceof Error ? err.message : t.invalidResetLink);
        setHasValidSession(false);
      } finally {
        setIsInitializing(false);
      }
    };

    void handlePasswordResetToken();
  }, [t.invalidResetLink, t.resetPasswordSameDevice]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const passwordValidation = validatePassword(password);
    if (passwordValidation === 'too_short') {
      setIsError(true);
      setMessage(t.passwordTooShort);
      return;
    }
    if (passwordValidation === 'needs_letter_and_number') {
      setIsError(true);
      setMessage(t.passwordNeedsNumber);
      return;
    }

    if (password !== confirmPassword) {
      setIsError(true);
      setMessage(t.passwordsDoNotMatch);
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setIsError(true);
        setMessage(error.message);
        return;
      }

      setIsError(false);
      setMessage(t.passwordUpdatedLogin);
      setIsCompleted(true);
      await supabase.auth.signOut();
    } catch {
      setIsError(true);
      setMessage(t.failedToUpdatePassword);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToLogin = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
        <div className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl shadow-2xl p-8 relative z-10 text-center">
          <Loader2 className="animate-spin text-indigo-500 mx-auto mb-4" size={40} />
          <p className="text-zinc-400 text-sm">{t.verifyingResetLink}</p>
        </div>
      </div>
    );
  }

  if (!hasValidSession) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl shadow-2xl p-8 relative z-10 text-center"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <XCircle className="text-red-500" size={32} />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">{t.resetPasswordTitle}</h1>
          <p className="text-sm text-zinc-400 mb-6">{message || t.invalidResetLink}</p>
          <button
            type="button"
            onClick={handleBackToLogin}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {t.backToSignIn}
            <ArrowRight size={18} className="rtl:rotate-180" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <motion.div
          animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-900/10 blur-[120px]"
        />
        <motion.div
          animate={{ scale: [1, 1.2, 1], rotate: [0, -5, 5, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-red-900/10 blur-[100px]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl shadow-2xl p-8 relative z-10"
      >
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">{t.resetPasswordTitle}</h1>
          <p className="text-zinc-400 text-sm mt-2">{t.resetPasswordSubtitle}</p>
        </div>

        {isCompleted ? (
          <div className="text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="text-emerald-500" size={32} />
            </div>
            <p className="text-sm text-emerald-400">{message}</p>
            <button
              type="button"
              onClick={handleBackToLogin}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {t.goToSignIn}
              <ArrowRight size={18} className="rtl:rotate-180" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400 ms-1">{t.newPassword}</label>
              <div className="relative group">
                <Lock
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                  size={18}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  placeholder="••••••••"
                />
              </div>
              <PasswordFeedback
                password={password}
                confirmPassword={confirmPassword}
                t={t}
                showMatch={true}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400 ms-1">{t.confirmPassword}</label>
              <div className="relative group">
                <Lock
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                  size={18}
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {message && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                role={isError ? 'alert' : 'status'}
                className={`p-3 rounded-lg text-xs text-center border ${
                  isError
                    ? 'bg-red-500/10 border-red-500/20 text-red-400'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                }`}
              >
                {message}
              </motion.div>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <>
                  {t.updatePassword}
                  <ArrowRight size={18} className="rtl:rotate-180" />
                </>
              )}
            </motion.button>
          </form>
        )}

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={handleBackToLogin}
            className="text-xs text-zinc-400 hover:text-indigo-300 transition-colors"
          >
            {t.backToSignIn}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
