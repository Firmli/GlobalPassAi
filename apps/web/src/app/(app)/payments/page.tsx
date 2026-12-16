import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDate, formatDateTime, money } from '@/components/ui';
import type { Me, UserRow } from '@/lib/types';

export const metadata: Metadata = { title: 'Payment history' };

interface Payment {
  id: string; caseId: string; service: string; studentId: string; student: string; currency: string;
  government: number; processing: number; total: number; status: 'pending' | 'paid' | 'failed' | 'expired';
  via: string; note: string | null; paidAt: string | null; createdAt: string;
}
interface History { items: Payment[]; totals: Record<string, number>; paidCount: number }

const STATUS: Record<Payment['status'], [string, string]> = { paid: ['Paid', 'ok'], pending: ['Not completed', 'warn'], failed: ['Failed', 'bad'], expired: ['Not completed', 'warn'] };
const VIA: Record<string, string> = { mock: 'Test payment', stripe: 'Card', razorpay: 'Online', manual: 'Recorded by our team' };

/** Every payment on the applications of one student, or of all the agent's or company's students. */
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const [sp, me] = await Promise.all([searchParams, api<Me>('/auth/me')]);
  const role = me.user.role;
  if (role === 'lawyer') redirect('/dashboard');
  const isClient = role === 'client';
  const student = isClient ? '' : /^[0-9a-f-]{36}$/i.test(sp.student ?? '') ? sp.student! : '';
  const [history, students] = await Promise.all([
    api<History>(`/payments/history${student ? `?studentId=${student}` : ''}`),
    isClient ? Promise.resolve([] as UserRow[]) : role === 'agent' ? api<UserRow[]>('/agent/students') : Promise.resolve([] as UserRow[]),
  ]);
  const who = student ? history.items[0]?.student ?? students.find((s) => s.id === student)?.name ?? 'this student' : null;
  const totals = Object.entries(history.totals);
  return (
    <>
      <header>
        <h1>Payment history{who ? `: ${who}` : ''}</h1>
        <p className="muted">{isClient ? 'The fees you paid for your applications.' : who ? 'Fees paid for this student’s applications.' : 'Fees paid for every student’s applications.'}</p>
      </header>
      {!isClient && student ? <p><Link className="link" href="/payments">All students</Link></p> : null}
      <div className="stats">
        <div className="stat"><strong>{history.paidCount}</strong><span>Payments made</span></div>
        {totals.length ? totals.map(([cur, minor]) => <div className="stat" key={cur}><strong>{money(minor, cur)}</strong><span>Total paid</span></div>) : <div className="stat"><strong>—</strong><span>Total paid</span></div>}
      </div>
      {history.items.length ? (
        <section className="card" style={{ overflowX: 'auto' }}>
          <table className="dtable" style={{ minWidth: 640 }}>
            <thead>
              <tr><th scope="col">Date</th>{isClient ? null : <th scope="col">Student</th>}<th scope="col">Application</th><th scope="col">Government fee</th><th scope="col">Service fee</th><th scope="col">Total</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              {history.items.map((x) => (
                <tr key={x.id}>
                  <td title={formatDateTime(x.paidAt ?? x.createdAt)}>{formatDate(x.paidAt ?? x.createdAt)}</td>
                  {isClient ? null : <td><Link className="link" href={`/payments?student=${x.studentId}`}>{x.student}</Link></td>}
                  <td><Link className="link" href={`/cases/${x.caseId}`}>{x.service}</Link>{x.note ? <small className="muted"> · {x.note}</small> : null}</td>
                  <td>{money(x.government, x.currency)}</td>
                  <td>{money(x.processing, x.currency)}</td>
                  <td><strong>{money(x.total, x.currency)}</strong></td>
                  <td><span className={`tag ${STATUS[x.status][1]}`}>{STATUS[x.status][0]}</span><small className="muted"> {VIA[x.via] ?? x.via}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="card empty"><p className="muted">No payments yet. Fees are paid on the application once its documents, forms and consent are complete.</p></section>
      )}
    </>
  );
}
