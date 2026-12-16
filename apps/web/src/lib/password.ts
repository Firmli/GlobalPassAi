/** Same rules the API enforces (packages/core/src/password.ts). Keep the two in step. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 32;

export const PASSWORD_RULES: readonly { id: string; label: string; test: (v: string) => boolean }[] = [
  { id: 'length', label: `${PASSWORD_MIN} to ${PASSWORD_MAX} characters`, test: (v) => v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX },
  { id: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'One number', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'One special character, for example ! @ # $ %', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
  { id: 'space', label: 'No spaces', test: (v) => !/\s/.test(v) },
];

export const passwordOk = (v: string): boolean => PASSWORD_RULES.every((r) => r.test(v));
