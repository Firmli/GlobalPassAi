'use client';

import { useEffect, useRef, useState } from 'react';
import { DialPicker } from '@/app/register/dial-picker';
import { clampPhone, countryByCode, fullPhone, limitText, phoneError } from '@/lib/dial-codes';
import { PASSWORD_MAX, PASSWORD_RULES, passwordOk } from '@/lib/password';

/** Mobile number with a country-code picker. A hidden input named `name` carries "+<code><digits>" so the form reads it like any other field. */
export function PhoneField({ id, name, required, hintId }: { id: string; name: string; required?: boolean; hintId?: string }) {
  const [dialCode, setDialCode] = useState('IN');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const country = countryByCode(dialCode);
  const dial = country.dial;
  const problem = phone.trim() === '' && !required ? null : phoneError(country, phone);
  const shown = touched ? problem : null;

  // The browser's own form check blocks the submit and points at this field.
  useEffect(() => { input.current?.setCustomValidity(problem ?? ''); }, [problem]);

  return (
    <>
      <div className="phonerow">
        <DialPicker value={dialCode} onChange={(c) => { setDialCode(c); setPhone((p) => clampPhone(countryByCode(c), p)); }} />
        <input ref={input} id={id} type="tel" inputMode="tel" required={required} maxLength={country.max + 8} autoComplete="off" placeholder="98765 43210" value={phone}
          onChange={(e) => setPhone(clampPhone(country, e.target.value))} onBlur={() => setTouched(true)}
          aria-invalid={shown ? true : undefined} aria-describedby={`${id}-msg${hintId ? ` ${hintId}` : ''}`} />
      </div>
      <input type="hidden" name={name} value={fullPhone(country, phone)} />
      <span className={shown ? 'hint err' : 'hint'} id={`${id}-msg`} role={shown ? 'alert' : undefined}>{shown ?? `${country.name}: ${limitText(country)} after +${dial}.`}</span>
    </>
  );
}

/** New password with the live rule checklist. */
export function PasswordField({ id, name, required, autoComplete }: { id: string; name: string; required?: boolean; autoComplete?: string }) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ok = passwordOk(value);
  const empty = value === '' && !required;
  useEffect(() => { input.current?.setCustomValidity(ok || empty ? '' : 'Choose a password that meets every rule below.'); }, [ok, empty]);

  return (
    <>
      <input ref={input} id={id} name={name} type="password" required={required} maxLength={PASSWORD_MAX} value={value} autoComplete={autoComplete ?? 'new-password'}
        onChange={(e) => setValue(e.target.value.slice(0, PASSWORD_MAX))} onBlur={() => setTouched(true)}
        aria-invalid={touched && !ok && !empty ? true : undefined} aria-describedby={`${id}-rules`} />
      <ul className="pwrules" id={`${id}-rules`} aria-label="Password rules">
        {PASSWORD_RULES.map((r) => {
          const met = r.test(value);
          return <li key={r.id} className={met ? 'ok' : touched ? 'bad' : undefined}><span aria-hidden="true">{met ? '✓' : '○'}</span> {r.label}<span className="sr">{met ? ' (met)' : ' (not met)'}</span></li>;
        })}
      </ul>
    </>
  );
}
