import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRANSLATIONS } from '../constants';

type AuthCallback = (event: string, session: { user: Record<string, unknown> } | null) => unknown;

let authChangeCallback: AuthCallback | null = null;
const mockGetSession = vi.fn();
const mockSignUp = vi.fn();
const mockFrom = vi.fn();

vi.mock('../supabaseClient', () => ({
  getSupabaseConfigError: () => null,
  getAuthRedirectUrl: (path = '/auth/callback') => `https://st-refka-church.vercel.app${path}`,
  supabase: {
    auth: {
      onAuthStateChange: (cb: AuthCallback) => {
        authChangeCallback = cb;
        return {
          data: {
            subscription: {
              unsubscribe: vi.fn(),
            },
          },
        };
      },
      getSession: () => mockGetSession(),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      updateUser: vi.fn(),
    },
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import { useAuth } from '../hooks/useAuth';

const baseOptions = {
  passwordTooShort: TRANSLATIONS.en.passwordTooShort,
  passwordNeedsNumber: TRANSLATIONS.en.passwordNeedsNumber,
  registrationSuccess: TRANSLATIONS.en.registrationSuccess,
  enterEmailFirst: TRANSLATIONS.en.enterEmailFirst,
  emailAlreadyRegistered: TRANSLATIONS.en.emailAlreadyRegistered,
};

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authChangeCallback = null;
  });

  it('keeps onAuthStateChange synchronous and resolves admin profile outside the auth lock', async () => {
    const fakeSessionUser = {
      id: 'user-1',
      email: 'mina@example.com',
      user_metadata: { full_name: 'Mina Hisham' },
    };

    mockGetSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    const maybeSingle = vi.fn().mockResolvedValue({
      data: { full_name: 'Mina Hisham', role: 'admin', phone: null },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    mockFrom.mockReturnValue({ select });

    const { result } = renderHook(() => useAuth(baseOptions));

    await waitFor(() => {
      expect(result.current.isAuthChecking).toBe(false);
    });
    expect(result.current.currentUser).toBeNull();

    // Simulate Google OAuth SIGNED_IN event inside onAuthStateChange
    let callbackReturn: unknown;
    act(() => {
      callbackReturn = authChangeCallback?.('SIGNED_IN', { user: fakeSessionUser });
    });

    // Must not return a Promise or call supabase.from synchronously inside onAuthStateChange
    expect(callbackReturn).toBeUndefined();

    await waitFor(() => {
      expect(result.current.currentUser).toEqual({
        id: 'user-1',
        email: 'mina@example.com',
        phone: '',
        name: 'Mina Hisham',
        role: 'admin',
      });
    });
    expect(result.current.isAuthChecking).toBe(false);
  });

  it('preserves authenticated fallback user if the profiles query fails', async () => {
    const fakeSessionUser = {
      id: 'user-2',
      email: 'member@example.com',
      user_metadata: { name: 'Church Member' },
    };

    mockGetSession.mockResolvedValue({
      data: { session: { user: fakeSessionUser } },
      error: null,
    });

    const maybeSingle = vi.fn().mockRejectedValue(new Error('Network timeout'));
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    mockFrom.mockReturnValue({ select });

    const { result } = renderHook(() => useAuth(baseOptions));

    await waitFor(() => {
      expect(result.current.isAuthChecking).toBe(false);
    });

    expect(result.current.currentUser).toEqual({
      id: 'user-2',
      email: 'member@example.com',
      phone: '',
      name: 'Church Member',
      role: 'user',
    });
  });

  it('surfaces emailAlreadyRegistered on repeated signup (empty identities)', async () => {
    mockGetSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'existing-id', identities: [] },
        session: null,
      },
      error: null,
    });

    const { result } = renderHook(() => useAuth(baseOptions));

    await waitFor(() => {
      expect(result.current.isAuthChecking).toBe(false);
    });

    let registerResult: { error?: string; success?: string } = {};
    await act(async () => {
      registerResult = await result.current.handleRegister(
        'existing@example.com',
        'Church2026',
        'Mina'
      );
    });

    expect(registerResult).toEqual({ error: TRANSLATIONS.en.emailAlreadyRegistered });
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
