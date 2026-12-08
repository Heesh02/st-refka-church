export type PasswordValidationError = 'too_short' | 'needs_letter_and_number' | null;

/**
 * Single source of truth for password requirements across AuthScreen,
 * ResetPasswordScreen, SettingsScreen, and PasswordFeedback.
 */
export const validatePassword = (password: string): PasswordValidationError => {
  if (password.length < 8) {
    return 'too_short';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'needs_letter_and_number';
  }
  return null;
};
