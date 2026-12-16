/**
 * Points calculators for the countries that rank skilled applicants by points.
 * Australia: the general skilled migration points test (subclasses 189, 190 and 491).
 * Canada: the Comprehensive Ranking System (CRS) of Express Entry.
 * United Kingdom: the 70-point Skilled Worker test. Germany: the Opportunity Card (Chancenkarte) points.
 * The tables follow the published scoring grids. They are an estimate: the authority scores the real application.
 */

export type PointsSystemId = 'AU' | 'CA' | 'GB' | 'DE';

export interface PointsOption { value: string; label: string }
export interface PointsInput {
  key: string;
  label: string;
  help?: string;
  options: PointsOption[];
  default: string;
  /** Shown only while another input has one of these values. */
  showIf?: { key: string; in: string[] };
  group: string;
}
export interface PointsSystemInfo {
  id: PointsSystemId;
  countryId: string;
  name: string;
  /** Highest score the system can give, or null when it has no fixed top. */
  max: number | null;
  /** Lowest score that allows an application, or null when the authority sets a different cut-off every round. */
  passMark: number | null;
  passNote: string;
  inputs: PointsInput[];
}
export interface PointsLine { key: string; label: string; choice: string; points: number }
export interface PointsResult {
  system: PointsSystemId;
  total: number;
  max: number | null;
  passMark: number | null;
  /** Null when the system has no fixed pass mark. */
  passes: boolean | null;
  lines: PointsLine[];
  notes: string[];
  /** The single changes that would add the most points, best first. */
  improve: PointsImprovement[];
}
export interface PointsImprovement { key: string; label: string; to: string; toLabel: string; gain: number }
export type PointsAnswers = Record<string, string>;

const opt = (value: string, label: string): PointsOption => ({ value, label });
const yn = [opt('no', 'No'), opt('yes', 'Yes')];

// ---------------------------------------------------------------- Australia

const AU_INPUTS: PointsInput[] = [
  { key: 'visa', group: 'Visa', label: 'Visa you are scoring for', default: '189', options: [opt('189', 'Skilled Independent (189)'), opt('190', 'Skilled Nominated (190), state or territory nomination'), opt('491', 'Skilled Work Regional (491), nomination or eligible family sponsor')] },
  { key: 'age', group: 'You', label: 'Age when you are invited', default: '25-32', options: [opt('under18', 'Under 18'), opt('18-24', '18 to 24'), opt('25-32', '25 to 32'), opt('33-39', '33 to 39'), opt('40-44', '40 to 44'), opt('45+', '45 or older')] },
  { key: 'english', group: 'You', label: 'English language level', help: 'Competent is IELTS 6 in each part, proficient 7, superior 8 (or the equal in other approved tests).', default: 'competent', options: [opt('below', 'Below competent'), opt('competent', 'Competent'), opt('proficient', 'Proficient'), opt('superior', 'Superior')] },
  { key: 'workOverseas', group: 'Work', label: 'Skilled work outside Australia, in the last 10 years', default: '0', options: [opt('0', 'Under 3 years'), opt('3', '3 to 4 years'), opt('5', '5 to 7 years'), opt('8', '8 years or more')] },
  { key: 'workAu', group: 'Work', label: 'Skilled work in Australia, in the last 10 years', default: '0', options: [opt('0', 'Under 1 year'), opt('1', '1 to 2 years'), opt('3', '3 to 4 years'), opt('5', '5 to 7 years'), opt('8', '8 years or more')] },
  { key: 'education', group: 'Study', label: 'Highest qualification', default: 'bachelor', options: [opt('none', 'None that counts'), opt('other', 'Other qualification recognised by the assessing authority'), opt('diploma', 'Diploma or trade qualification (Australian, or equal)'), opt('bachelor', 'Bachelor degree or higher (Australian, or equal)'), opt('doctorate', 'Doctorate (Australian, or equal)')] },
  { key: 'ausStudy', group: 'Study', label: 'Australian study requirement met (2 years in Australia)', default: 'no', options: yn },
  { key: 'specialist', group: 'Study', label: 'Masters by research or doctorate in a STEM field from an Australian institution', default: 'no', options: yn },
  { key: 'regional', group: 'Study', label: 'Lived and studied in regional Australia', default: 'no', options: yn },
  { key: 'language', group: 'Other', label: 'Credentialled community language', default: 'no', options: yn },
  { key: 'profYear', group: 'Other', label: 'Professional year in Australia', default: 'no', options: yn },
  { key: 'partner', group: 'Partner', label: 'Partner', default: 'single', options: [opt('single', 'Single, or the partner is an Australian citizen or permanent resident'), opt('skilled', 'Partner meets age, English and skill requirements'), opt('english', 'Partner has competent English only'), opt('none', 'None of these')] },
];

function calcAU(a: PointsAnswers): PointsResult {
  const lines: PointsLine[] = [];
  const notes: string[] = [];
  const label = (key: string): string => AU_INPUTS.find((i) => i.key === key)!.options.find((o) => o.value === a[key])?.label ?? '';
  const add = (key: string, title: string, points: number): void => { lines.push({ key, label: title, choice: label(key), points }); };

  const ageTable: Record<string, number> = { '18-24': 25, '25-32': 30, '33-39': 25, '40-44': 15 };
  add('age', 'Age', ageTable[a.age ?? ''] ?? 0);
  if (a.age === 'under18' || a.age === '45+') notes.push('You must be under 45 when you are invited, and at least 18.');
  add('english', 'English', ({ proficient: 10, superior: 20 } as Record<string, number>)[a.english ?? ''] ?? 0);
  if (a.english === 'below') notes.push('Competent English is the minimum for this visa.');

  const over = ({ '3': 5, '5': 10, '8': 15 } as Record<string, number>)[a.workOverseas ?? ''] ?? 0;
  const inAu = ({ '1': 5, '3': 10, '5': 15, '8': 20 } as Record<string, number>)[a.workAu ?? ''] ?? 0;
  add('workOverseas', 'Skilled work outside Australia', over);
  add('workAu', 'Skilled work in Australia', inAu);
  if (over + inAu > 20) {
    const cut = over + inAu - 20;
    lines.push({ key: 'workCap', label: 'Work experience is capped at 20 points', choice: '', points: -cut });
  }

  add('education', 'Qualification', ({ doctorate: 20, bachelor: 15, diploma: 10, other: 10 } as Record<string, number>)[a.education ?? ''] ?? 0);
  if (a.ausStudy === 'yes') add('ausStudy', 'Australian study', 5);
  if (a.specialist === 'yes') add('specialist', 'Specialist education (STEM)', 10);
  if (a.regional === 'yes') add('regional', 'Regional study', 5);
  if (a.language === 'yes') add('language', 'Community language', 5);
  if (a.profYear === 'yes') add('profYear', 'Professional year', 5);
  add('partner', 'Partner', ({ single: 10, skilled: 10, english: 5 } as Record<string, number>)[a.partner ?? ''] ?? 0);
  if (a.visa === '190') add('visa', 'State or territory nomination', 5);
  else if (a.visa === '491') add('visa', 'Regional nomination or family sponsorship', 15);
  else add('visa', 'Nomination', 0);

  const total = lines.reduce((n, l) => n + l.points, 0);
  notes.push('65 points is the lowest score for an expression of interest. Invitations in a round are usually given to higher scores.');
  return { system: 'AU', total, max: null, passMark: 65, passes: total >= 65, lines, notes, improve: [] };
}

// ------------------------------------------------------------------ Canada

const CLB = [opt('0', 'Below CLB 4'), opt('4', 'CLB 4'), opt('5', 'CLB 5'), opt('6', 'CLB 6'), opt('7', 'CLB 7'), opt('8', 'CLB 8'), opt('9', 'CLB 9'), opt('10', 'CLB 10 or higher')];
const EDUCATION = [opt('0', 'Less than secondary school'), opt('1', 'Secondary school (high school)'), opt('2', 'One-year post-secondary programme'), opt('3', 'Two-year post-secondary programme'), opt('4', 'Bachelor degree (three years or longer)'), opt('5', 'Two or more credentials, one of them three years or longer'), opt('6', 'Master degree, or professional degree'), opt('7', 'Doctoral degree (PhD)')];
const AGES: PointsOption[] = [opt('17', 'Under 18'), ...Array.from({ length: 27 }, (_, i) => opt(String(18 + i), String(18 + i))), opt('45', '45 or older')];

const CA_INPUTS: PointsInput[] = [
  { key: 'spouse', group: 'You', label: 'Will a spouse or common-law partner come with you?', default: 'no', options: yn },
  { key: 'age', group: 'You', label: 'Your age', default: '28', options: AGES },
  { key: 'education', group: 'You', label: 'Your highest education', default: '4', options: EDUCATION },
  { key: 'speaking', group: 'Language', label: 'First official language, speaking', default: '8', options: CLB },
  { key: 'listening', group: 'Language', label: 'First official language, listening', default: '8', options: CLB },
  { key: 'reading', group: 'Language', label: 'First official language, reading', default: '8', options: CLB },
  { key: 'writing', group: 'Language', label: 'First official language, writing', default: '8', options: CLB },
  { key: 'second', group: 'Language', label: 'Second official language (English or French), all four skills', default: '0', options: [opt('0', 'None, or below CLB 5'), opt('5', 'CLB 5 to 6'), opt('7', 'CLB 7 to 8'), opt('9', 'CLB 9 or higher')] },
  { key: 'cdnWork', group: 'Work', label: 'Skilled work in Canada', default: '0', options: [opt('0', 'None'), opt('1', '1 year'), opt('2', '2 years'), opt('3', '3 years'), opt('4', '4 years'), opt('5', '5 years or more')] },
  { key: 'foreignWork', group: 'Work', label: 'Skilled work outside Canada', default: '0', options: [opt('0', 'None'), opt('1', '1 to 2 years'), opt('3', '3 years or more')] },
  { key: 'certificate', group: 'Work', label: 'Certificate of qualification in a skilled trade (issued by a Canadian province)', default: 'no', options: yn },
  { key: 'spouseEducation', group: 'Spouse', label: 'Spouse education', default: '0', showIf: { key: 'spouse', in: ['yes'] }, options: EDUCATION },
  { key: 'spouseLanguage', group: 'Spouse', label: 'Spouse official language (lowest of the four skills)', default: '0', showIf: { key: 'spouse', in: ['yes'] }, options: CLB },
  { key: 'spouseWork', group: 'Spouse', label: 'Spouse skilled work in Canada', default: '0', showIf: { key: 'spouse', in: ['yes'] }, options: [opt('0', 'None'), opt('1', '1 year'), opt('2', '2 years'), opt('3', '3 years'), opt('4', '4 years'), opt('5', '5 years or more')] },
  { key: 'nomination', group: 'Extra points', label: 'Provincial or territorial nomination', default: 'no', options: yn },
  { key: 'study', group: 'Extra points', label: 'Study in Canada', default: 'none', options: [opt('none', 'None'), opt('short', 'One or two year credential'), opt('long', 'Three years or longer, or a master or doctoral degree')] },
  { key: 'sibling', group: 'Extra points', label: 'Brother or sister in Canada (citizen or permanent resident)', default: 'no', options: yn },
  { key: 'french', group: 'Extra points', label: 'French language (NCLC 7 or higher in all four skills)', default: 'none', options: [opt('none', 'No'), opt('lowEnglish', 'Yes, with English at CLB 4 or lower'), opt('english', 'Yes, with English at CLB 5 or higher')] },
];

/** Points per skill for the first official language: [single, with a spouse], by CLB level. */
const CA_FIRST: Record<number, [number, number]> = { 4: [6, 6], 5: [6, 6], 6: [9, 8], 7: [17, 16], 8: [23, 22], 9: [31, 29], 10: [34, 32] };
const CA_AGE: Record<number, [number, number]> = {
  18: [99, 90], 19: [105, 95], 30: [105, 95], 31: [99, 90], 32: [94, 85], 33: [88, 80], 34: [83, 75], 35: [77, 70], 36: [72, 65], 37: [66, 60], 38: [61, 55],
  39: [55, 50], 40: [50, 45], 41: [39, 35], 42: [28, 25], 43: [17, 15], 44: [6, 5],
};
const CA_EDU: [number, number][] = [[0, 0], [30, 28], [90, 84], [98, 91], [120, 112], [128, 119], [135, 126], [150, 140]];
const CA_CDN_WORK: [number, number][] = [[0, 0], [40, 35], [53, 46], [64, 56], [72, 63], [80, 70]];
const CA_SPOUSE_EDU = [0, 2, 6, 7, 8, 9, 10, 10];
const CA_SPOUSE_WORK = [0, 5, 7, 8, 9, 10];

function calcCA(a: PointsAnswers): PointsResult {
  const num = (k: string): number => Number(a[k] ?? 0) || 0;
  const withSpouse = a.spouse === 'yes';
  const s = withSpouse ? 1 : 0;
  const lines: PointsLine[] = [];
  const label = (key: string): string => CA_INPUTS.find((i) => i.key === key)!.options.find((o) => o.value === a[key])?.label ?? '';
  const add = (key: string, title: string, points: number, choice = label(key)): void => { lines.push({ key, label: title, choice, points }); };

  // A. Core human capital
  const age = num('age');
  add('age', 'Age', age >= 20 && age <= 29 ? (withSpouse ? 100 : 110) : (CA_AGE[age]?.[s] ?? 0));
  const edu = num('education');
  add('education', 'Education', CA_EDU[edu]?.[s] ?? 0);
  const abilities = ['speaking', 'listening', 'reading', 'writing'].map((k) => num(k));
  add('speaking', 'First official language', abilities.reduce((n, clb) => n + (CA_FIRST[Math.min(clb, 10)]?.[s] ?? 0), 0), 'Four skills');
  const second = num('second');
  const secondPer = second >= 9 ? 6 : second >= 7 ? 3 : second >= 5 ? 1 : 0;
  add('second', 'Second official language', Math.min(secondPer * 4, withSpouse ? 22 : 24));
  const cdn = num('cdnWork');
  add('cdnWork', 'Canadian work experience', CA_CDN_WORK[cdn]?.[s] ?? 0);

  // B. Spouse
  if (withSpouse) {
    add('spouseEducation', 'Spouse education', CA_SPOUSE_EDU[num('spouseEducation')] ?? 0);
    const sl = num('spouseLanguage');
    add('spouseLanguage', 'Spouse language', (sl >= 9 ? 5 : sl >= 7 ? 3 : sl >= 5 ? 1 : 0) * 4);
    add('spouseWork', 'Spouse Canadian work experience', CA_SPOUSE_WORK[num('spouseWork')] ?? 0);
  }

  // C. Skill transferability, each pair is worth at most 50 and the whole section at most 100
  const minClb = Math.min(...abilities);
  const eduTier = edu >= 5 ? 2 : edu >= 2 ? 1 : 0;
  const langBand = minClb >= 9 ? 2 : minClb >= 7 ? 1 : 0;
  const cdnBand = cdn >= 2 ? 2 : cdn === 1 ? 1 : 0;
  const foreign = num('foreignWork');
  const foreignTier = foreign >= 3 ? 2 : foreign >= 1 ? 1 : 0;
  const pick = (table: number[][], row: number, col: number): number => (row > 0 && col > 0 ? (table[row - 1]?.[col - 1] ?? 0) : 0);
  const eduPair = Math.min(50,
    pick([[13, 25], [25, 50]], eduTier, langBand) + pick([[13, 25], [25, 50]], eduTier, cdnBand));
  const foreignPair = Math.min(50,
    pick([[13, 25], [25, 50]], foreignTier, langBand) + pick([[13, 25], [25, 50]], foreignTier, cdnBand));
  const certPair = a.certificate === 'yes' ? (minClb >= 7 ? 50 : minClb >= 5 ? 25 : 0) : 0;
  const transfer = Math.min(100, eduPair + foreignPair + certPair);
  lines.push({ key: 'transfer', label: 'Skill transferability (education, work and trade combinations)', choice: '', points: transfer });

  // D. Additional points
  if (a.nomination === 'yes') add('nomination', 'Provincial or territorial nomination', 600);
  if (a.study === 'short') add('study', 'Study in Canada', 15);
  if (a.study === 'long') add('study', 'Study in Canada', 30);
  if (a.sibling === 'yes') add('sibling', 'Brother or sister in Canada', 15);
  if (a.french === 'lowEnglish') add('french', 'French language', 25);
  if (a.french === 'english') add('french', 'French language', 50);

  const total = lines.reduce((n, l) => n + l.points, 0);
  return {
    system: 'CA', total, max: 1200, passMark: null, passes: null, lines, improve: [],
    notes: ['There is no fixed pass mark. Each Express Entry round invites the highest scores down to a cut-off that changes every round.',
      'Job offer points were removed in 2025 and are not counted.'],
  };
}

// ----------------------------------------------------------- United Kingdom

const GB_INPUTS: PointsInput[] = [
  { key: 'sponsor', group: 'Required', label: 'Job offer from a Home Office approved sponsor', default: 'yes', options: yn },
  { key: 'skill', group: 'Required', label: 'The job is at the required skill level (RQF level 6 or above)', default: 'yes', options: yn },
  { key: 'english', group: 'Required', label: 'English at CEFR level B1 or higher', default: 'yes', options: yn },
  { key: 'tradeable', group: 'Tradeable points (20 needed)', label: 'What gives you the last 20 points', help: 'Only the best one counts.', default: 'salary', options: [opt('none', 'None of these'), opt('salary', 'Salary at or above the general threshold and the going rate'), opt('shortage', 'Job is on the Immigration Salary List'), opt('phdStem', 'PhD in a STEM subject relevant to the job'), opt('phd', 'PhD in a subject relevant to the job')] },
];
function calcGB(a: PointsAnswers): PointsResult {
  const lines: PointsLine[] = [];
  const label = (key: string): string => GB_INPUTS.find((i) => i.key === key)!.options.find((o) => o.value === a[key])?.label ?? '';
  const add = (key: string, title: string, points: number): void => { lines.push({ key, label: title, choice: label(key), points }); };
  add('sponsor', 'Job offer from an approved sponsor', a.sponsor === 'yes' ? 20 : 0);
  add('skill', 'Job at the required skill level', a.skill === 'yes' ? 20 : 0);
  add('english', 'English language', a.english === 'yes' ? 10 : 0);
  add('tradeable', 'Salary, shortage occupation or PhD', ({ salary: 20, shortage: 20, phdStem: 20, phd: 10 } as Record<string, number>)[a.tradeable ?? ''] ?? 0);
  const total = lines.reduce((n, l) => n + l.points, 0);
  const mandatory = a.sponsor === 'yes' && a.skill === 'yes' && a.english === 'yes';
  return {
    system: 'GB', total, max: 80, passMark: 70, passes: total >= 70 && mandatory, lines, improve: [],
    notes: ['The sponsor, skill level and English are all required. They cannot be replaced by tradeable points.', 'Salary thresholds and the skill level change often. Check the current Home Office rules.'],
  };
}

// ----------------------------------------------------------------- Germany

const DE_INPUTS: PointsInput[] = [
  { key: 'german', group: 'Language', label: 'German language level', default: 'none', options: [opt('none', 'None'), opt('A1', 'A1'), opt('A2', 'A2'), opt('B1', 'B1 (counts as A2)'), opt('B2', 'B2 or higher')] },
  { key: 'english', group: 'Language', label: 'English at C1 or higher', default: 'no', options: yn },
  { key: 'age', group: 'You', label: 'Age', default: '35', options: [opt('35', '35 or younger'), opt('40', '36 to 40'), opt('41', '41 or older')] },
  { key: 'experience', group: 'Work', label: 'Work experience in your trade or field', default: 'none', options: [opt('none', 'Under 2 years'), opt('2', '2 years or more in the last 5 years'), opt('5', '5 years or more in the last 7 years')] },
  { key: 'shortage', group: 'Work', label: 'Your qualification is in a shortage occupation', default: 'no', options: yn },
  { key: 'ties', group: 'Other', label: 'Lived in Germany before for at least 6 months in the last 5 years, or a family member lives there', default: 'no', options: yn },
  { key: 'partner', group: 'Other', label: 'Your spouse or partner applies for the Opportunity Card with you', default: 'no', options: yn },
];
function calcDE(a: PointsAnswers): PointsResult {
  const lines: PointsLine[] = [];
  const label = (key: string): string => DE_INPUTS.find((i) => i.key === key)!.options.find((o) => o.value === a[key])?.label ?? '';
  const add = (key: string, title: string, points: number): void => { lines.push({ key, label: title, choice: label(key), points }); };
  add('german', 'German language', ({ A1: 1, A2: 2, B1: 2, B2: 3 } as Record<string, number>)[a.german ?? ''] ?? 0);
  add('english', 'English language', a.english === 'yes' ? 1 : 0);
  add('age', 'Age', ({ '35': 2, '40': 1 } as Record<string, number>)[a.age ?? ''] ?? 0);
  add('experience', 'Work experience', ({ '2': 2, '5': 3 } as Record<string, number>)[a.experience ?? ''] ?? 0);
  add('shortage', 'Shortage occupation', a.shortage === 'yes' ? 1 : 0);
  add('ties', 'Ties to Germany', a.ties === 'yes' ? 1 : 0);
  add('partner', 'Partner applying too', a.partner === 'yes' ? 1 : 0);
  const total = lines.reduce((n, l) => n + l.points, 0);
  return {
    system: 'DE', total, max: 14, passMark: 6, passes: total >= 6, lines, improve: [],
    notes: ['You also need a recognised professional or university qualification, and money to live on. Points are only one part of the Opportunity Card.'],
  };
}

// ------------------------------------------------------------------- public

const SYSTEMS: Record<PointsSystemId, PointsSystemInfo> = {
  AU: { id: 'AU', countryId: 'AU', name: 'Australia, skilled migration points test', max: null, passMark: 65, passNote: '65 points is the lowest score that lets you submit an expression of interest. Subclass 190 and state-nominated 491 invitations come from each state or territory, not from these national rounds.', inputs: AU_INPUTS },
  CA: { id: 'CA', countryId: 'CA', name: 'Canada, Express Entry Comprehensive Ranking System', max: 1200, passMark: null, passNote: 'There is no fixed pass mark. Every round invites down to its own cut-off score.', inputs: CA_INPUTS },
  GB: { id: 'GB', countryId: 'GB', name: 'United Kingdom, Skilled Worker points', max: 80, passMark: 70, passNote: '70 points are needed, 50 of them from the required items.', inputs: GB_INPUTS },
  DE: { id: 'DE', countryId: 'DE', name: 'Germany, Opportunity Card (Chancenkarte)', max: 14, passMark: 6, passNote: '6 points are needed, together with a recognised qualification.', inputs: DE_INPUTS },
};

export const POINTS_SYSTEM_IDS = Object.keys(SYSTEMS) as PointsSystemId[];
export const pointsSystems = (): PointsSystemInfo[] => Object.values(SYSTEMS);
export const pointsSystem = (id: string): PointsSystemInfo | undefined => SYSTEMS[id as PointsSystemId];

/** Keeps only known inputs with an allowed value. Anything else falls back to the input's default. */
export function cleanPointsAnswers(id: PointsSystemId, raw: unknown): PointsAnswers {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: PointsAnswers = {};
  for (const input of SYSTEMS[id].inputs) {
    const v = src[input.key];
    out[input.key] = typeof v === 'string' && input.options.some((o) => o.value === v) ? v : input.default;
  }
  return out;
}

const run = (id: PointsSystemId, answers: PointsAnswers): PointsResult => (id === 'AU' ? calcAU(answers) : id === 'CA' ? calcCA(answers) : id === 'GB' ? calcGB(answers) : calcDE(answers));
/** Inputs that cannot be changed on purpose (age, partner, the visa chosen), so they are never suggested. */
const FIXED = new Set(['age', 'visa', 'spouse', 'partner', 'ties', 'shortage', 'sponsor', 'skill', 'nomination', 'sibling', 'spouseEducation', 'spouseLanguage', 'spouseWork']);

export function calculatePoints(id: PointsSystemId, raw: unknown): PointsResult {
  const answers = cleanPointsAnswers(id, raw);
  const base = run(id, answers);
  const improve: PointsImprovement[] = [];
  for (const input of SYSTEMS[id].inputs) {
    if (FIXED.has(input.key) || (input.showIf && !input.showIf.in.includes(answers[input.showIf.key] ?? ''))) continue;
    let best: PointsImprovement | null = null;
    for (const o of input.options) {
      if (o.value === answers[input.key]) continue;
      const gain = run(id, { ...answers, [input.key]: o.value }).total - base.total;
      if (gain > 0 && (!best || gain > best.gain)) best = { key: input.key, label: input.label, to: o.value, toLabel: o.label, gain };
    }
    if (best) improve.push(best);
  }
  improve.sort((a, b) => b.gain - a.gain);
  return { ...base, improve: improve.slice(0, 5) };
}
