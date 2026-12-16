import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ReaderSettings, type ReaderView } from '@/components/reader-settings';
import { formatDateTime } from '@/components/ui';
import { api } from '@/lib/api';
import type { Me } from '@/lib/types';

export const metadata: Metadata = { title: 'Document reader' };

interface Usage extends ReaderView {
  month: { since: string; reads: number; failed: number; failures: Record<string, number>; inputTokens: number; outputTokens: number; tokens: number };
  budget: { tokens: number; used: number; left: number; percent: number } | null;
  recent: { at: string; doc: string; ok: boolean; kind: string | null; tokens: number }[];
}

const num = (n: number): string => n.toLocaleString('en-IN');
const PROVIDER: Record<string, string> = { off: 'Off', mock: 'Sample values (testing)', openai: 'OpenAI', anthropic: 'Anthropic (Claude)' };
const BILLING: Record<string, [string, string]> = {
  openai: ['https://platform.openai.com/settings/organization/billing/overview', 'OpenAI billing'],
  anthropic: ['https://console.anthropic.com/settings/billing', 'Anthropic billing'],
};
const KIND: Record<string, string> = { no_credit: 'No credit', bad_key: 'Key not accepted', unreadable: 'Could not read', error: 'Error' };

/** The super admin's page for the document reader: change the key, see what has been used and what is left. */
export default async function ReaderPage() {
  const me = await api<Me>('/auth/me');
  if (me.user.role !== 'superadmin') redirect('/dashboard');
  const v = await api<Usage>('/admin/reader');
  const bill = BILLING[v.provider];
  return (
    <>
      <header><h1>Document reader</h1><p className="muted">Reads the documents students upload and fills their application forms. Only the super admin sees this page.</p></header>

      <div className="stats">
        <div className="stat"><strong>{PROVIDER[v.provider]}</strong><span>Reading with</span><small>{v.provider === 'off' ? 'forms are typed by hand' : v.model}</small></div>
        <div className="stat"><strong>{num(v.month.reads)}</strong><span>Documents read</span><small>this month</small></div>
        <div className="stat"><strong>{num(v.month.tokens)}</strong><span>Tokens used</span><small>{num(v.month.inputTokens)} in, {num(v.month.outputTokens)} out</small></div>
        <div className="stat"><strong>{v.budget ? num(v.budget.left) : 'No budget set'}</strong><span>Tokens left</span><small>{v.budget ? `of ${num(v.budget.tokens)} this month` : 'set one below to see this'}</small></div>
      </div>

      {v.budget ? (
        <section className="card">
          <div className="row"><h2>This month&apos;s budget</h2><span className={`tag ${v.budget.percent >= 90 ? 'bad' : v.budget.percent >= 70 ? 'warn' : 'ok'}`}>{v.budget.percent}% used</span></div>
          <span className="track" aria-hidden="true"><i style={{ width: `${v.budget.percent}%` }} /></span>
          <p className="muted">{num(v.budget.used)} of {num(v.budget.tokens)} tokens used. {num(v.budget.left)} left until the 1st.</p>
        </section>
      ) : null}

      <section className="card">
        <h2>Money left on the account</h2>
        <p className="muted">OpenAI and Anthropic do not tell an API key how much money is left, so this app cannot show it. What it can show is what it has used itself (above), and whether the key and credit work: use <strong>Check the key and credit</strong> below.</p>
        {bill ? <p><a className="link" href={bill[0]} target="_blank" rel="noopener noreferrer">{bill[1]} ↗</a> shows the balance and lets you add credit.</p> : null}
        {v.month.failed ? (
          <p className="note error" role="status">{num(v.month.failed)} {v.month.failed === 1 ? 'read' : 'reads'} failed this month: {Object.entries(v.month.failures).map(([k, n]) => `${KIND[k] ?? k} ${n}`).join(', ')}.</p>
        ) : null}
      </section>

      <section className="card">
        <h2>Change the key</h2>
        <ReaderSettings view={v} />
      </section>

      {v.recent.length ? (
        <section className="card" style={{ overflowX: 'auto' }}>
          <h2>Latest reads</h2>
          <table className="dtable" style={{ minWidth: 480 }}>
            <thead><tr><th scope="col">When</th><th scope="col">Document</th><th scope="col">Result</th><th scope="col">Tokens</th></tr></thead>
            <tbody>
              {v.recent.map((r, i) => (
                <tr key={i}><td>{formatDateTime(r.at)}</td><td>{r.doc}</td><td><span className={`tag ${r.ok ? 'ok' : 'bad'}`}>{r.ok ? 'Read' : KIND[r.kind ?? 'error'] ?? 'Failed'}</span></td><td>{r.ok ? num(r.tokens) : '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}
