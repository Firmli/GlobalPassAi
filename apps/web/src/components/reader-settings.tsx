'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { call, RequestError } from '@/lib/client';
import { Select } from './select';

export interface ReaderView {
  provider: 'off' | 'mock' | 'openai' | 'anthropic'; model: string;
  keys: { openai: { set: boolean; hint: string | null }; anthropic: { set: boolean; hint: string | null } };
  budget: { tokens: number } | null;
}

const PROVIDERS = [{ value: 'off', label: 'Off: answers are typed by hand' }, { value: 'openai', label: 'OpenAI' }, { value: 'anthropic', label: 'Anthropic (Claude)' }];
const RESULT: Record<string, [string, string]> = { ok: ['ok', 'Working'], off: ['warn', 'Off'], invalid_key: ['bad', 'Key not accepted'], no_credit: ['bad', 'No credit left'], rate_limited: ['warn', 'Busy'], error: ['bad', 'Problem'] };

/** The super admin changes the reader's provider, key, model and monthly budget here. Keys are never shown again after saving. */
export function ReaderSettings({ view }: { view: ReaderView }) {
  const router = useRouter();
  const [provider, setProvider] = useState(view.provider === 'mock' ? 'off' : view.provider);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<'save' | 'test' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [test, setTest] = useState<{ status: string; message: string } | null>(null);
  const keyField = provider === 'anthropic' ? 'anthropicKey' : 'openaiKey';
  const current = provider === 'anthropic' ? view.keys.anthropic : view.keys.openai;

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const d = new FormData(form);
    const key = String(d.get('key') ?? '').trim();
    const model = String(d.get('model') ?? '').trim();
    const budget = String(d.get('budget') ?? '').trim();
    setBusy('save'); setError(null); setSaved(false); setTest(null);
    try {
      await call('PUT', '/admin/reader', { provider, ...(key ? { [keyField]: key } : {}), ...(model ? { model } : {}), tokenBudget: budget ? Number(budget) : null });
      form.reset();
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err.message : 'It was not saved. Try again.');
    } finally { setBusy(null); }
  }

  async function check(): Promise<void> {
    setBusy('test'); setError(null); setTest(null);
    try { setTest(await call<{ status: string; message: string }>('POST', '/admin/reader/test')); }
    catch (err) { setError(err instanceof RequestError ? err.message : 'The check did not run. Try again.'); }
    finally { setBusy(null); }
  }

  return (
    <form className="stack" onSubmit={onSubmit} autoComplete="off">
      <div className="formgrid">
        <div className="field">
          <label htmlFor="rd-provider">Read documents with</label>
          <Select id="rd-provider" value={provider} onChange={(v) => setProvider(v as typeof provider)} options={PROVIDERS} />
        </div>
        {provider === 'off' ? null : (
          <>
            <div className="field">
              <label htmlFor="rd-key">{provider === 'anthropic' ? 'Anthropic API key' : 'OpenAI API key'}</label>
              <div className="pwrow">
                <input id="rd-key" name="key" type={showKey ? 'text' : 'password'} autoComplete="off" data-lpignore="true" data-1p-ignore spellCheck={false} maxLength={320}
                  placeholder={current.set ? `Saved ${current.hint ?? ''}. Type a new key to replace it.` : provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'} />
                <button type="button" onClick={() => setShowKey((v) => !v)} aria-pressed={showKey} aria-label={showKey ? 'Hide key' : 'Show key'}>{showKey ? 'Hide' : 'Show'}</button>
              </div>
              <span className="hint">{current.set ? `A key ending ${current.hint} is saved. Leave this empty to keep it.` : 'No key is saved yet.'} Keys are stored encrypted and never shown again.</span>
            </div>
            <div className="field">
              <label htmlFor="rd-model">Model (optional)</label>
              <input id="rd-model" name="model" type="text" maxLength={64} placeholder={view.model} autoComplete="off" />
              <span className="hint">Now: {view.model}. Leave empty to keep it.</span>
            </div>
          </>
        )}
        <div className="field">
          <label htmlFor="rd-budget">Monthly budget in tokens (optional)</label>
          <input id="rd-budget" name="budget" type="number" min={1} max={2000000000} inputMode="numeric" defaultValue={view.budget?.tokens ?? ''} placeholder="For example 5000000" />
          <span className="hint">Only used to show how many are left this month. It does not stop reading.</span>
        </div>
      </div>
      {error ? <div className="note error" role="alert">{error}</div> : null}
      {saved ? <div className="note ok" role="status">Saved. New reads use these settings straight away.</div> : null}
      {test ? <div className={`note ${test.status === 'ok' ? 'ok' : 'error'}`} role="status"><span className={`tag ${RESULT[test.status]?.[0] ?? ''}`}>{RESULT[test.status]?.[1] ?? test.status}</span> {test.message}</div> : null}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn" type="submit" disabled={!!busy} aria-busy={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
        <button className="btn ghost" type="button" onClick={() => void check()} disabled={!!busy || view.provider === 'off'} aria-busy={busy === 'test'}>{busy === 'test' ? 'Checking…' : 'Check the key and credit'}</button>
      </div>
    </form>
  );
}
