'use client';

import Link from 'next/link';
import { Select } from './select';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { call, RequestError } from '@/lib/client';
import type { FormField, FormView, LawyerInfo } from '@/lib/types';
import { ErrorNote } from './actions';
import { Icon } from './icons';

const formHref = (caseId: string, code: string): string => `/cases/${caseId}/forms/${encodeURIComponent(code)}`;

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];
/** Numbering convention per country: (section index, field index in section, running field number) -> [section badge, field number]. */
const NUMBERING: Record<string, (i: number, j: number, n: number) => [string, string]> = {
  CA: (i, j) => [`${i + 1}`, `${j + 1}`],
  US: (i, j) => [`Part ${i + 1}.`, `${j + 1}.`],
  AU: (i, _j, n) => [`Part ${String.fromCharCode(65 + i)}`, `${n}`],
  GB: () => ['', ''],
  DE: (i, _j, n) => [ROMAN[i] ?? `${i + 1}`, `${n}`],
  AE: (i) => [`${i + 1}`, ''],
};

interface Props {
  caseId: string;
  form: FormView;
  canEdit: boolean;
  serviceName: string;
  countryName: string;
  /** Position of this form among the client's forms, for "Form 2 of 4". */
  position: number;
  total: number;
  /** Every other form of the client is already saved or skipped. */
  othersSaved: boolean;
  documentsMissing: number;
  consentSigned: boolean;
  lawyer: LawyerInfo | null;
}

/**
 * The client's entry copy of one application form, laid out in the form conventions of its country.
 * Save form stores the answers and marks the form as saved. Next form moves on. After the last form: Submit application.
 */
export function FormEditor({ caseId, form, canEdit, serviceName, countryName, position, total, othersSaved, documentsMissing, consentSigned, lawyer }: Props) {
  const router = useRouter();
  const initial = useMemo(() => Object.fromEntries(form.sections.flatMap((s) => s.fields.map((f) => [f.key, f.value]))), [form]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [stored, setStored] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [message, setMessage] = useState('');
  const [touched, setTouched] = useState(false);
  const [savedNow, setSavedNow] = useState(form.status.complete);
  const verifyRef = useRef<HTMLDialogElement>(null);

  const locked = form.locked;
  const editable = canEdit && !locked;
  const fields = form.sections.flatMap((s) => s.fields);
  /** A field can be required only while another answer is Yes (for example the national identity document). */
  const req = (f: FormField): boolean => (f.requiredIf ? values[f.requiredIf.key] === f.requiredIf.value : f.required);
  const required = fields.filter(req);
  /** A choice answer whose text is not one of the listed options (for example read from a document) shows as empty in the list, so it counts as unanswered. */
  const offList = (f: FormField): boolean => !!f.options && !!values[f.key]?.trim() && !f.options.includes(values[f.key]!);
  const outOfRange = (f: FormField): boolean => f.type === 'date' && !!values[f.key] && ((!!f.min && values[f.key]! < f.min) || (!!f.max && values[f.key]! > f.max));
  const missing = required.filter((f) => !values[f.key]?.trim() || offList(f) || outOfRange(f));
  const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== stored[k]));
  const dirty = Object.keys(changed).length > 0;
  const complete = savedNow && !dirty;
  const allSaved = complete && othersSaved;
  const ready = allSaved && documentsMissing === 0 && consentSigned;
  const number = NUMBERING[form.countryId] ?? NUMBERING.CA!;
  const set = (key: string, value: string): void => {
    setValues((v) => ({ ...v, [key]: value }));
    setMessage('');
  };

  /** Filled answers the client has not checked yet: read from documents or taken from the account. */
  const unchecked = fields.filter((f) => !!f.source && f.source !== 'client' && !f.confirmed && !!values[f.key]?.trim() && !offList(f) && values[f.key] === f.value);
  const filled = fields.filter((f) => !!values[f.key]?.trim() && !offList(f));
  /** Pressing Save form: any filled answer is shown for a last check before anything is stored. */
  function requestSave(): void {
    // Only a fully answered form is verified. With required answers missing, saving just reports what is missing.
    if (filled.length === 0 || missing.length > 0) {
      void save();
      return;
    }
    verifyRef.current?.showModal();
  }

  async function save(): Promise<void> {
    setError(null);
    setTouched(true);
    setBusy('save');
    try {
      if (dirty) {
        await call('PUT', `/cases/${caseId}/forms/${encodeURIComponent(form.code)}/answers`, { answers: changed });
        setStored(values);
      }
      if (missing.length) {
        // Answers are kept, but the form is not marked as saved until every required answer is there.
        setSavedNow(false);
        setMessage(`${missing.length} required answer${missing.length === 1 ? '' : 's'} missing, starting with "${missing[0]!.label}". The form is not saved yet.`);
        document.getElementById(`f-${missing[0]!.key}`)?.focus();
      } else {
        await call('POST', `/cases/${caseId}/forms/${encodeURIComponent(form.code)}/save`);
        setSavedNow(true);
        setMessage('');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err : new RequestError(0, 'Something went wrong. Try again.'));
    } finally {
      setBusy(null);
    }
  }

  async function submit(): Promise<void> {
    setError(null);
    setBusy('submit');
    try {
      await call('POST', `/cases/${caseId}/submit`);
      router.push(`/cases/${caseId}?tab=time`);
      router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err : new RequestError(0, 'Something went wrong. Try again.'));
      setBusy(null);
    }
  }

  /** From the verify dialog: closes it and puts the cursor in that answer's box, scrolled into view, so it can be corrected. */
  function editField(key: string) {
    verifyRef.current?.close();
    // After the dialog has closed and given focus back, or its focus return would win.
    requestAnimationFrame(() => {
      const el = document.getElementById(`f-${key}`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.focus({ preventScroll: true });
      // In a text box the cursor goes to the end of the answer, ready to type. Date boxes and lists have no text cursor.
      if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text')) el.setSelectionRange(el.value.length, el.value.length);
      // The whole field is marked for a moment, so the eye finds it after the scroll.
      const cell = el.closest('.pf');
      if (cell) {
        cell.classList.remove('pf-flash');
        void (cell as HTMLElement).offsetWidth; // restarts the animation when the same field is chosen twice
        cell.classList.add('pf-flash');
        window.setTimeout(() => cell.classList.remove('pf-flash'), 2600);
      }
    });
  }

  function box(f: FormField, num: string) {
    const id = `f-${f.key}`;
    const value = values[f.key] ?? '';
    const off = offList(f);
    const badDate = f.type === 'date' && !!value && ((!!f.min && value < f.min) || (!!f.max && value > f.max));
    const invalid = (touched && req(f) && (!value.trim() || off)) || badDate;
    if (f.type === 'check') {
      return (
        <label key={f.key} className="pf wide pcheck">
          <input id={id} type="checkbox" checked={value === 'Yes'} disabled={!editable} aria-invalid={invalid || undefined} onChange={(e) => set(f.key, e.target.checked ? 'Yes' : '')} />
          <span>{f.label} *</span>
        </label>
      );
    }
    const common = { id, name: f.key, value, disabled: !editable, 'aria-invalid': invalid || undefined, 'aria-required': req(f) || undefined };
    const fromDocument = !!f.source && f.source !== 'client' && !f.confirmed && value === f.value;
    const mark = badDate ? <em className="chk">{f.max && value > f.max ? 'This date is too late.' : 'This date is too early.'} Check the year.</em>
      : off ? <em className="chk">{`Read "${value}" from a document. Choose from the list.`}</em>
      : !value ? (req(f) ? (invalid ? <em className="chk">Required</em> : null) : <em>Optional</em>)
      : fromDocument ? <em className="chk">{f.source === 'account' ? 'Check, from your account' : 'Check, read from a document'}</em>
      : value === stored[f.key] ? <em className="ok">Confirmed</em> : null;
    return (
      <label key={f.key} className={`pf${f.type === 'area' ? ' wide' : ''}`} htmlFor={id}>
        <span className="pl">
          {num ? <i>{num}</i> : null}
          <span className="pt">{f.label}{req(f) ? ' *' : ''}</span>
        </span>
        {f.options ? (
          <Select id={id} name={f.key} value={value} disabled={!editable} aria-invalid={invalid || undefined} aria-required={req(f) || undefined} options={f.options} clearable placeholder="Choose" onChange={(v) => set(f.key, v)} />
        ) : f.type === 'area' ? (
          <textarea {...common} rows={2} maxLength={2000} onChange={(e) => set(f.key, e.target.value)} />
        ) : (
          <input {...common} type={f.type === 'date' ? 'date' : 'text'} min={f.min} max={f.max} maxLength={2000} autoComplete="off" onChange={(e) => set(f.key, e.target.value)} />
        )}
        {/* The note (Required, Optional, Check, Confirmed) always has its own line under the box. The label takes the spare height, so boxes line up across a row however long the labels are. */}
        {mark ?? <em className="none" aria-hidden="true" />}
      </label>
    );
  }

  let running = 0;
  const done = required.length - missing.length;
  const back = form.previous ? formHref(caseId, form.previous) : `/cases/${caseId}?tab=forms`;
  const repBox = (label: string, value: string) => (
    <label className="pf" key={label}>
      <span className="pl">{label}<em className="ok">From lawyer profile</em></span>
      <input value={value} disabled readOnly />
    </label>
  );
  const headline = !canEdit ? 'Read only' : locked ? 'Submitted' : complete ? 'Saved' : form.status.saved || savedNow ? 'Saved earlier, now changed' : 'Not saved yet';
  const detail = !canEdit ? 'Only the client, their agent or our staff can change this form.'
    : locked ? 'This form was submitted with the application and can no longer be changed.'
    : message || (complete ? (allSaved ? 'All forms are saved.' : `Form ${position} of ${total}. Go to the next form.`) : `Form ${position} of ${total}. Saving confirms your answers and submits this form to your application.`);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        requestSave();
      }}
    >
      <div className="noprint">
        <Link className="link" href={`/cases/${caseId}?tab=forms`}>
          <Icon name="back" size={16} /> All forms for this service
        </Link>
      </div>
      <article className={`sheet st-${form.countryId}`}>
        <header className="phead">
          <div>
            <p className="pcode">{form.code}</p>
            <h3>{form.title}</h3>
            <p className="muted">{form.authority}</p>
          </div>
          <div className="pmeta">
            <span className="tag">The Global Pass entry copy · not the official form</span>
            <span className={`noprint tag${complete ? ' ok' : ''}`}>{complete ? 'Complete' : `${done} of ${required.length} required answers`}</span>
            <span className="muted">{serviceName}</span>
          </div>
        </header>
        {form.sections.map((s, i) => {
          const badge = number(i, 0, 0)[0];
          return (
            <fieldset key={s.id} className="psec">
              <legend>{badge ? <b>{badge}</b> : null}<span>{s.title}</span></legend>
              <div className="pgrid">{s.fields.map((f, j) => box(f, f.type === 'check' ? '' : number(i, j, ++running)[1]))}</div>
            </fieldset>
          );
        })}
        {form.appointment ? (
          <fieldset className="psec">
            <legend>{number(form.sections.length, 0, 0)[0] ? <b>{number(form.sections.length, 0, 0)[0]}</b> : null}<span>Representative being appointed</span></legend>
            <div className="pgrid">
              {lawyer
                ? [repBox('Name', lawyer.name), repBox('Authorised as', lawyer.role), ...(lawyer.licenceNumber ? [repBox(lawyer.idLabel, lawyer.licenceNumber)] : []), repBox('Email', lawyer.email)]
                : <p className="muted">No lawyer is registered for {countryName} yet.</p>}
            </div>
          </fieldset>
        ) : null}
        <p className="pfoot">
          Fields marked * are required. Layout and section names follow the form conventions of {countryName}. This is a Global Pass entry copy: the wording and field list have not been verified against the current official edition.
          {form.officialUrl ? <> <a href={form.officialUrl} target="_blank" rel="noopener noreferrer">Official form ↗</a></> : null}
        </p>
      </article>

      <dialog ref={verifyRef} className="confirmdlg" aria-labelledby="verify-title">
        <div style={{ padding: 20, display: 'grid', gap: 12 }}>
          <h3 id="verify-title" style={{ margin: 0 }}>Please verify your answers</h3>
          <p className="muted" style={{ margin: 0 }}>
            {unchecked.length
              ? `${unchecked.length} answer${unchecked.length === 1 ? ' was' : 's were'} filled in for you from your documents or account. Check ${unchecked.length === 1 ? 'it' : 'them'} against the original. Saving confirms that every answer on this form is correct.`
              : 'Check that every answer on this form is correct. Saving confirms them.'}
          </p>
          <div style={{ maxHeight: '45vh', overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <tbody>
                {filled.map((f) => (
                  <tr key={f.key} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 10px', width: '45%' }}>{f.label}</td>
                    <td style={{ padding: '6px 10px', fontWeight: 600, wordBreak: 'break-word' }}>
                      {values[f.key]}
                      {unchecked.includes(f) ? <em className="chk" style={{ marginLeft: 8, fontWeight: 400 }}>Check</em> : null}
                    </td>
                    {editable ? (
                      <td style={{ padding: '6px 10px', width: 1, whiteSpace: 'nowrap' }}>
                        <button type="button" className="btn ghost sm" aria-label={`Edit ${f.label}`} onClick={() => editField(f.key)}>Edit</button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn ghost" onClick={() => verifyRef.current?.close()}>Go back and check</button>
            <button type="button" className="btn" onClick={() => { verifyRef.current?.close(); void save(); }}>Yes, these are correct. Save</button>
          </div>
        </div>
      </dialog>

      {error ? <div style={{ marginBottom: 12 }}><ErrorNote error={error} /></div> : null}

      <section className="savebar noprint" aria-live="polite">
        <div>
          <strong>{headline}</strong>
          <span className="muted">{detail}</span>
        </div>
        <div className="actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Link className="btn ghost" href={back}>
            <Icon name="back" size={16} /> {form.previous ? `Back: ${form.previous}` : 'Back: all forms'}
          </Link>
          {editable ? (
            <button type="submit" className={`btn${complete ? ' ghost' : ''}`} disabled={busy !== null || (complete && !dirty)}>
              {busy === 'save' ? 'Saving…' : complete ? 'Save changes' : 'Save form'}
            </button>
          ) : null}
          {form.next ? (
            <Link className={`btn${complete || !editable ? '' : ' ghost'}`} href={formHref(caseId, form.next)}>
              Next form: {form.next} <Icon name="arrow" size={16} />
            </Link>
          ) : editable && allSaved ? (
            ready ? (
              <button type="button" className="btn amber" disabled={busy !== null} onClick={() => void submit()}>
                {busy === 'submit' ? 'Submitting…' : 'Submit application'} <Icon name="arrow" size={16} />
              </button>
            ) : (
              <Link className="btn" href={`/cases/${caseId}?tab=${consentSigned ? 'docs' : 'forms'}${consentSigned ? '' : '#consent'}`}>
                {consentSigned ? 'Next: finish the documents' : 'Next: sign the consent'} <Icon name="arrow" size={16} />
              </Link>
            )
          ) : null}
        </div>
      </section>
    </form>
  );
}
