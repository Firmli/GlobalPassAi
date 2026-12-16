'use client';

import { createPortal } from 'react-dom';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

export interface Option { value: string; label: string }

interface Props {
  id?: string;
  name?: string;
  /** Controlled value. Leave out to let the box keep its own, starting from defaultValue. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: readonly (string | Option)[];
  /** Shown while nothing is chosen. A blank entry is not added to the list. */
  placeholder?: string;
  /** Lets the person clear the choice again (adds a blank first entry named after the placeholder). */
  clearable?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  /** Lists longer than this get a search box. */
  searchAbove?: number;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
}

const norm = (o: string | Option): Option => (typeof o === 'string' ? { value: o, label: o } : o);

/**
 * The drop-down used everywhere in place of the browser's own: opens right under the field, long lists can be searched,
 * and it works with the keyboard. It still submits through a form by its name and still blocks a form when required and empty.
 */
export function Select({ id, name, value, defaultValue = '', onChange, options, placeholder = 'Choose', clearable, required, disabled, className, searchAbove = 7, ...aria }: Props) {
  const auto = useId();
  const btnId = id ?? auto;
  const listId = `${btnId}-list`;
  const [own, setOwn] = useState(defaultValue);
  const current = value ?? own;
  const all = useMemo(() => options.map(norm), [options]);
  const items = useMemo(() => (clearable ? [{ value: '', label: placeholder }, ...all] : all), [all, clearable, placeholder]);
  const searchable = all.length > searchAbove;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<CSSProperties>({});
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? items.filter((o) => o.label.toLowerCase().includes(needle)) : items;
  }, [items, q]);
  const label = all.find((o) => o.value === current)?.label;

  function place(): void {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 220 && above > below;
    const max = Math.max(160, Math.min(320, up ? above : below));
    setBox({ left: r.left, width: r.width, maxHeight: max, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  }

  useLayoutEffect(() => { if (open) place(); }, [open]);

  useEffect(() => {
    if (!open) return;
    (searchable ? search.current : pop.current)?.focus();
    const away = (e: PointerEvent): void => { if (!root.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) setOpen(false); };
    const scrolled = (e: Event): void => { if (!pop.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', scrolled, true);
    window.addEventListener('resize', place);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('scroll', scrolled, true); window.removeEventListener('resize', place); };
  }, [open, searchable]);

  useEffect(() => { setActive(Math.max(0, shown.findIndex((o) => o.value === current))); }, [q, open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, open, listId]);

  function pick(v: string): void {
    if (value === undefined) setOwn(v);
    onChange?.(v);
    setOpen(false);
    setQ('');
    button.current?.focus();
  }

  function onPopKey(e: React.KeyboardEvent): void {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); button.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = shown[active]; if (o) pick(o.value); }
    else if (e.key === 'Tab') setOpen(false);
  }

  return (
    <div className="selbox" ref={root}>
      <button
        ref={button} id={btnId} type="button" className={`selbox-btn${className ? ` ${className}` : ''}`} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} {...aria}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); } }}
      >
        <span className={label ? undefined : 'ph'}>{label ?? placeholder}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {/* Carries the value in a form and stops a form with a required, empty choice. */}
      <input className="selbox-value" name={name} value={current} required={required} disabled={disabled} tabIndex={-1} aria-hidden="true" onChange={() => undefined} />
      {open ? createPortal(
        <div className="selbox-pop" style={box} ref={pop} tabIndex={-1} onKeyDown={onPopKey}>
          {searchable ? <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search the list" aria-controls={listId} autoComplete="off" /> : null}
          <ul id={listId} role="listbox" aria-label={aria['aria-label'] ?? 'Choices'}>
            {shown.length ? shown.map((o, i) => (
              <li key={o.value || '__none'} id={`${listId}-${i}`} role="option" aria-selected={o.value === current} className={i === active ? 'on' : undefined}
                onPointerDown={(e) => { e.preventDefault(); pick(o.value); }} onMouseEnter={() => setActive(i)}>{o.label}</li>
            )) : <li className="none" aria-disabled="true">Nothing found</li>}
          </ul>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
