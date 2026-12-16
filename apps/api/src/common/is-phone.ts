import { canonicalPhone, phoneProblem } from '@firmli/visa-core';
import { registerDecorator, type ValidationOptions } from 'class-validator';

/** A mobile number with the country code, for example +91 98765 43210. The rules live in @firmli/visa-core. */
export function IsMobileNumber(options?: ValidationOptions): PropertyDecorator {
  return (object, propertyName) => registerDecorator({
    name: 'isMobileNumber',
    target: object.constructor,
    propertyName: propertyName as string,
    options,
    validator: {
      validate: (value: unknown) => typeof value === 'string' && phoneProblem(value) === null,
      defaultMessage: (args) => (typeof args?.value === 'string' ? phoneProblem(args.value) : null) ?? 'Enter a mobile number with the country code, for example +91 98765 43210.',
    },
  });
}

/** Stores a number as + country code + digits: "+91 98765 43210" becomes "+919876543210". */
export const normalizePhone = (value: string): string => canonicalPhone(value);
