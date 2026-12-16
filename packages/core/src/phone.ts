/**
 * Mobile number validation shared by every API entry point.
 * Keep the dial codes and the per-country rules in step with apps/web/src/lib/dial-codes.ts, which checks the same rules in the browser.
 */

/** International dialling codes (digits, no +) that people can register with. */
export const DIAL_CODES: readonly string[] = [...new Set([
  '93', '355', '213', '376', '244', '1268', '54', '374', '61', '43', '994', '1242', '973', '880', '1246', '375', '32', '501', '229', '975',
  '591', '387', '267', '55', '673', '359', '226', '257', '238', '855', '237', '1', '236', '235', '56', '86', '57', '269', '242', '243',
  '506', '225', '385', '53', '357', '420', '45', '253', '1767', '1809', '593', '20', '503', '240', '291', '372', '268', '251', '679', '358',
  '33', '241', '220', '995', '49', '233', '30', '1473', '502', '224', '245', '592', '509', '504', '852', '36', '354', '91', '62', '98',
  '964', '353', '972', '39', '1876', '81', '962', '7', '254', '686', '383', '965', '996', '856', '371', '961', '266', '231', '218', '423',
  '370', '352', '853', '261', '265', '60', '960', '223', '356', '692', '222', '230', '52', '691', '373', '377', '976', '382', '212', '258',
  '95', '264', '674', '977', '31', '64', '505', '227', '234', '850', '389', '47', '968', '92', '680', '970', '507', '675', '595', '51',
  '63', '48', '351', '974', '40', '250', '1869', '1758', '1784', '685', '378', '239', '966', '221', '381', '248', '232', '65', '421',
  '386', '677', '252', '27', '82', '211', '34', '94', '249', '597', '46', '41', '963', '886', '992', '255', '66', '670', '228', '676',
  '1868', '216', '90', '993', '688', '256', '380', '971', '44', '598', '998', '678', '379', '58', '84', '967', '260', '263',
])];

/** Digits in a mobile number after the country code, per dial code: [fewest, most]. From Google's libphonenumber data. Where two countries share a code the widest range is used. */
const LENGTHS: Record<string, readonly [number, number]> = {
  '1': [10, 10], '7': [10, 10], '20': [10, 10], '27': [5, 9], '30': [10, 10], '31': [9, 11], '32': [9, 9], '33': [9, 9],
  '34': [9, 9], '36': [9, 9], '39': [9, 10], '40': [9, 9], '41': [9, 9], '43': [7, 13], '44': [10, 10], '45': [8, 8],
  '46': [9, 9], '47': [8, 8], '48': [9, 9], '49': [10, 11], '51': [9, 9], '52': [10, 10], '53': [8, 8], '54': [10, 11],
  '55': [10, 11], '56': [9, 9], '57': [10, 10], '58': [10, 10], '60': [9, 10], '61': [9, 9], '62': [9, 12], '63': [10, 10],
  '64': [8, 10], '65': [8, 8], '66': [9, 9], '81': [10, 10], '82': [9, 10], '84': [9, 9], '86': [11, 11], '90': [10, 10],
  '91': [10, 10], '92': [10, 10], '93': [9, 9], '94': [9, 9], '95': [7, 10], '98': [10, 10], '211': [9, 9], '212': [9, 9],
  '213': [9, 9], '216': [8, 8], '218': [9, 9], '220': [7, 9], '221': [9, 9], '222': [8, 8], '223': [8, 8], '224': [9, 9],
  '225': [10, 10], '226': [8, 8], '227': [8, 8], '228': [8, 8], '229': [10, 10], '230': [8, 8], '231': [7, 9], '232': [8, 8],
  '233': [9, 9], '234': [10, 10], '235': [8, 8], '236': [8, 8], '237': [9, 9], '238': [7, 7], '239': [7, 7], '240': [9, 9],
  '241': [7, 8], '242': [9, 9], '243': [7, 9], '244': [9, 9], '245': [9, 9], '248': [7, 7], '249': [9, 9], '250': [9, 9],
  '251': [9, 9], '252': [7, 9], '253': [8, 8], '254': [9, 9], '255': [9, 9], '256': [9, 9], '257': [8, 8], '258': [9, 9],
  '260': [9, 9], '261': [9, 9], '263': [9, 9], '264': [9, 9], '265': [9, 9], '266': [8, 8], '267': [8, 8], '268': [8, 8],
  '269': [7, 7], '291': [7, 7], '351': [9, 9], '352': [9, 9], '353': [9, 9], '354': [7, 9], '355': [9, 9], '356': [8, 8],
  '357': [8, 8], '358': [6, 10], '359': [8, 9], '370': [8, 8], '371': [8, 8], '372': [7, 8], '373': [8, 8], '374': [8, 8],
  '375': [9, 9], '376': [6, 9], '377': [8, 9], '378': [8, 8], '379': [9, 10], '380': [9, 9], '381': [8, 10], '382': [8, 8],
  '383': [8, 8], '385': [8, 9], '386': [8, 8], '387': [8, 9], '389': [8, 8], '420': [9, 9], '421': [9, 9], '423': [7, 9],
  '501': [7, 7], '502': [8, 8], '503': [8, 8], '504': [8, 8], '505': [8, 8], '506': [8, 8], '507': [7, 8], '509': [8, 8],
  '591': [8, 8], '592': [7, 7], '593': [9, 9], '595': [9, 9], '597': [7, 7], '598': [8, 8], '670': [8, 8], '673': [7, 7],
  '674': [7, 7], '675': [8, 8], '676': [7, 7], '677': [5, 7], '678': [7, 7], '679': [7, 7], '680': [7, 7], '685': [7, 10],
  '686': [8, 8], '688': [6, 7], '691': [7, 7], '692': [7, 7], '850': [10, 10], '852': [8, 8], '853': [8, 8], '855': [8, 9],
  '856': [9, 10], '880': [10, 10], '886': [9, 9], '960': [7, 7], '961': [7, 8], '962': [9, 9], '963': [9, 9], '964': [10, 10],
  '965': [8, 8], '966': [9, 9], '967': [9, 9], '968': [8, 8], '970': [9, 9], '971': [9, 9], '972': [9, 9], '973': [8, 8],
  '974': [8, 8], '975': [8, 8], '976': [8, 8], '977': [10, 10], '992': [9, 9], '993': [8, 8], '994': [9, 9], '995': [9, 9],
  '996': [9, 9], '998': [9, 9], '1242': [10, 10], '1246': [10, 10], '1268': [10, 10], '1473': [10, 10], '1758': [10, 10], '1767': [10, 10],
  '1784': [10, 10], '1809': [10, 10], '1868': [10, 10], '1869': [10, 10], '1876': [10, 10],
};

const BY_LENGTH = [...DIAL_CODES].sort((a, b) => b.length - a.length);

/** Splits "+919876543210" into its dial code and national number, or returns null when no known code fits. */
export function splitPhone(value: string): { dial: string; national: string } | null {
  const digits = value.replace(/[\s()-]/g, '');
  if (!/^\+[0-9]+$/.test(digits)) return null;
  const rest = digits.slice(1);
  const dial = BY_LENGTH.find((d) => rest.startsWith(d) && rest.length > d.length);
  if (!dial) return null;
  let national = rest.slice(dial.length);
  const [, max] = LENGTHS[dial] ?? [0, 15];
  // A 0 in front of the number, as dialled at home (07911 123456), is not part of it.
  if (national.startsWith('0') && national.length === max + 1) national = national.slice(1);
  return { dial, national };
}

/** The number as it is stored: "+", the country code and the digits, without spaces or a leading home 0. */
export function canonicalPhone(value: string): string {
  const parts = splitPhone(value);
  return parts ? `+${parts.dial}${parts.national}` : value.replace(/[\s()-]/g, '');
}

/** Digits allowed after a country code, as text: "10 digits" or "9 to 11 digits". */
export function phoneLimitText(dial: string): string {
  const [min, max] = LENGTHS[dial] ?? [6, 14];
  return min === max ? `${max} digits` : `${min} to ${max} digits`;
}

/** Returns an error message, or null when the number is acceptable. Expects the country code with a leading +. */
export function phoneProblem(value: string): string | null {
  if (!/^\+?[0-9 ()-]+$/.test(value)) return 'Use digits only, with the country code, for example +91 98765 43210.';
  if (!value.trim().startsWith('+')) return 'Start with the country code, for example +91 98765 43210.';
  const parts = splitPhone(value);
  if (!parts) return 'The country code is not recognised, or the number is missing.';
  const [min, max] = LENGTHS[parts.dial] ?? [6, 14];
  if (parts.national.length < min) return `Numbers with +${parts.dial} have ${phoneLimitText(parts.dial)} after the country code. This one has ${parts.national.length}.`;
  if (parts.national.length > max) return `Numbers with +${parts.dial} have at most ${max} digits after the country code. This one has ${parts.national.length}.`;
  if (parts.dial === '91' && !/^[6-9][0-9]{9}$/.test(parts.national)) return 'Indian mobile numbers have 10 digits and start with 6, 7, 8 or 9.';
  if (parts.dial === '1' && !/^[2-9][0-9]{9}$/.test(parts.national)) return 'Numbers with +1 have 10 digits and the first digit is 2 to 9.';
  return null;
}
