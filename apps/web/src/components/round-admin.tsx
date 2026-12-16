'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, RequestError } from '@/lib/client';
import { ErrorNote } from './actions';
import { Select } from './select';

/** Admins add an invitation round to the statistics page. */
export function AddRound({ systems }: { systems: { id: string; name: string }[] }) {
  const router = useRouter();
  const [system, setSystem] = useState(systems[0]?.id ?? 'AU');
  const [visa, setVisa] = useState('189');
  const [date, setDate] = useState('');
  const [min, setMin] = useState('');
  const [invited, setInvited] = useState('');
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await call('POST', '/points/rounds', { system, ...(system === 'AU' ? { visa } : {}), roundDate: date, minScore: Number(min), ...(invited ? { invited: Number(invited) } : {}) });
      setMin(''); setInvited(''); router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err : new RequestError(0, 'Something went wrong. Try again.'));
    } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={(e) => void add(e)} noValidate>
      <h2 style={{ margin: 0 }}>Add a round</h2>
      <div className="pc-add">
        <label>Country<Select value={system} options={systems.map((s) => ({ value: s.id, label: s.name }))} onChange={setSystem} /></label>
        {system === 'AU' ? <label>Visa<Select value={visa} options={[{ value: '189', label: 'Subclass 189' }, { value: '190', label: 'Subclass 190' }, { value: '491', label: 'Subclass 491' }]} onChange={setVisa} /></label> : null}
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Lowest score invited<input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} /></label>
        <label>Invitations<input inputMode="numeric" value={invited} onChange={(e) => setInvited(e.target.value.replace(/\D/g, ''))} /></label>
        <button className="btn" disabled={busy || !date || !min}>{busy ? 'Adding…' : 'Add round'}</button>
      </div>
      {error ? <ErrorNote error={error} /> : null}
    </form>
  );
}

/** Admins add a recent update (rule change or result) for any country, with a link to the source. */
export function AddUpdate({ countries }: { countries: { id: string; name: string }[] }) {
  const router = useRouter();
  const [country, setCountry] = useState(countries[0]?.id ?? 'AU');
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [source, setSource] = useState('');
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await call('POST', '/points/updates', { countryId: country, ...(date ? { happenedOn: date } : {}), title: title.trim(), ...(detail.trim() ? { detail: detail.trim() } : {}), ...(source.trim() ? { sourceUrl: source.trim() } : {}) });
      setTitle(''); setDetail(''); setSource(''); setDate(''); router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err : new RequestError(0, 'Something went wrong. Try again.'));
    } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={(e) => void add(e)} noValidate>
      <h2 style={{ margin: 0 }}>Add an update</h2>
      <div className="pc-add">
        <label>Country<Select value={country} options={countries.map((c) => ({ value: c.id, label: c.name }))} onChange={setCountry} /></label>
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>What changed<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Details<input value={detail} maxLength={500} onChange={(e) => setDetail(e.target.value)} /></label>
        <label>Source link<input value={source} placeholder="https://" onChange={(e) => setSource(e.target.value)} /></label>
        <button className="btn" disabled={busy || !title.trim()}>{busy ? 'Adding…' : 'Add update'}</button>
      </div>
      {error ? <ErrorNote error={error} /> : null}
    </form>
  );
}
