'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { NATIONALITIES } from '@/lib/nationalities';
import { DIAL_COUNTRIES, clampPhone, countryByCode, fullPhone, limitText, phoneError } from '@/lib/dial-codes';
import { Select } from '@/components/select';
import { DialPicker } from './dial-picker';
import { PASSWORD_MAX, PASSWORD_RULES, passwordOk } from '@/lib/password';

type Role = 'client' | 'lawyer' | 'agent';

/** Self-registration for a student, an agent or a lawyer. A student is signed in at once; agents and lawyers wait for approval. */
export function SignupForm({ role, agency }: { role: Role; agency: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [password, setPassword] = useState('');
  const [pwTouched, setPwTouched] = useState(false);
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nationality, setNationality] = useState('');
  // Read-only until focused: the browser cannot autofill the form on load, so every field starts empty.
  const [armed, setArmed] = useState<Record<string, boolean>>({});
  const arm = (id: string) => ({ readOnly: !armed[id], onFocus: () => setArmed((a) => (a[id] ? a : { ...a, [id]: true })) });
  const [confirm, setConfirm] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const matches = confirm === password;
  // Say so as soon as the second entry is as long as the first and still differs, or once the field is left.
  const confirmProblem = confirm === '' ? (confirmTouched ? 'Enter your password again.' : null) : matches ? null : confirmTouched || confirm.length >= password.length ? 'The passwords do not match.' : null;
  const [dialCode, setDialCode] = useState('IN');
  const [dialTouched, setDialTouched] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const country = countryByCode(dialCode);
  const dial = country.dial;
  const phoneProblem = phone.trim() === '' && role === 'lawyer' ? null : phoneError(country, phone);
  const phoneShown = phoneTouched ? phoneProblem : null;
  // The button stays off, and nothing is sent, until every field is filled and valid.
  const ready =
    (role !== 'agent' || company.trim().length >= 2) &&
    name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    (role === 'lawyer' ? phoneProblem === null : phone.trim() !== '' && phoneProblem === null) &&
    (role !== 'client' || nationality !== '') &&
    passwordOk(password) &&
    confirm !== '' &&
    matches;

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!ready) return;
    const d = new FormData(event.currentTarget);
    if (!passwordOk(password)) {
      setPwTouched(true);
      document.getElementById('password')?.focus();
      return;
    }
    if (!matches) {
      setConfirmTouched(true);
      document.getElementById('confirm')?.focus();
      return;
    }
    if (phoneProblem) {
      setPhoneTouched(true);
      document.getElementById('phone')?.focus();
      return;
    }
    setBusy(true);
    setError([]);
    try {
      const res = await fetch('/api/session/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant: agency, role, name: d.get('name'), email: d.get('email'), password: d.get('password'), phone: fullPhone(country, phone), nationality: d.get('nationality') || undefined, company: String(d.get('company') ?? '').trim() || undefined }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string | string[]; pending?: boolean };
      if (!res.ok) {
        setError([body.message ?? 'Registration failed. Try again.'].flat());
        setBusy(false);
      } else if (body.pending) {
        setPending(true);
      } else {
        window.location.assign('/dashboard'); // full load, so every server component sees the new session
      }
    } catch {
      setError(['The service is not reachable. Try again in a moment.']);
      setBusy(false);
    }
  }

  if (pending) {
    return (
      <div className="note ok" role="status" >
        {role === 'agent' ? 'Your agent account is created and waiting for approval. You can sign in once our team has approved it.' : 'Your account is created and waiting for approval. You can sign in once our team has approved it and added your licence.'}
        <p style={{ marginTop: 10 }}><Link href="/login">Back to sign in</Link></p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit}>
      {role === 'agent' ? (
        <div className="field">
          <label htmlFor="company">Company name</label>
          <input id="company" name="company" type="text" required minLength={2} maxLength={160} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} {...arm('company')} />
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="name">{role === 'agent' ? 'Your full name' : 'Full name'}</label>
        <input id="name" name="name" type="text" required minLength={2} maxLength={160} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} {...arm('name')} />
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} {...arm('email')} />
      </div>
      <div className="field">
        <label htmlFor="phone">Mobile number</label>
        <div className="phonerow">
          <DialPicker value={dialCode} onChange={(c) => { setDialCode(c); setDialTouched(true); setPhone((p) => clampPhone(countryByCode(c), p)); }} />
          <input id="phone" name="phone" type="tel" inputMode="tel" required={role !== 'lawyer'} maxLength={country.max + 8} autoComplete="off" {...arm('phone')} placeholder="98765 43210" value={phone}
            onChange={(e) => setPhone(clampPhone(country, e.target.value))} onBlur={() => setPhoneTouched(true)}
            aria-invalid={phoneShown ? true : undefined} aria-describedby="phone-hint" />
        </div>
        <span className={phoneShown ? 'hint err' : 'hint'} id="phone-hint" role={phoneShown ? 'alert' : undefined}>{phoneShown ?? `${country.name}: ${limitText(country)} after +${dial}.`}</span>
      </div>
      {role === 'agent' ? null : (
        <div className="field">
          <label htmlFor="nationality">Nationality</label>
          <Select id="nationality" name="nationality" required={role === 'client'} value={nationality} aria-describedby="nat-hint" placeholder="Choose…" options={NATIONALITIES.map(([code, name]) => ({ value: code, label: name }))}
            onChange={(v) => { setNationality(v); if (!dialTouched && DIAL_COUNTRIES.some((c) => c.code === v)) setDialCode(v); }} />
          <span className="hint" id="nat-hint">As on your passport. Your checklists are set up for it.</span>
        </div>
      )}
      <div className="field">
        <label htmlFor="password">Password</label>
        <div className="pwrow">
          <input id="password" name="password" type={showPw ? 'text' : 'password'} required maxLength={PASSWORD_MAX} value={password} onChange={(e) => setPassword(e.target.value.slice(0, PASSWORD_MAX))} onBlur={() => setPwTouched(true)} aria-invalid={pwTouched && !passwordOk(password) ? true : undefined} autoComplete="off" data-lpignore="true" data-1p-ignore {...arm('password')} aria-describedby="pw-hint" />
          <button type="button" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? 'Hide' : 'Show'}</button>
        </div>
        <ul className="pwrules" id="pw-hint" aria-label="Password rules">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(password);
            return <li key={r.id} className={ok ? 'ok' : pwTouched ? 'bad' : undefined}><span aria-hidden="true">{ok ? '✓' : '○'}</span> {r.label}<span className="sr">{ok ? ' (met)' : ' (not met)'}</span></li>;
          })}
        </ul>
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirm password</label>
        <div className="pwrow">
          <input id="confirm" name="confirm" type={showConfirm ? 'text' : 'password'} required maxLength={PASSWORD_MAX} value={confirm} onChange={(e) => setConfirm(e.target.value.slice(0, PASSWORD_MAX))} onBlur={() => setConfirmTouched(true)} onPaste={(e) => e.preventDefault()} aria-invalid={confirmProblem ? true : undefined} aria-describedby="confirm-hint" autoComplete="off" data-lpignore="true" data-1p-ignore {...arm('confirm')} />
          <button type="button" onClick={() => setShowConfirm((v) => !v)} aria-pressed={showConfirm} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>{showConfirm ? 'Hide' : 'Show'}</button>
        </div>
        <span className={confirmProblem ? 'hint err' : matches && confirm ? 'hint okmsg' : 'hint'} id="confirm-hint" role={confirmProblem ? 'alert' : undefined}>{confirmProblem ?? (matches && confirm ? 'Passwords match.' : 'Type the same password again.')}</span>
      </div>
      {role === 'lawyer' ? <p className="hint">Our team approves lawyer accounts and adds your country and licence number before you can sign in.</p> : null}
      {role === 'agent' ? <p className="hint">Our team approves agent accounts before you can sign in. After that you can add your students and start their applications.</p> : null}
      {error.length ? (
        <div className="note error" role="alert">
          {error[0]}
          {error.length > 1 ? <ul>{error.slice(1).map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      ) : null}
      <button type="submit" className="btn amber" disabled={busy || !ready}>
        {busy ? 'Creating…' : role === 'lawyer' ? 'Register as a lawyer' : role === 'agent' ? 'Register as an agent' : 'Create my account'}
      </button>
    </form>
  );
}
