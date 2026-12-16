import { catalog } from './catalog';
import { NATIONALITIES } from './nationalities';
import type { AnswerMap, FormDefinition, FormField, FormSection, FormStatus, Service } from './types';

/** Key under which a case-specific answer is stored. Personal answers use the bare key. */
export const scopedKey = (caseId: string, key: string): string => `${caseId}:${key}`;
export const declarationKey = (code: string): string => `decl_${code}`;

const LANGUAGES = ['Arabic', 'Bengali', 'Bulgarian', 'Burmese', 'Cantonese', 'Croatian', 'Czech', 'Danish', 'Dutch', 'English', 'Farsi (Persian)', 'Filipino (Tagalog)', 'Finnish', 'French', 'German', 'Greek', 'Gujarati', 'Hausa', 'Hebrew', 'Hindi', 'Hungarian', 'Igbo', 'Indonesian', 'Italian', 'Japanese', 'Kannada', 'Khmer', 'Korean', 'Malay', 'Malayalam', 'Mandarin', 'Marathi', 'Nepali', 'Norwegian', 'Pashto', 'Polish', 'Portuguese', 'Punjabi', 'Romanian', 'Russian', 'Serbian', 'Sinhala', 'Slovak', 'Somali', 'Spanish', 'Swahili', 'Swedish', 'Tamil', 'Telugu', 'Thai', 'Turkish', 'Ukrainian', 'Urdu', 'Vietnamese', 'Yoruba', 'Other'];
const COUNTRY_CHOICES = 'sel:' + NATIONALITIES.map(([, name]) => name).join('|');
/** Fields that are a country or a language are a list to choose from, not free text. The names match the ones the account stores. */
const CHOICE_TYPES: Record<string, string> = { nationality: COUNTRY_CHOICES, passport_country: COUNTRY_CHOICES, residence_country: COUNTRY_CHOICES, natid_country: COUNTRY_CHOICES, native_lang: 'sel:' + LANGUAGES.join('|') };

/** Fields that are required only when another answer is "Yes". */
const DEPENDS: Record<string, { key: string; value: string }> = {
  natid_no: { key: 'natid_has', value: 'Yes' },
  natid_country: { key: 'natid_has', value: 'Yes' },
};

/** Whether a field must be answered now, given the current answers (`get` returns the answer for a key). */
export function isRequired(field: FormField, get: (key: string) => string | undefined): boolean {
  return field.requiredIf ? get(field.requiredIf.key) === field.requiredIf.value : field.required;
}

/**
 * Resolves the entry version of a form for one service: its sections, in the order the country uses,
 * with duplicate questions removed and a declaration appended.
 */
export function formDefinition(code: string, service: Service): FormDefinition {
  const meta = catalog.forms[code];
  if (!meta) throw new Error(`Unknown form: ${code}`);
  if (meta.filledBy !== 'client') return { code, filledBy: meta.filledBy, sections: [], fields: [] };

  const seen = new Set<string>();
  const ids = [...new Set(meta.sections.map((id) => (id === 'PURPOSE' ? catalog.purpose[service.base] : id)).filter((id): id is string => !!id))];
  const sections: FormSection[] = [];
  for (const id of ids) {
    const sec = catalog.sections[id];
    if (!sec) continue;
    const fields: FormField[] = sec.fields.filter((f) => !seen.has(f.key) && seen.add(f.key)).map((f) => ({ ...f, ...(f.type === 'text' && CHOICE_TYPES[f.key] ? { type: CHOICE_TYPES[f.key] as FormField['type'] } : {}), ...(DEPENDS[f.key] ? { requiredIf: DEPENDS[f.key] } : {}), scoped: sec.scoped }));
    if (fields.length) sections.push({ id, title: catalog.titles[service.countryId]?.[id] ?? sec.title, fields });
  }
  sections.push({
    id: 'declaration',
    title: catalog.declarationTitle[service.countryId] ?? 'Declaration',
    fields: [{ key: declarationKey(code), label: 'I declare that the answers on this form are true and complete', type: 'check', required: true, scoped: true }],
  });
  return { code, filledBy: 'client', sections, fields: sections.flatMap((s) => s.fields) };
}

/** Forms of a service that the client fills in the portal. */
export const clientForms = (service: Service): string[] => service.forms.filter((c) => catalog.forms[c]?.filledBy === 'client');

/** Looks an answer up: the case-specific value wins over the personal one. */
export function answerFor(field: FormField, caseId: string, answers: AnswerMap) {
  return (field.scoped ? answers[scopedKey(caseId, field.key)] : undefined) ?? answers[field.key];
}

/** A form counts as complete only when every required answer is confirmed and the form has been saved. */
export function formStatus(def: FormDefinition, caseId: string, answers: AnswerMap, flags: { saved: boolean; skipped: boolean }): FormStatus {
  const need = def.fields.filter((f) => isRequired(f, (k) => { const dep = def.fields.find((x) => x.key === k); return dep ? answerFor(dep, caseId, answers)?.value : undefined; }));
  let done = 0;
  let toCheck = 0;
  for (const f of need) {
    const a = answerFor(f, caseId, answers);
    if (a?.value && a.confirmed) done += 1;
    else if (a?.value) toCheck += 1;
  }
  const filled = done === need.length;
  return {
    need: need.length, done, toCheck, filled, saved: flags.saved, skipped: flags.skipped,
    complete: def.filledBy !== 'client' || flags.skipped || (filled && flags.saved),
  };
}

const YES_NO = ['No', 'Yes'];
/** Dates that describe something that has already happened. They cannot be in the future. */
const PAST_DATES = new Set(['dob', 'passport_issue', 'marriage_date', 'rel_start', 'emp_since', 'pr_since', 'decision_date', 'child_dob', 'father_dob', 'mother_dob']);
const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

/** The earliest and latest date a date field accepts, as YYYY-MM-DD. */
export function dateBounds(key: string, now: Date = new Date()): { min: string; max: string } {
  const future = new Date(now); future.setFullYear(future.getFullYear() + 30);
  const old = new Date(now); old.setFullYear(old.getFullYear() - 120);
  return { min: key.endsWith('dob') || key === 'dob' ? isoDay(old) : '1900-01-01', max: PAST_DATES.has(key) ? isoDay(now) : isoDay(future) };
}

/** Allowed values of a choice field, or null for free text. */
export function optionsOf(field: FormField): string[] | null {
  if (field.type === 'yn') return YES_NO;
  if (field.type === 'check') return ['Yes'];
  if (field.type.startsWith('sel:')) return field.type.slice(4).split('|');
  return null;
}

/** Validates one submitted value against its field. Returns an error message or null. */
export function validateAnswer(field: FormField, value: string): string | null {
  if (value === '') return null; // clearing an answer is always allowed
  if (value.length > 2000) return `${field.label}: too long`;
  const options = optionsOf(field);
  if (options && !options.includes(value)) return `${field.label}: must be one of ${options.join(', ')}`;
  if (field.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) return `${field.label}: use the format YYYY-MM-DD`;
    const { min, max } = dateBounds(field.key);
    if (value < min) return `${field.label}: the date cannot be before ${min}`;
    if (value > max) return `${field.label}: the date cannot be after ${max}`;
  }
  return null;
}
