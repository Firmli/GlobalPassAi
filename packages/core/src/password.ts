/**
 * Password policy for new passwords (registration, adding a person or a student). Sign-in does not apply it,
 * so people with an older password can still get in. Keep apps/web/src/lib/password.ts in step with this file.
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 32;

/** The rules a new password must meet, in the order they are shown. */
export const PASSWORD_RULES: readonly { id: string; label: string; test: (v: string) => boolean }[] = [
  { id: 'length', label: `${PASSWORD_MIN} to ${PASSWORD_MAX} characters`, test: (v) => v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX },
  { id: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'One number', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'One special character, for example ! @ # $ %', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
  { id: 'space', label: 'No spaces', test: (v) => !/\s/.test(v) },
];

/** Labels of the rules the password breaks. An empty list means it is acceptable. */
export function passwordProblems(value: string): string[] {
  return PASSWORD_RULES.filter((r) => !r.test(value)).map((r) => r.label);
}
