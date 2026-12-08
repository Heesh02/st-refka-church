import { useEffect, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { User } from '../types';
import { getAuthRedirectUrl, getSupabaseConfigError, supabase } from '../supabaseClient';

export interface AuthResult {
  error?: string;
  success?: string;
}

interface UseAuthOptions {
  passwordTooShort: string;
  passwordNeedsNumber: string;
  registrationSuccess: string;
  enterEmailFirst: string;
  emailAlreadyRegistered: string;
}

const buildFallbackUser = (authUser: SupabaseAuthUser): User => {
  const metadata = authUser.user_metadata as Record<string, unknown> | undefined;
  const fallbackName =
    (typeof metadata?.full_name === 'string' && metadata.full_name) ||
    (typeof metadata?.name === 'string' && metadata.name) ||
    authUser.email ||
    'User';
  const fallbackPhone =
    (typeof metadata?.phone === 'string' && metadata.phone) || authUser.phone || '';

  return {
    id: authUser.id,
    email: authUser.email || '',
    phone: fallbackPhone,
    name: fallbackName,
    role: 'user',
  };
};

export const useAuth = (options: UseAuthOptions) => {
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [isSessionResolved, setIsSessionResolved] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Effect 1: Track Supabase auth session synchronously inside onAuthStateChange.
  // Never await Supabase DB queries inside onAuthStateChange—doing so deadlocks
  // GoTrueClient's internal navigator.locks auth lock.
  useEffect(() => {
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === 'SIGNED_OUT') {
        setAuthUser(null);
        setCurrentUser(null);
        setIsSessionResolved(true);
        return;
      }

      if (
        event === 'INITIAL_SESSION' ||
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        setAuthUser(session?.user ?? null);
        setIsSessionResolved(true);
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Error fetching session:', error);
          setAuthUser(null);
        } else {
          setAuthUser(data.session?.user ?? null);
        }
        setIsSessionResolved(true);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Unexpected auth session error:', err);
        setAuthUser(null);
        setIsSessionResolved(true);
      });

    const safetyTimeout = window.setTimeout(() => {
      if (!active) return;
      setIsSessionResolved(true);
    }, 6000);

    return () => {
      active = false;
      window.clearTimeout(safetyTimeout);
      subscription.unsubscribe();
    };
  }, []);

  // Effect 2: Load or create the user's profile strictly outside any auth lock.
  useEffect(() => {
    if (!isSessionResolved) return;

    if (!authUser) {
      setCurrentUser(null);
      setIsAuthChecking(false);
      return;
    }

    let cancelled = false;
    const fallbackUser = buildFallbackUser(authUser);

    const resolveProfile = async () => {
      try {
        let { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, role, phone')
          .eq('id', authUser.id)
          .maybeSingle();

        if (cancelled) return;

        if (!profile && !profileError) {
          const { data: newProfile } = await supabase
            .from('profiles')
            .insert({
              id: authUser.id,
              full_name: fallbackUser.name,
              phone: fallbackUser.phone || null,
            })
            .select('full_name, role, phone')
            .maybeSingle();

          if (cancelled) return;
          if (newProfile) profile = newProfile;
        }

        setCurrentUser({
          ...fallbackUser,
          name: profile?.full_name || fallbackUser.name,
          phone: profile?.phone || fallbackUser.phone,
          role: (profile?.role as User['role']) || 'user',
        });
      } catch (err) {
        console.error('Error processing profile, continuing with fallback user:', err);
        if (!cancelled) {
          setCurrentUser(fallbackUser);
        }
      } finally {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      }
    };

    const profileTimeout = window.setTimeout(() => {
      if (cancelled) return;
      console.warn('Profile fetch timed out after 5s; continuing with auth metadata');
      setCurrentUser((prev) => prev ?? fallbackUser);
      setIsAuthChecking(false);
    }, 5000);

    void resolveProfile().finally(() => {
      window.clearTimeout(profileTimeout);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(profileTimeout);
    };
  }, [authUser, isSessionResolved]);

  const handleLogin = async (email: string, pass: string): Promise<AuthResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
    if (error || !data.user) {
      return { error: error?.message || 'Invalid credentials' };
    }
    return {};
  };

  const handleRegister = async (email: string, pass: string, name: string): Promise<AuthResult> => {
    const mapPasswordPolicyError = (errorMessage?: string): string | null => {
      if (!errorMessage) return null;
      const normalized = errorMessage.toLowerCase();
      if (normalized.includes('at least') && normalized.includes('8')) return options.passwordTooShort;
      if (normalized.includes('number') || normalized.includes('digit') || normalized.includes('numeric')) {
        return options.passwordNeedsNumber;
      }
      return null;
    };

    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { full_name: name },
        emailRedirectTo: getAuthRedirectUrl('/auth/confirm'),
      },
    });

    if (error || !data.user) {
      return {
        error: mapPasswordPolicyError(error?.message) || error?.message || 'Unable to register user',
      };
    }

    // Supabase returns a user with empty identities array when email already exists
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { error: options.emailAlreadyRegistered };
    }

    if (data.session) {
      return {};
    }

    return { success: options.registrationSuccess };
  };

  const handleForgotPassword = async (email: string): Promise<AuthResult> => {
    if (!email.trim()) return { error: options.enterEmailFirst };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl('/reset-password'),
    });
    return error ? { error: error.message } : {};
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthUser(null);
    setCurrentUser(null);
  };

  const handleGoogleSignIn = async (): Promise<AuthResult> => {
    const configError = getSupabaseConfigError();
    if (configError) return { error: configError };

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl('/auth/callback'),
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) return { error: error.message };
    if (!data.url) return { error: 'Could not start Google sign-in. Please try again.' };

    window.location.assign(data.url);
    return {};
  };

  const updateProfileName = async (newName: string): Promise<AuthResult> => {
    if (!currentUser) return { error: 'Not signed in' };
    const trimmed = newName.trim();
    if (!trimmed) return { error: 'Display name cannot be empty' };

    const { error: profileError } = await supabase
      .from('profiles')
      .update({ full_name: trimmed })
      .eq('id', currentUser.id);
    if (profileError) return { error: profileError.message };

    const { error: authError } = await supabase.auth.updateUser({
      data: { full_name: trimmed },
    });
    if (authError) return { error: authError.message };

    setCurrentUser((prev) => (prev ? { ...prev, name: trimmed } : prev));
    return { success: trimmed };
  };

  return {
    currentUser,
    isAuthChecking,
    handleLogin,
    handleRegister,
    handleForgotPassword,
    handleLogout,
    handleGoogleSignIn,
    updateProfileName,
  };
};
