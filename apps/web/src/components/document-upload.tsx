'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { call, RequestError } from '@/lib/client';
import { fileHref } from '@/lib/case';
import { Icon } from './icons';

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const TYPES = new Set(ACCEPT.split(','));
const MAX_MB = 15;

/** Sends one file for one checklist document. Returns the problem to show, or null when it worked. The server checks the real file type again. */
async function uploadDocument(caseId: string, docKey: string, file: File): Promise<string | null> {
  if (!TYPES.has(file.type)) return 'Use a PDF, JPEG, PNG or WebP file.';
  if (file.size > MAX_MB * 1024 * 1024) return `The file is larger than ${MAX_MB} MB.`;
  const body = new FormData();
  body.set('file', file);
  try {
    await call('PUT', `/cases/${caseId}/documents/${encodeURIComponent(docKey)}`, body);
    return null;
  } catch (err) {
    return err instanceof RequestError ? err.message : 'Upload failed. Try again.';
  }
}

/** Upload or replace one checklist document with the file picker. */
export function DocumentUpload({ caseId, docKey, name, has, small, label, quiet }: { caseId: string; docKey: string; name: string; has: boolean; small?: boolean; label?: string; quiet?: boolean }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPick(file: File | undefined): Promise<void> {
    if (!file) return;
    setBusy(true);
    const problem = await uploadDocument(caseId, docKey, file);
    setError(problem);
    if (!problem) router.refresh();
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <>
      <label className={`btn${small ? ' sm' : ''}${has || quiet ? ' ghost' : ''}`} aria-busy={busy}>
        <Icon name="upload" size={small ? 16 : 18} />
        {busy ? 'Uploading…' : (label ?? (has ? 'Replace' : 'Upload'))}
        <input ref={input} id={id} className="sr" type="file" accept={ACCEPT} disabled={busy} onChange={(e) => void onPick(e.target.files?.[0])} aria-label={`${has ? 'Replace' : 'Upload'} ${name}`} />
      </label>
      {error ? (
        <span className="tag bad" role="alert" style={{ maxWidth: 'none', whiteSpace: 'normal' }}>
          {error}
        </span>
      ) : null}
    </>
  );
}

/**
 * The student's final confirmation of one document. Opens a window with the file: Replace swaps it for another,
 * Confirm locks it. Once confirmed the row loses its Replace and Remove buttons.
 */
export function ConfirmDocument({ caseId, docKey, name, fileName, mime, version }: { caseId: string; docKey: string; name: string; fileName: string; mime: string; version: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'replace' | 'confirm' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const src = `${fileHref(caseId, docKey, true)}${'&'}v=${encodeURIComponent(version)}`;

  // A PDF is fetched and shown from a local blob: the file's own response forbids being framed, and its sandbox policy stops the PDF viewer.
  const [pdf, setPdf] = useState<string | null>(null);
  useEffect(() => {
    if (!open || mime !== 'application/pdf') return;
    let url: string | null = null;
    let live = true;
    setPdf(null);
    fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('failed')))).then((b) => {
      if (!live) return;
      url = URL.createObjectURL(new Blob([b], { type: 'application/pdf' }));
      setPdf(url);
    }).catch(() => { if (live) setError('The preview could not be loaded. You can still confirm, or use View to open the file.'); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [open, mime, src]);

  function show(): void { setError(null); setOpen(true); dialog.current?.showModal(); }
  function hide(): void { dialog.current?.close(); setOpen(false); }

  async function onPick(file: File | undefined): Promise<void> {
    if (!file) return;
    setBusy('replace');
    const problem = await uploadDocument(caseId, docKey, file);
    setError(problem);
    if (!problem) router.refresh();
    setBusy(null);
    if (input.current) input.current.value = '';
  }

  async function confirm(): Promise<void> {
    setBusy('confirm');
    setError(null);
    try {
      await call('POST', `/cases/${caseId}/documents/${encodeURIComponent(docKey)}/confirm`);
      hide();
      router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err.message : 'It was not saved. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <button type="button" className="btn sm" onClick={show} aria-haspopup="dialog">Confirm as final</button>
      <dialog ref={dialog} className="confirmdlg" aria-labelledby={`cd-${docKey}`} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dialog.current && !busy) hide(); }}>
        {open ? (
          <div className="confirmbox">
            <h2 id={`cd-${docKey}`}>Confirm {name}</h2>
            <p className="muted">This is the file that will be verified and submitted. After you confirm you cannot change it, unless it is rejected. Not right? Replace it first.</p>
            <div className="confirmview">
              {mime === 'application/pdf' ? (pdf ? <iframe src={pdf} title={fileName} /> : <p className="muted">Loading the preview…</p>) : <img src={src} alt={fileName} />}
            </div>
            <p className="docfile">{fileName}</p>
            {error ? <p className="tag bad" role="alert" style={{ maxWidth: 'none', whiteSpace: 'normal' }}>{error}</p> : null}
            <div className="confirmact">
              <label className="btn ghost" aria-busy={busy === 'replace'}>
                <Icon name="upload" size={18} />{busy === 'replace' ? 'Uploading…' : 'Replace'}
                <input ref={input} className="sr" type="file" accept={ACCEPT} disabled={!!busy} onChange={(e) => void onPick(e.target.files?.[0])} aria-label={`Replace ${name}`} />
              </label>
              <button type="button" className="btn amber" onClick={() => void confirm()} disabled={!!busy} aria-busy={busy === 'confirm'}>{busy === 'confirm' ? 'Confirming…' : 'Confirm'}</button>
              <button type="button" className="btn ghost" onClick={hide} disabled={!!busy}>Close</button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** One row of the checklist. When uploads are allowed, a file dropped anywhere on the row is uploaded to that document. */
export function DocumentRow({ caseId, docKey, enabled, className, children }: { caseId: string; docKey: string; enabled: boolean; className: string; children: ReactNode }) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasFile = (e: DragEvent): boolean => Array.from(e.dataTransfer.types).includes('Files');

  async function onDrop(e: DragEvent<HTMLDivElement>): Promise<void> {
    if (!enabled || !hasFile(e)) return;
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (!file || busy) return;
    setBusy(true);
    const problem = await uploadDocument(caseId, docKey, file);
    setError(problem);
    if (!problem) router.refresh();
    setBusy(false);
  }

  return (
    <div
      id={`doc-${docKey}`}
      className={`${className}${over ? ' drop' : ''}`}
      aria-busy={busy}
      onDragOver={(e) => { if (enabled && hasFile(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => void onDrop(e)}
    >
      {children}
      {busy ? <p className="docnote" role="status">Uploading…</p> : null}
      {error ? <p className="docnote bad" role="alert">{error}</p> : null}
    </div>
  );
}

/** Reloads the page every few seconds while a document is being read, so the result appears without a click. Stops by itself. */
export function ReadingWatch({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [active, router]);
  return null;
}

/** Reads an uploaded document again and fills the forms from it. */
export function ReadDocument({ caseId, docKey, name, label }: { caseId: string; docKey: string; name: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await call('POST', `/cases/${caseId}/documents/${encodeURIComponent(docKey)}/read`);
      router.refresh();
    } catch (err) {
      setError(err instanceof RequestError ? err.message : 'Reading failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn ghost sm" disabled={busy} aria-busy={busy} aria-label={`${label}: ${name}`} onClick={() => void run()}>{busy ? 'Reading…' : label}</button>
      {error ? <span className="tag bad" role="alert" style={{ maxWidth: 'none', whiteSpace: 'normal' }}>{error}</span> : null}
    </>
  );
}
