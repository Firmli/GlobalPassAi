import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api, apiOptional } from '@/lib/api';
import { ActionButton } from '@/components/actions';
import { Flag } from '@/components/icons';
import { AddRound } from '@/components/round-admin';
import { StudentPicker } from '@/components/student-picker';
import { formatDate } from '@/components/ui';
import type { Me, UserRow } from '@/lib/types';

export const metadata: Metadata = { title: 'Points statistics' };

interface Round { id: string; system: string; visa: string | null; date: string; minScore: number; maxScore: number | null; invited: number | null; note: string | null; demo: boolean }
interface Stats { count: number; average: number | null; highest: number | null; aboveMark: number | null }
interface Sys { id: string; countryId: string; name: string; max: number | null; passMark: number | null; passNote: string; latest: Round | null; rounds: Round[]; score: { score: number; passes: boolean | null; updatedAt: string } | null; stats: Stats | null }
interface Overview { systems: Sys[]; students: { id: string; name: string; email: string; scores: Record<string, number> }[]; hasDemo: boolean }

const SHORT: Record<string, [string, string]> = { AU: ['Australia', 'skilled visas 189, 190 and 491'], CA: ['Canada', 'Express Entry (CRS)'], GB: ['United Kingdom', 'Skilled Worker'], DE: ['Germany', 'Opportunity Card (Chancenkarte)'] };

/** Pass marks, recent invitation rounds and how a score compares. Staff and agents also see their students' scores. */
export default async function PointsStatsPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const [sp, me] = await Promise.all([searchParams, api<Me>('/auth/me')]);
  const role = me.user.role;
  if (role === 'lawyer') redirect('/dashboard');
  const isClient = role === 'client';
  const admin = role === 'admin' || role === 'superadmin';
  const student = isClient ? '' : /^[0-9a-f-]{36}$/i.test(sp.student ?? '') ? sp.student! : '';
  const data = await api<Overview>(`/points/overview${student ? `?studentId=${student}` : ''}`);
  const students = isClient ? [] : ((await apiOptional<UserRow[]>(role === 'agent' ? '/agent/students' : '/users?role=client')) ?? []).filter((u) => u.status === 'active');
  const showScore = isClient || !!student;
  const range = (r: Round): string => (r.maxScore ? `${r.minScore}–${r.maxScore}` : String(r.minScore));
  return (
    <>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h1>Points statistics</h1>
          <p className="muted">Pass marks, recent invitation rounds and how {showScore ? 'your' : 'a'} score compares.</p>
        </div>
        <Link className="btn" href={`/points${student ? `?student=${student}` : ''}`}>{isClient ? 'Check my points' : 'Open the calculator'}</Link>
      </header>
      {data.hasDemo ? <p className="tag warn" style={{ alignSelf: 'flex-start' }}>Demo data loaded. The rounds below are samples{admin ? ', replace them with the official figures' : ''}.</p> : null}
      {!isClient ? <StudentPicker students={students} value={student} path="/points/stats" query={{}} /> : null}
      <div className="pc-cards">
        {data.systems.map((s) => (
          <section key={s.id} className="card pc-card">
            <h2><Flag id={s.countryId} /> {SHORT[s.id]?.[0]}</h2>
            <p className="muted" style={{ margin: 0 }}>{SHORT[s.id]?.[1]}</p>
            <dl>
              <div><dt>Pass mark</dt><dd>{s.passMark ?? 'None: ranked'}</dd></div>
              <div><dt>Latest round</dt><dd>{s.latest ? <>{range(s.latest)} · {formatDate(s.latest.date)}</> : '—'}</dd></div>
              {showScore ? (
                <div><dt>{isClient ? 'Your score' : 'Score'}</dt><dd>{s.score
                  ? <><strong>{s.score.score}</strong> {s.score.passes === null ? null : <span className={`tag ${s.score.passes ? 'ok' : 'warn'}`}>{s.score.passes ? 'Meets pass mark' : 'Below pass mark'}</span>}</>
                  : <Link className="link" href={`/points?system=${s.id}${student ? `&student=${student}` : ''}`}>Check it</Link>}</dd></div>
              ) : null}
              {s.stats ? <div><dt>Students scored</dt><dd>{s.stats.count}{s.stats.average !== null ? ` · average ${s.stats.average}` : ''}{s.stats.aboveMark !== null && s.stats.count ? ` · ${s.stats.aboveMark} at the pass mark` : ''}</dd></div> : null}
            </dl>
          </section>
        ))}
      </div>

      {!isClient && !student ? (
        <section className="card" style={{ overflowX: 'auto' }}>
          <h2 style={{ margin: 0 }}>Scores of your students</h2>
          {data.students.length ? (
            <table className="dtable" style={{ minWidth: 560 }}>
              <thead><tr><th scope="col">Student</th>{data.systems.map((s) => <th key={s.id} scope="col">{SHORT[s.id]?.[0]}</th>)}</tr></thead>
              <tbody>
                {data.students.map((st) => (
                  <tr key={st.id}>
                    <td><Link className="link" href={`/points/stats?student=${st.id}`}>{st.name}</Link></td>
                    {data.systems.map((s) => {
                      const v = st.scores[s.id];
                      return <td key={s.id}>{v === undefined ? <span className="muted">Not scored</span> : <strong className={s.passMark !== null && v < s.passMark ? 'muted' : ''}>{v}</strong>}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No students yet.</p>}
        </section>
      ) : null}

      {data.systems.filter((s) => s.rounds.length).map((s) => (
        <section key={s.id} className="card" style={{ overflowX: 'auto' }}>
          <h2 style={{ margin: 0 }}>{SHORT[s.id]?.[0]}: recent rounds</h2>
          <table className="dtable" style={{ minWidth: 520 }}>
            <thead><tr><th scope="col">Date</th>{s.id === 'AU' ? <th scope="col">Visa</th> : null}<th scope="col">Score</th><th scope="col">Invitations</th><th scope="col">Note</th>{admin ? <th scope="col"><span className="sr-only">Remove</span></th> : null}</tr></thead>
            <tbody>
              {s.rounds.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.date)}</td>
                  {s.id === 'AU' ? <td>{r.visa ?? '—'}</td> : null}
                  <td><strong>{range(r)}</strong></td>
                  <td>{r.invited ?? '—'}</td>
                  <td className="muted">{r.demo ? <span className="tag warn">Demo</span> : r.note}</td>
                  {admin ? <td><ActionButton method="DELETE" path={`/points/rounds/${r.id}`} label="Remove" confirm="Remove this round?" small /></td> : null}
                </tr>
              ))}
            </tbody>
          </table>
          <small className="muted">{s.passNote}</small>
        </section>
      ))}
      {admin ? <AddRound systems={data.systems.map((s) => ({ id: s.id, name: SHORT[s.id]?.[0] ?? s.id }))} /> : null}
    </>
  );
}
