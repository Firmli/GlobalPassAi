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
  improve: { key: string; label: string; to: string; toLabel: string; gain: number }[];
}

/** Scale of the score bar when a system has no fixed top score (Australia). */
const OPEN_SCALE = 140;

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
const RING = 2 * Math.PI * 52;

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
  const scale = result.max ?? OPEN_SCALE;
  const fraction = Math.max(0, Math.min(1, result.total / scale));
  const lines = result.lines.filter((l) => l.points !== 0);
  const topLine = Math.max(1, ...lines.map((l) => Math.abs(l.points)));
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
        <div className="pc-hero">
          <div className="pc-ring" role="img" aria-label={`Score ${result.total}${result.max ? ` out of ${result.max}` : ''}`}>
            <svg viewBox="0 0 120 120" width="132" height="132" aria-hidden="true">
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" strokeWidth="11" />
              <circle cx="60" cy="60" r="52" fill="none" stroke={result.passes === false ? '#f59e0b' : '#16a34a'} strokeWidth="11" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - fraction)} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dashoffset .35s ease' }} />
            </svg>
            <div><strong>{result.total}</strong>{result.max ? <span>of {result.max}</span> : <span>points</span>}</div>
          </div>
          <div className="pc-verdict">
            {result.passMark !== null ? (
              <>
                <span className={`tag ${verdict ?? ''}`}>{result.passes ? 'Meets the pass mark' : 'Below the pass mark'}</span>
                <p>{result.passes ? `${result.total - result.passMark} above the pass mark of ${result.passMark}.` : `${Math.max(0, result.passMark - result.total)} more points needed to reach ${result.passMark}.`}</p>
              </>
            ) : <><span className="tag">Ranked, no pass mark</span><p>Each round invites down to its own cut-off. Compare your score with the latest rounds.</p></>}
          </div>
        </div>
        <div className="pc-meter" aria-hidden="true">
          <i style={{ width: `${Math.round(fraction * 100)}%` }} className={result.passes === false ? 'warn' : ''} />
          {result.passMark !== null ? <b style={{ left: `${Math.min(100, (result.passMark / scale) * 100)}%` }}><small>{result.passMark}</small></b> : null}
        </div>

        <h3 className="pc-h">Where the points come from</h3>
        <ul className="pc-lines">
          {lines.map((l) => (
            <li key={l.key + l.label}>
              <div><span>{l.label}{l.choice ? <small className="muted"> {l.choice}</small> : null}</span><b>{l.points > 0 ? `+${l.points}` : l.points}</b></div>
              <i style={{ width: `${Math.round((Math.abs(l.points) / topLine) * 100)}%` }} className={l.points < 0 ? 'neg' : ''} />
            </li>
          ))}
        </ul>

        {result.improve.length ? (
          <>
            <h3 className="pc-h">Ways to add points</h3>
            <ul className="pc-improve">
              {result.improve.map((i) => (
                <li key={i.key}>
                  <span><b>+{i.gain}</b> {i.label}<small className="muted">{i.toLabel}</small></span>
                  <button type="button" className="btn ghost" onClick={() => set(i.key, i.to)}>Try it</button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {result.notes.map((n) => <p key={n} className="muted pc-note">{n}</p>)}
        {error ? <ErrorNote error={error} /> : null}
        <div className="pc-actions">
          {canSave ? (
            <button type="button" className="btn" disabled={busy || (!dirty && !!saved)} onClick={() => void save()}>{busy ? 'Saving…' : saved && !dirty ? 'Saved' : 'Save this score'}</button>
          ) : <small className="muted">Choose a student above to save a score.</small>}
          <button type="button" className="btn ghost" disabled={!dirty} onClick={() => { setAnswers(initial); setDirty(false); setResult(first); }}>Reset</button>
        </div>
        {canSave && saved && !dirty ? <small className="muted">Saved on {new Date(saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small> : null}
      </aside>
    </div>
  );
}
