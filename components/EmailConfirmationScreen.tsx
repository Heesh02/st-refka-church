import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, XCircle, Loader2, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from '../supabaseClient';
import { TRANSLATIONS } from '../constants';
import { getStoredLanguage } from '../utils/storage';

const ALLOWED_EMAIL_TYPES = new Set<EmailOtpType>([
  'signup',
  'email',
  'email_change',
  'magiclink',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isMissingPkceVerifierError = (msg?: string): boolean =>
  Boolean(msg && /code verifier|non-empty/i.test(msg));

export const EmailConfirmationScreen: React.FC = () => {
  const language = getStoredLanguage();
  const t = TRANSLATIONS[language];

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState(t.verifyingYourEmail);
  const hasHandledRef = useRef(false);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (hasHandledRef.current) return;
    hasHandledRef.current = true;

    const handleEmailConfirmation = async () => {
      try {
        const queryParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

        const urlError =
          queryParams.get('error_description') ||
          queryParams.get('error') ||
          hashParams.get('error_description') ||
          hashParams.get('error');

        if (urlError) {
          setStatus('error');
          setMessage(decodeURIComponent(urlError));
          return;
        }

        const code = queryParams.get('code');
        const tokenHash = queryParams.get('token_hash') || queryParams.get('token');
        const rawType = queryParams.get('type');
        const otpType: EmailOtpType =
          rawType && ALLOWED_EMAIL_TYPES.has(rawType as EmailOtpType)
            ? (rawType as EmailOtpType)
            : 'signup';
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (UUID_REGEX.test(code) && isMissingPkceVerifierError(error.message)) {
              setStatus('success');
              setMessage(t.emailVerifiedMessage);
              window.history.replaceState({}, document.title, '/auth/confirm');
              return;
            }
            setStatus('error');
            setMessage(error.message || t.invalidVerificationLink);
            return;
          }
        } else if (tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType,
          });
          if (error) {
            setStatus('error');
            setMessage(error.message || t.invalidVerificationLink);
            return;
          }
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            setStatus('error');
            setMessage(error.message || t.invalidVerificationLink);
            return;
          }
        }

        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          setStatus('error');
          setMessage(sessionError.message || t.invalidVerificationLink);
          return;
        }

        if (sessionData.session) {
          setStatus('success');
          setMessage(t.emailVerifiedMessage);
          window.history.replaceState({}, document.title, '/auth/confirm');
          await supabase.auth.signOut();
          return;
        }

        setStatus('error');
        setMessage(t.invalidVerificationLink);
      } catch (err) {
        setStatus('error');
        setMessage(err instanceof Error ? err.message : t.unexpectedError);
      }
    };

    void handleEmailConfirmation();
  }, [t.emailVerifiedMessage, t.invalidVerificationLink, t.unexpectedError]);

  const handleGoToLogin = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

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
          className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-emerald-900/10 blur-[100px]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl shadow-2xl p-8 relative z-10"
      >
        <div className="text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200, damping: 15 }}
            className="mb-6"
          >
            {status === 'loading' && (
              <div className="w-20 h-20 mx-auto bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800 shadow-lg">
                <Loader2 className="animate-spin text-indigo-500" size={40} />
              </div>
            )}
            {status === 'success' && (
              <div className="w-20 h-20 mx-auto bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20 shadow-lg">
                <CheckCircle className="text-emerald-500" size={40} />
              </div>
            )}
            {status === 'error' && (
              <div className="w-20 h-20 mx-auto bg-red-500/10 rounded-2xl flex items-center justify-center border border-red-500/20 shadow-lg">
                <XCircle className="text-red-500" size={40} />
              </div>
            )}
          </motion.div>

          <h1 className="text-2xl font-bold text-white tracking-tight mb-2">
            {status === 'loading' && t.verifyingEmail}
            {status === 'success' && t.emailVerifiedTitle}
            {status === 'error' && t.verificationFailedTitle}
          </h1>

          <p className="text-zinc-400 text-sm mb-8">{message}</p>

          {status !== 'loading' && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGoToLogin}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2"
            >
              {t.goToSignIn}
              <ArrowRight size={18} className="rtl:rotate-180" />
            </motion.button>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-zinc-800 text-center">
          <p className="text-[10px] text-zinc-600 uppercase tracking-widest">
            {t.churchName}
          </p>
        </div>
      </motion.div>
    </div>
  );
};
