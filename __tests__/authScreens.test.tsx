import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TRANSLATIONS } from '../constants';

const mockExchangeCodeForSession = vi.fn();
const mockVerifyOtp = vi.fn();
const mockSetSession = vi.fn();
const mockGetSession = vi.fn();
const mockSignOut = vi.fn();
const mockUpdateUser = vi.fn();

vi.mock('../supabaseClient', () => ({
  getSupabaseConfigError: () => null,
  getAuthRedirectUrl: (path = '/auth/callback') => `http://localhost:3000${path}`,
  supabase: {
    auth: {
      exchangeCodeForSession: (...args: unknown[]) => mockExchangeCodeForSession(...args),
      verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
      setSession: (...args: unknown[]) => mockSetSession(...args),
      getSession: (...args: unknown[]) => mockGetSession(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
    },
  },
}));

import { ResetPasswordScreen } from '../components/ResetPasswordScreen';
import { EmailConfirmationScreen } from '../components/EmailConfirmationScreen';
import { AuthScreen } from '../components/AuthScreen';

describe('Auth recovery & confirmation screens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    mockSignOut.mockResolvedValue({ error: null });
  });

  it('ResetPasswordScreen resolves out of loading to error when no params/session exist', async () => {
    window.history.replaceState({}, '', '/reset-password');
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });

    render(<ResetPasswordScreen />);

    await waitFor(() => {
      expect(screen.queryByText(TRANSLATIONS.ar.verifyingResetLink)).not.toBeInTheDocument();
    });
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(screen.getByText(TRANSLATIONS.ar.invalidResetLink)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: TRANSLATIONS.ar.backToSignIn })).toBeInTheDocument();
  });

  it('ResetPasswordScreen calls exchangeCodeForSession for ?code=... and shows error if invalid', async () => {
    window.history.replaceState({}, '', '/reset-password?code=bad-code');
    mockExchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid PKCE code' },
    });

    render(<ResetPasswordScreen />);

    await waitFor(() => {
      expect(mockExchangeCodeForSession).toHaveBeenCalledWith('bad-code');
    });
    expect(await screen.findByText('Invalid PKCE code')).toBeInTheDocument();
  });

  it('EmailConfirmationScreen exchanges PKCE code and handles error cleanly', async () => {
    window.history.replaceState({}, '', '/auth/confirm?code=test-code');
    mockExchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'Code expired' },
    });

    render(<EmailConfirmationScreen />);

    await waitFor(() => {
      expect(mockExchangeCodeForSession).toHaveBeenCalledWith('test-code');
    });
    expect(await screen.findByText(TRANSLATIONS.ar.verificationFailedTitle)).toBeInTheDocument();
    expect(screen.getByText('Code expired')).toBeInTheDocument();
  });

  it('EmailConfirmationScreen shows success and signs out after valid confirmation', async () => {
    window.history.replaceState({}, '', '/auth/confirm?code=good-code');
    mockExchangeCodeForSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    });
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    });

    render(<EmailConfirmationScreen />);

    expect(await screen.findByText(TRANSLATIONS.ar.emailVerifiedTitle)).toBeInTheDocument();
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('AuthScreen renders registration success with green emerald status styling, not red error', async () => {
    const onRegister = vi.fn().mockResolvedValue({
      success: TRANSLATIONS.en.registrationSuccess,
    });

    render(
      <MemoryRouter>
        <AuthScreen
          onLogin={vi.fn().mockResolvedValue({})}
          onRegister={onRegister}
          onForgotPassword={vi.fn().mockResolvedValue({})}
          onGoogleSignIn={vi.fn().mockResolvedValue({})}
          translations={TRANSLATIONS.en}
          language="en"
          onLanguageChange={vi.fn()}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: TRANSLATIONS.en.signUp }));

    fireEvent.change(screen.getByPlaceholderText(TRANSLATIONS.en.fullNamePlaceholder), {
      target: { value: 'Mina George' },
    });
    fireEvent.change(screen.getByPlaceholderText(TRANSLATIONS.en.emailPlaceholder), {
      target: { value: 'mina@example.com' },
    });

    const passwordInputs = screen.getAllByPlaceholderText('••••••••');
    fireEvent.change(passwordInputs[0], { target: { value: 'Church2026' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'Church2026' } });

    fireEvent.click(screen.getByRole('button', { name: TRANSLATIONS.en.createAccount }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent(TRANSLATIONS.en.registrationSuccess);
    expect(statusBanner.className).toContain('emerald');
    expect(statusBanner.className).not.toContain('text-red-400');
  });

  it('EmailConfirmationScreen shows Email Verified! on cross-device PKCE verifier error with UUID code', async () => {
    window.history.replaceState({}, '', '/auth/confirm?code=123e4567-e89b-12d3-a456-426614174000');
    mockExchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'invalid request: both auth code and code verifier should be non-empty' },
    });

    render(<EmailConfirmationScreen />);

    expect(await screen.findByText(TRANSLATIONS.ar.emailVerifiedTitle)).toBeInTheDocument();
    expect(screen.getByText(TRANSLATIONS.ar.emailVerifiedMessage)).toBeInTheDocument();
  });

  it('ResetPasswordScreen shows friendly same-device message on missing PKCE verifier error', async () => {
    window.history.replaceState({}, '', '/reset-password?code=123e4567-e89b-12d3-a456-426614174000');
    mockExchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'invalid request: both auth code and code verifier should be non-empty' },
    });

    render(<ResetPasswordScreen />);

    expect(await screen.findByText(TRANSLATIONS.ar.resetPasswordSameDevice)).toBeInTheDocument();
  });
});
