'use client';

import { useEffect, useRef, useState } from 'react';
import { call, RequestError } from '@/lib/client';
import { ErrorNote } from './actions';
import { Select } from './select';

export interface PointsInputDef {
  key: string; label: string; help?: string; group: string; default: string;
  options: { value: string; label: string }[];
  showIf?: { key: string; in: string[] };
}
export interface PointsResultView {
  total: number; max: number | null; passMark: number | null; passes: boolean | null;
  lines: { key: string; label: string; choice: string; points: number }[]; notes: string[];
}

interface Props {
  system: string;
  inputs: PointsInputDef[];
  initial: Record<string, string>;
  result: PointsResultView;
  /** The student the score is saved for. Null for a student, who saves their own. */
  studentId: string | null;
  /** A student, or staff who chose a student. */
  canSave: boolean;
  savedAt: string | null;
}

/** Answers on the left, the score and its breakdown on the right. The score is worked out on the server as the answers change. */
export function PointsCalculator({ system, inputs, initial, result: first, studentId, canSave, savedAt }: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>(initial);
  const [result, setResult] = useState<PointsResultView>(first);
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(savedAt);
  const [dirty, setDirty] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!dirty) return;
    const mine = ++seq.current;
    const t = setTimeout(() => {
      call<PointsResultView>('POST', `/points/${system}/calculate`, { answers })
        .then((r) => { if (mine === seq.current) setResult(r); })
        .catch(() => undefined);
    }, 200);
    return () => clearTimeout(t);
  }, [answers, dirty, system]);

  const visible = inputs.filter((i) => !i.showIf || i.showIf.in.includes(answers[i.showIf.key] ?? ''));
  const groups = [...new Set(visible.map((i) => i.group))];
  const set = (key: string, value: string): void => { setAnswers((a) => ({ ...a, [key]: value })); setDirty(true); setSaved(null); setError(null); };

  async function save(): Promise<void> {
    setBusy(true); setError(null);
    try {
      const r = await call<PointsResultView>('PUT', `/points/${system}`, { answers, ...(studentId ? { studentId } : {}) });
      setResult(r); setSaved(new Date().toISOString()); setDirty(false);
    } catch (err) {
      setError(err instanceof RequestError ? err : new RequestError(0, 'Something went wrong. Try again.'));
    } finally { setBusy(false); }
  }

  const verdict = result.passes === null ? null : result.passes ? 'ok' : 'warn';
  return (
    <div className="pcalc">
      <div className="card pc-form">
        {groups.map((g) => (
          <fieldset key={g} className="pc-group">
            <legend>{g}</legend>
            {visible.filter((i) => i.group === g).map((i) => (
              <label key={i.key} className="pc-row" htmlFor={`pc-${i.key}`}>
                <span>{i.label}{i.help ? <small className="muted">{i.help}</small> : null}</span>
                <Select id={`pc-${i.key}`} value={answers[i.key] ?? i.default} options={i.options} onChange={(v) => set(i.key, v)} />
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <aside className="card pc-result" aria-live="polite">
        <p className="muted" style={{ margin: 0 }}>Your score</p>
        <p className="pc-total"><strong>{result.total}</strong>{result.max ? <span> / {result.max}</span> : null}</p>
        {result.passMark !== null ? (
          <p><span className={`tag ${verdict ?? ''}`}>{result.passes ? `Meets the pass mark of ${result.passMark}` : `${Math.max(0, result.passMark - result.total)} below the pass mark of ${result.passMark}`}</span></p>
        ) : null}
        <table className="pc-lines">
          <tbody>
            {result.lines.filter((l) => l.points !== 0).map((l) => (
              <tr key={l.key + l.label}><td>{l.label}{l.choice ? <small className="muted"> {l.choice}</small> : null}</td><td>{l.points > 0 ? `+${l.points}` : l.points}</td></tr>
            ))}
          </tbody>
        </table>
        {result.notes.map((n) => <p key={n} className="muted pc-note">{n}</p>)}
        {error ? <ErrorNote error={error} /> : null}
        {canSave ? (
          <>
            <button type="button" className="btn" disabled={busy || (!dirty && !!saved)} onClick={() => void save()}>{busy ? 'Saving…' : saved && !dirty ? 'Saved' : 'Save this score'}</button>
            {saved && !dirty ? <small className="muted">Saved on {new Date(saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small> : null}
          </>
        ) : <small className="muted">Choose a student above to save a score.</small>}
      </aside>
    </div>
  );
}
