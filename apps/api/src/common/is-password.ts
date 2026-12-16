import { PASSWORD_MAX, PASSWORD_MIN, passwordProblems } from '@firmli/visa-core';
import { registerDecorator, type ValidationOptions } from 'class-validator';

/** A new password: 8 to 32 characters with an uppercase letter, a lowercase letter, a number and a special character, and no spaces. The rules live in @firmli/visa-core. */
export function IsNewPassword(options?: ValidationOptions): PropertyDecorator {
  return (object, propertyName) => registerDecorator({
    name: 'isNewPassword',
    target: object.constructor,
    propertyName: propertyName as string,
    options,
    validator: {
      validate: (value: unknown) => typeof value === 'string' && passwordProblems(value).length === 0,
      defaultMessage: (args) => {
        const problems = typeof args?.value === 'string' ? passwordProblems(args.value) : [];
        return problems.length ? `Password needs: ${problems.join('; ').toLowerCase()}.` : `Password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`;
      },
    },
  });
}
