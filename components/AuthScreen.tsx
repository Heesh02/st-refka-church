import React, { useState } from 'react';
import { Mail, Lock, User, ArrowRight, Loader2, Globe } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Language } from '../types';
import { AuthResult } from '../hooks/useAuth';
import { TranslationSet } from '../constants';
import { validatePassword } from '../utils/password';
import { PasswordFeedback } from './PasswordFeedback';

interface AuthScreenProps {
  onLogin: (email: string, pass: string) => Promise<AuthResult>;
  onRegister: (email: string, pass: string, name: string) => Promise<AuthResult>;
  onForgotPassword: (email: string) => Promise<AuthResult>;
  onGoogleSignIn: () => Promise<AuthResult>;
  translations: TranslationSet;
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onRegister,
  onForgotPassword,
  onGoogleSignIn,
  translations: t,
  language,
  onLanguageChange,
}) => {
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const getPasswordErrorText = (value: string): string | null => {
    const err = validatePassword(value);
    if (err === 'too_short') return t.passwordTooShort;
    if (err === 'needs_letter_and_number') return t.passwordNeedsNumber;
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setIsLoading(true);

    try {
      let result: AuthResult = {};
      if (isLogin) {
        result = await onLogin(email, password);
      } else {
        const validationError = getPasswordErrorText(password);
        if (validationError) {
          setPasswordError(validationError);
          setIsError(true);
          return;
        }

        if (password !== confirmPassword) {
          setPasswordError(t.passwordsDoNotMatch);
          setIsError(true);
          return;
        }

        setPasswordError(null);
        result = await onRegister(email, password, name);
      }

      if (result.error) {
        setIsError(true);
        setMessage(result.error);
      } else if (result.success) {
        setIsError(false);
        setMessage(result.success);
      }
    } catch {
      setIsError(true);
      setMessage(t.unexpectedError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setIsError(true);
      setMessage(t.enterEmailFirst);
      return;
    }
    setIsLoading(true);
    setMessage(null);
    try {
      const result = await onForgotPassword(email);
      if (result.error) {
        setIsError(true);
        setMessage(result.error);
      } else {
        setIsError(false);
        setMessage(t.resetLinkSent);
      }
    } catch {
      setIsError(true);
      setMessage(t.resetEmailFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setMessage(null);
    setIsError(false);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setName('');
    setPasswordError(null);
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 pt-20 sm:pt-4 relative overflow-hidden">
      {/* Language Toggle */}
      <div className="absolute top-4 sm:top-6 end-4 sm:end-6 z-50">
        <button
          type="button"
          onClick={() => onLanguageChange(language === 'en' ? 'ar' : 'en')}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-900/50 hover:bg-zinc-800/80 border border-zinc-800 rounded-xl text-sm font-medium text-zinc-300 hover:text-white transition-all backdrop-blur-xl shadow-lg"
        >
          <Globe size={16} />
          {language === 'en' ? 'العربية' : 'English'}
        </button>
      </div>

      {/* Background Decoration */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <motion.div
          animate={{
            scale: [1, 1.1, 1],
            rotate: [0, 5, -5, 0],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-900/10 blur-[120px]"
        />
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            rotate: [0, -5, 5, 0],
          }}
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
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200, damping: 15 }}
            className="w-20 h-20 mx-auto bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800 shadow-lg mb-4 overflow-hidden p-2"
          >
            <img src="/st-refka.png" alt={t.churchName} className="w-full h-full object-contain" />
          </motion.div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {t.appTitle}
          </h1>
          <p className="text-zinc-400 text-sm mt-2">
            {isLogin ? t.signInSubtitle : t.signUpSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-1.5"
            >
              <label className="text-xs font-medium text-zinc-400 ms-1">{t.fullName}</label>
              <div className="relative group">
                <User
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                  size={18}
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required={!isLogin}
                  className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  placeholder={t.fullNamePlaceholder}
                />
              </div>
            </motion.div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400 ms-1">{t.emailAddress}</label>
            <div className="relative group" dir="ltr">
              <Mail
                className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                size={18}
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                placeholder={t.emailPlaceholder}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400 ms-1">{t.password}</label>
            <div className="relative group">
              <Lock
                className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                size={18}
              />
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setPassword(nextValue);
                  if (!isLogin) {
                    setPasswordError(getPasswordErrorText(nextValue));
                  }
                }}
                required
                className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                placeholder="••••••••"
              />
            </div>

            {!isLogin && (
              <PasswordFeedback
                password={password}
                confirmPassword={confirmPassword}
                t={t}
                showMatch={true}
              />
            )}

            {passwordError && (
              <p className="text-xs text-red-400 ms-1">{passwordError}</p>
            )}

            {!isLogin && (
              <div className="space-y-1.5 pt-2">
                <label className="text-xs font-medium text-zinc-400 ms-1">{t.confirmPassword}</label>
                <div className="relative group">
                  <Lock
                    className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-indigo-400 transition-colors"
                    size={18}
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordError === t.passwordsDoNotMatch && e.target.value === password) {
                        setPasswordError(null);
                        setIsError(false);
                      }
                    }}
                    required
                    className="w-full bg-zinc-950/50 border border-zinc-800 text-white text-sm rounded-xl py-3 ps-10 pe-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            )}

            {isLogin && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleForgot}
                  className="text-[11px] text-zinc-400 hover:text-indigo-300 transition-colors"
                  disabled={isLoading}
                >
                  {t.forgotPassword}
                </button>
              </div>
            )}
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
                {isLogin ? t.signIn : t.createAccount}
                <ArrowRight size={18} className="rtl:rotate-180" />
              </>
            )}
          </motion.button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-zinc-800" />
          <span className="text-xs text-zinc-500 whitespace-nowrap">{t.orContinueWith}</span>
          <div className="flex-1 h-px bg-zinc-800" />
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          disabled={isGoogleLoading || isLoading}
          onClick={async () => {
            setIsGoogleLoading(true);
            setMessage(null);
            try {
              const res = await onGoogleSignIn();
              if (res.error) {
                setIsError(true);
                setMessage(res.error);
              }
            } catch {
              setIsError(true);
              setMessage(t.googleSignInFailed);
            } finally {
              setIsGoogleLoading(false);
            }
          }}
          className="w-full bg-zinc-950/50 hover:bg-zinc-800/80 border border-zinc-800 text-white font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-60"
        >
          {isGoogleLoading ? (
            <Loader2 className="animate-spin" size={20} />
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.003 24.003 0 0 0 0 21.56l7.98-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              {t.continueWithGoogle}
            </>
          )}
        </motion.button>

        <div className="mt-6 text-center">
          <p className="text-zinc-500 text-sm">
            {isLogin ? `${t.dontHaveAccount} ` : `${t.alreadyHaveAccount} `}
            <button
              type="button"
              onClick={switchMode}
              className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
            >
              {isLogin ? t.signUp : t.signInLink}
            </button>
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-zinc-800 text-center space-y-2">
          <p className="text-[10px] text-zinc-600 uppercase tracking-widest">
            {t.churchName}
          </p>
          <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-500">
            <Link to="/privacy" className="hover:text-zinc-300 transition-colors">
              {t.privacyPolicy}
            </Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-zinc-300 transition-colors">
              {t.termsOfService}
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
