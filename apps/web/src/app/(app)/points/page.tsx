import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api, apiOptional } from '@/lib/api';
import { Flag } from '@/components/icons';
import { PointsCalculator, type PointsInputDef, type PointsResultView } from '@/components/points-calculator';
import { StudentPicker } from '@/components/student-picker';
import type { Me, UserRow } from '@/lib/types';

export const metadata: Metadata = { title: 'Points calculator' };

interface SystemInfo { id: string; countryId: string; name: string; max: number | null; passMark: number | null; passNote: string; inputs: PointsInputDef[] }
interface Saved { answers: Record<string, string>; result: PointsResultView; savedAt: string | null; saved: boolean }

/** Points calculator for the countries that rank skilled applicants by points. A score can be saved against a student. */
export default async function PointsPage({ searchParams }: { searchParams: Promise<{ system?: string; student?: string }> }) {
  const [sp, me] = await Promise.all([searchParams, api<Me>('/auth/me')]);
  const role = me.user.role;
  if (role === 'lawyer') redirect('/dashboard');
  const systems = await api<SystemInfo[]>('/points/systems');
  const current = systems.find((s) => s.id === sp.system) ?? systems[0]!;
  const isClient = role === 'client';
  const students = isClient ? [] : ((await apiOptional<UserRow[]>(role === 'agent' ? '/agent/students' : '/users?role=client')) ?? []).filter((u) => u.status === 'active');
  const student = isClient ? null : students.find((s) => s.id === sp.student)?.id ?? null;
  const saved = await api<Saved>(`/points/${current.id}${student ? `?studentId=${student}` : ''}`);
  const query = (id: string): string => `/points?system=${id}${student ? `&student=${student}` : ''}`;
  return (
    <>
      <header>
        <h1>Points calculator</h1>
        <p className="muted">Work out a score for the countries that invite skilled applicants by points. <Link className="link" href="/points/stats">Points statistics</Link></p>
      </header>
      <nav className="pc-tabs" aria-label="Country">
        {systems.map((s) => (
          <Link key={s.id} href={query(s.id)} className={s.id === current.id ? 'on' : ''} aria-current={s.id === current.id ? 'page' : undefined}>
            <Flag id={s.countryId} /> {s.name.split(',')[0]}
          </Link>
        ))}
      </nav>
      {!isClient ? <StudentPicker students={students} value={student ?? ''} path="/points" query={{ system: current.id }} /> : null}
      <p className="muted" style={{ margin: 0 }}>{current.name}. {current.passNote}</p>
      <PointsCalculator key={`${current.id}-${student ?? 'me'}`} system={current.id} inputs={current.inputs} initial={saved.answers} result={saved.result} studentId={student} canSave={isClient || !!student} savedAt={saved.savedAt} />
      <p className="muted pc-note">This is an estimate from the published scoring tables. The authority scores your real application, and the rules change.</p>
    </>
  );
}
