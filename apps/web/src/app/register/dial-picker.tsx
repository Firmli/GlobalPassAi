'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { DIAL_COUNTRIES } from '@/lib/dial-codes';

/** Compact country-code picker: shows "+91", opens a searchable list of countries. */
export function DialPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const listId = useId();
  const current = DIAL_COUNTRIES.find((c) => c.code === value) ?? DIAL_COUNTRIES[0]!;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^\+/, '');
    if (!needle) return DIAL_COUNTRIES;
    return DIAL_COUNTRIES.filter((c) => c.name.toLowerCase().includes(needle) || c.dial.startsWith(needle) || c.code.toLowerCase() === needle);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const away = (e: PointerEvent): void => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, listId]);

  function pick(code: string): void {
    onChange(code);
    setOpen(false);
    setQ('');
    root.current?.querySelector('button')?.focus();
  }

  function onKey(e: React.KeyboardEvent): void {
    if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); const c = shown[active]; if (c) pick(c.code); }
  }

  return (
    <div className="dial" ref={root}>
      <button type="button" className="dial-btn" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} aria-label={`Country code, ${current.name} plus ${current.dial}`}>
        <span>+{current.dial}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open ? (
        <div className="dial-pop" onKeyDown={onKey}>
          <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search country or code" aria-label="Search country or code" aria-controls={listId} autoComplete="off" />
          <ul id={listId} role="listbox" aria-label="Countries">
            {shown.length ? shown.map((c, i) => (
              <li key={c.code} id={`${listId}-${i}`} role="option" aria-selected={c.code === value} className={i === active ? 'on' : undefined} onPointerDown={(e) => { e.preventDefault(); pick(c.code); }} onMouseEnter={() => setActive(i)}>
                <span>{c.name}</span><span className="muted">+{c.dial}</span>
              </li>
            )) : <li className="none" aria-disabled="true">No country found</li>}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
