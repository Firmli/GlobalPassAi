'use client';

import { useRouter } from 'next/navigation';
import { Select } from './select';

/** Lets an agent choose which student an application is for. The choice travels in the address as ?student=. */
export function StudentPicker({ students, value, path, query }: { students: { id: string; name: string; email: string }[]; value: string; path: string; query: Record<string, string> }) {
  const router = useRouter();
  return (
    <label className="stupick">
      <span>Student</span>
      <Select value={value} aria-label="Student this application is for" options={students.map((s) => ({ value: s.id, label: `${s.name} · ${s.email}` }))}
        onChange={(v) => router.replace(`${path}?${new URLSearchParams({ ...query, student: v }).toString()}`)} />
    </label>
  );
}
