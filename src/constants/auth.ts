export const ALLOWED_SIGNIN_EMAIL = 'a1retailco00@gmail.com';

export function normalizeEmail(email?: string | null): string {
  return (email ?? '').trim().toLowerCase();
}

export function isAllowedSignInEmail(email?: string | null): boolean {
  return normalizeEmail(email) === ALLOWED_SIGNIN_EMAIL;
}
