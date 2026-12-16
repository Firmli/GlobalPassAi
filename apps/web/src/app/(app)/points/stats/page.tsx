import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api, apiOptional } from '@/lib/api';
import { ActionButton } from '@/components/actions';
import { Flag } from '@/components/icons';
import { Histogram, RoundsChart, ScoreBar } from '@/components/points-charts';
import { AddRound, AddUpdate } from '@/components/round-admin';
import { StudentPicker } from '@/components/student-picker';
import { formatDate } from '@/components/ui';
import { NO_POINTS } from '@/lib/points-info';
import type { Me, UserRow } from '@/lib/types';

export const metadata: Metadata = { title: 'Points statistics' };

interface Round { id: string; system: string; visa: string | null; date: string; minScore: number; maxScore: number | null; invited: number | null; note: string | null; demo: boolean }
interface Stats { count: number; average: number | null; highest: number | null; aboveMark: number | null }
interface Sys { id: string; countryId: string; name: string; max: number | null; passMark: number | null; passNote: string; latest: Round | null; rounds: Round[]; score: { score: number; passes: boolean | null; updatedAt: string } | null; stats: Stats | null }
interface Update { id: string; countryId: string; date: string | null; period: string | null; title: string; detail: string | null; sourceUrl: string | null }
interface Overview { updates: Update[]; systems: Sys[]; students: { id: string; name: string; email: string; scores: Record<string, number> }[]; hasDemo: boolean }

const SOURCE: Record<string, string> = {
  AU: 'https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/invitation-rounds',
  CA: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations.html',
  GB: 'https://www.gov.uk/skilled-worker-visa',
  DE: 'https://www.make-it-in-germany.com/en/visa-residence/types/opportunity-card',
};
const SHORT: Record<string, [string, string]> = {
  US: ['United States', 'work visas and green cards'],
  AE: ['United Arab Emirates', 'residence and Golden Visa'], AU: ['Australia', 'skilled visas 189, 190 and 491'], CA: ['Canada', 'Express Entry (CRS)'], GB: ['United Kingdom', 'Skilled Worker'], DE: ['Germany', 'Opportunity Card (Chancenkarte)'] };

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
  const SCALE: Record<string, number> = { AU: 140, CA: 1200, GB: 80, DE: 14 };
  const scored = data.systems.filter((s) => s.score);
  const best = scored.length ? scored.reduce((a, b) => (a.score!.passes && !b.score!.passes ? a : b.score!.passes && !a.score!.passes ? b : a)) : null;
  const studentsScored = new Set(data.students.filter((st) => Object.keys(st.scores).length).map((st) => st.id)).size;
  const everyScore = data.students.flatMap((st) => Object.entries(st.scores).map(([id, v]) => ({ id, v })));
  const latestRound = data.systems.map((s) => s.latest?.date).filter(Boolean).sort().at(-1);
  const range = (r: Round): string => (r.maxScore ? `${r.minScore}–${r.maxScore}` : String(r.minScore));
  return (
    <>
      <header className="pc-banner pc-banner-row">
        <div>
          <h1>Points statistics</h1>
          <p className="muted">Pass marks, recent invitation rounds and how {showScore ? 'your' : 'a'} score compares.</p>
        </div>
        <Link className="btn" href={`/points${student ? `?student=${student}` : ''}`}>{isClient ? 'Check my points' : 'Open the calculator'}</Link>
      </header>
      {!isClient ? <StudentPicker students={students} value={student} path="/points/stats" query={{}} /> : null}
      <div className="pc-kpis">
        {isClient || student ? (
          <>
            <div className="pc-kpi"><span>Countries checked</span><strong>{scored.length} of {data.systems.length}</strong><small>{scored.length ? 'Scores saved' : 'Nothing checked yet'}</small></div>
            <div className="pc-kpi"><span>Meets a pass mark</span><strong>{scored.filter((s) => s.score!.passes).length}</strong><small>of the countries with a fixed mark</small></div>
            <div className="pc-kpi"><span>Highest score</span><strong>{scored.length ? Math.max(...scored.map((s) => s.score!.score)) : '—'}</strong><small>{best ? SHORT[best.id]?.[0] : 'Check your points'}</small></div>
          </>
        ) : (
          <>
            <div className="pc-kpi"><span>Students scored</span><strong>{studentsScored}</strong><small>of {data.students.length} students</small></div>
            <div className="pc-kpi"><span>Scores saved</span><strong>{everyScore.length}</strong><small>across {data.systems.length} countries</small></div>
            <div className="pc-kpi"><span>At a pass mark</span><strong>{data.systems.reduce((n, s) => n + (s.stats?.aboveMark ?? 0), 0)}</strong><small>scores at or above the mark</small></div>
          </>
        )}
        <div className="pc-kpi"><span>Latest round</span><strong>{latestRound ? formatDate(latestRound) : '—'}</strong><small>{data.systems.reduce((n, s) => n + s.rounds.length, 0)} rounds listed</small></div>
      </div>
      <div className="pc-cards">
        {data.systems.map((s) => (
          <section key={s.id} className="card pc-card">
            <header className="pc-card-head">
              <Flag id={s.countryId} />
              <div><h2>{SHORT[s.id]?.[0]}</h2><p>{SHORT[s.id]?.[1]}</p></div>
            </header>
            <div className="pc-big"><strong>{s.passMark ?? '—'}</strong><span>{s.passMark !== null ? `pass mark${s.max ? ` of ${s.max}` : ''}` : 'ranked, no fixed mark'}</span></div>
            <dl>
              <div><dt>Latest round</dt><dd>{s.latest ? <>{range(s.latest)} <small>{formatDate(s.latest.date)}</small></> : <span className="muted">Not recorded</span>}</dd></div>
              {showScore ? (
                <div><dt>{isClient ? 'Your score' : 'Score'}</dt><dd>{s.score
                  ? <><strong>{s.score.score}</strong> {s.score.passes === null ? null : <span className={`tag ${s.score.passes ? 'ok' : 'warn'}`}>{s.score.passes ? 'Meets pass mark' : 'Below'}</span>}</>
                  : <Link className="link" href={`/points?system=${s.id}${student ? `&student=${student}` : ''}`}>Check it</Link>}</dd></div>
              ) : null}
              {showScore && s.score ? <ScoreBar score={s.score.score} max={SCALE[s.id] ?? 100} passMark={s.passMark} /> : null}
              {s.stats ? <div><dt>Students scored</dt><dd>{s.stats.count}{s.stats.average !== null ? <small> average {s.stats.average}</small> : null}</dd></div> : null}
            </dl>
            <a className="link pc-src" href={SOURCE[s.id]} target="_blank" rel="noopener noreferrer">Official source ↗</a>
          </section>
        ))}
        {NO_POINTS.map((c) => (
          <section key={c.id} className="card pc-card pc-none">
            <header className="pc-card-head">
              <Flag id={c.id} />
              <div><h2>{c.name}</h2><p>{c.summary}</p></div>
            </header>
            <ul>{c.how.map((h) => <li key={h}>{h}</li>)}</ul>
            {c.links.map((l) => <a key={l.href} className="link pc-src" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)}
          </section>
        ))}
      </div>

      {data.systems.every((s) => !s.rounds.length) ? (
        <section className="card pc-empty">
          <h2>No invitation rounds recorded yet</h2>
          <p className="muted">{admin ? 'Add rounds below from the official sources. Charts and tables then appear here.' : 'Rounds appear here once the company adds them from the official sources.'} The pass marks above are fixed by each country's rules.</p>
        </section>
      ) : null}
      <div className="pc-charts">
        {data.systems.filter((s) => s.rounds.length).map((s) => (
          <section key={s.id} className="card pc-chart">
            <h2><Flag id={s.countryId} /> {SHORT[s.id]?.[0]}: lowest invited score</h2>
            <RoundsChart rounds={s.rounds.filter((r) => s.id !== 'AU' || r.visa === (s.rounds[0]?.visa ?? r.visa)).map((r) => ({ date: r.date, minScore: r.minScore, demo: r.demo }))} passMark={s.passMark} title={`${SHORT[s.id]?.[0]} lowest invited score by round`} />
            <small className="muted">{s.id === 'AU' && s.rounds[0]?.visa ? `Subclass ${s.rounds[0].visa}. ` : ''}{s.passMark !== null ? 'The dashed line is the pass mark.' : s.id === 'CA' ? 'Each draw type has its own cut-off, see the table for the category.' : 'Each round sets its own cut-off.'}</small>
          </section>
        ))}
        {data.systems.filter((s) => !s.rounds.length && s.passMark !== null).map((s) => (
          <section key={`fixed-${s.id}`} className="card pc-chart pc-fixed">
            <h2><Flag id={s.countryId} /> {SHORT[s.id]?.[0]}: fixed pass mark</h2>
            <div className="pc-big"><strong>{s.passMark}</strong><span>points needed{s.max ? ` of ${s.max}` : ''}</span></div>
            <ScoreBar score={s.passMark!} max={s.max ?? 100} passMark={s.passMark} />
            <small className="muted">{SHORT[s.id]?.[0]} does not invite in rounds. Everyone who reaches the mark and meets the other rules can apply. {s.passNote}</small>
          </section>
        ))}
        {!isClient && !student ? data.systems.filter((s) => data.students.some((st) => st.scores[s.id] !== undefined)).map((s) => (
          <section key={`h-${s.id}`} className="card pc-chart">
            <h2><Flag id={s.countryId} /> {SHORT[s.id]?.[0]}: your students</h2>
            <Histogram values={data.students.map((st) => st.scores[s.id]).filter((v): v is number => v !== undefined)} passMark={s.passMark} max={SCALE[s.id] ?? 100} title={`Students by ${SHORT[s.id]?.[0]} score`} />
            <small className="muted">Number of students in each score band.</small>
          </section>
        )) : null}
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
                      return <td key={s.id} style={{ minWidth: 110 }}>{v === undefined ? <span className="muted">Not scored</span> : <><strong>{v}</strong><ScoreBar score={v} max={SCALE[s.id] ?? 100} passMark={s.passMark} /></>}</td>;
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
      <div className="pc-feeds">
        {['AU', 'CA', 'GB', 'DE', 'US', 'AE'].filter((id) => data.updates.some((u) => u.countryId === id)).map((id) => (
          <section key={`up-${id}`} className="card pc-feedcard">
            <h2><Flag id={id} /> {SHORT[id]?.[0]}: recent updates</h2>
            <ul className="pc-feed">
              {data.updates.filter((u) => u.countryId === id).map((u) => (
                <li key={u.id}>
                  <time className="pc-when">{u.date ? formatDate(u.date) : u.period ?? '—'}</time>
                  <div>
                    <strong>{u.title}</strong>
                    {u.detail ? <p>{u.detail}</p> : null}
                    <span className="pc-feed-links">
                      {u.sourceUrl ? <a className="link" href={u.sourceUrl} target="_blank" rel="noopener noreferrer">Source ↗</a> : null}
                      {admin ? <ActionButton method="DELETE" path={`/points/updates/${u.id}`} label="Remove" confirm="Remove this update?" small /> : null}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {admin ? <AddUpdate countries={['AU', 'CA', 'GB', 'DE', 'US', 'AE'].map((id) => ({ id, name: SHORT[id]?.[0] ?? id }))} /> : null}
      {admin ? <AddRound systems={data.systems.map((s) => ({ id: s.id, name: SHORT[s.id]?.[0] ?? s.id }))} /> : null}
    </>
  );
}
