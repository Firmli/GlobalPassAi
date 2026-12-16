import { NATIONALITIES } from './nationalities';

/** International dialling code (digits, no +) per ISO 3166-1 alpha-2 code. Countries sharing +1 or +7 are told apart by the country name. */
const DIAL: Record<string, string> = {
  AF: '93', AL: '355', DZ: '213', AD: '376', AO: '244', AG: '1268', AR: '54', AM: '374', AU: '61', AT: '43', AZ: '994', BS: '1242', BH: '973', BD: '880', BB: '1246', BY: '375', BE: '32', BZ: '501', BJ: '229', BT: '975',
  BO: '591', BA: '387', BW: '267', BR: '55', BN: '673', BG: '359', BF: '226', BI: '257', CV: '238', KH: '855', CM: '237', CA: '1', CF: '236', TD: '235', CL: '56', CN: '86', CO: '57', KM: '269', CG: '242', CD: '243',
  CR: '506', CI: '225', HR: '385', CU: '53', CY: '357', CZ: '420', DK: '45', DJ: '253', DM: '1767', DO: '1809', EC: '593', EG: '20', SV: '503', GQ: '240', ER: '291', EE: '372', SZ: '268', ET: '251', FJ: '679', FI: '358',
  FR: '33', GA: '241', GM: '220', GE: '995', DE: '49', GH: '233', GR: '30', GD: '1473', GT: '502', GN: '224', GW: '245', GY: '592', HT: '509', HN: '504', HK: '852', HU: '36', IS: '354', IN: '91', ID: '62', IR: '98',
  IQ: '964', IE: '353', IL: '972', IT: '39', JM: '1876', JP: '81', JO: '962', KZ: '7', KE: '254', KI: '686', XK: '383', KW: '965', KG: '996', LA: '856', LV: '371', LB: '961', LS: '266', LR: '231', LY: '218', LI: '423',
  LT: '370', LU: '352', MO: '853', MG: '261', MW: '265', MY: '60', MV: '960', ML: '223', MT: '356', MH: '692', MR: '222', MU: '230', MX: '52', FM: '691', MD: '373', MC: '377', MN: '976', ME: '382', MA: '212', MZ: '258',
  MM: '95', NA: '264', NR: '674', NP: '977', NL: '31', NZ: '64', NI: '505', NE: '227', NG: '234', KP: '850', MK: '389', NO: '47', OM: '968', PK: '92', PW: '680', PS: '970', PA: '507', PG: '675', PY: '595', PE: '51',
  PH: '63', PL: '48', PT: '351', QA: '974', RO: '40', RU: '7', RW: '250', KN: '1869', LC: '1758', VC: '1784', WS: '685', SM: '378', ST: '239', SA: '966', SN: '221', RS: '381', SC: '248', SL: '232', SG: '65', SK: '421',
  SI: '386', SB: '677', SO: '252', ZA: '27', KR: '82', SS: '211', ES: '34', LK: '94', SD: '249', SR: '597', SE: '46', CH: '41', SY: '963', TW: '886', TJ: '992', TZ: '255', TH: '66', TL: '670', TG: '228', TO: '676',
  TT: '1868', TN: '216', TR: '90', TM: '993', TV: '688', UG: '256', UA: '380', AE: '971', GB: '44', US: '1', UY: '598', UZ: '998', VU: '678', VA: '379', VE: '58', VN: '84', YE: '967', ZM: '260', ZW: '263',
};

/** Digits in a mobile number after the country code: [fewest, most]. From Google's libphonenumber data. */
const LENGTHS: Record<string, readonly [number, number]> = {
  AF: [9, 9], AL: [9, 9], DZ: [9, 9], AD: [6, 9], AO: [9, 9], AG: [10, 10], AR: [10, 11], AM: [8, 8],
  AU: [9, 9], AT: [7, 13], AZ: [9, 9], BS: [10, 10], BH: [8, 8], BD: [10, 10], BB: [10, 10], BY: [9, 9],
  BE: [9, 9], BZ: [7, 7], BJ: [10, 10], BT: [8, 8], BO: [8, 8], BA: [8, 9], BW: [8, 8], BR: [10, 11],
  BN: [7, 7], BG: [8, 9], BF: [8, 8], BI: [8, 8], CV: [7, 7], KH: [8, 9], CM: [9, 9], CA: [10, 10],
  CF: [8, 8], TD: [8, 8], CL: [9, 9], CN: [11, 11], CO: [10, 10], KM: [7, 7], CG: [9, 9], CD: [7, 9],
  CR: [8, 8], CI: [10, 10], HR: [8, 9], CU: [8, 8], CY: [8, 8], CZ: [9, 9], DK: [8, 8], DJ: [8, 8],
  DM: [10, 10], DO: [10, 10], EC: [9, 9], EG: [10, 10], SV: [8, 8], GQ: [9, 9], ER: [7, 7], EE: [7, 8],
  SZ: [8, 8], ET: [9, 9], FJ: [7, 7], FI: [6, 10], FR: [9, 9], GA: [7, 8], GM: [7, 9], GE: [9, 9],
  DE: [10, 11], GH: [9, 9], GR: [10, 10], GD: [10, 10], GT: [8, 8], GN: [9, 9], GW: [9, 9], GY: [7, 7],
  HT: [8, 8], HN: [8, 8], HK: [8, 8], HU: [9, 9], IS: [7, 9], IN: [10, 10], ID: [9, 12], IR: [10, 10],
  IQ: [10, 10], IE: [9, 9], IL: [9, 9], IT: [9, 10], JM: [10, 10], JP: [10, 10], JO: [9, 9], KZ: [10, 10],
  KE: [9, 9], KI: [8, 8], XK: [8, 8], KW: [8, 8], KG: [9, 9], LA: [9, 10], LV: [8, 8], LB: [7, 8],
  LS: [8, 8], LR: [7, 9], LY: [9, 9], LI: [7, 9], LT: [8, 8], LU: [9, 9], MO: [8, 8], MG: [9, 9],
  MW: [9, 9], MY: [9, 10], MV: [7, 7], ML: [8, 8], MT: [8, 8], MH: [7, 7], MR: [8, 8], MU: [8, 8],
  MX: [10, 10], FM: [7, 7], MD: [8, 8], MC: [8, 9], MN: [8, 8], ME: [8, 8], MA: [9, 9], MZ: [9, 9],
  MM: [7, 10], NA: [9, 9], NR: [7, 7], NP: [10, 10], NL: [9, 11], NZ: [8, 10], NI: [8, 8], NE: [8, 8],
  NG: [10, 10], KP: [10, 10], MK: [8, 8], NO: [8, 8], OM: [8, 8], PK: [10, 10], PW: [7, 7], PS: [9, 9],
  PA: [7, 8], PG: [8, 8], PY: [9, 9], PE: [9, 9], PH: [10, 10], PL: [9, 9], PT: [9, 9], QA: [8, 8],
  RO: [9, 9], RU: [10, 10], RW: [9, 9], KN: [10, 10], LC: [10, 10], VC: [10, 10], WS: [7, 10], SM: [8, 8],
  ST: [7, 7], SA: [9, 9], SN: [9, 9], RS: [8, 10], SC: [7, 7], SL: [8, 8], SG: [8, 8], SK: [9, 9],
  SI: [8, 8], SB: [5, 7], SO: [7, 9], ZA: [5, 9], KR: [9, 10], SS: [9, 9], ES: [9, 9], LK: [9, 9],
  SD: [9, 9], SR: [7, 7], SE: [9, 9], CH: [9, 9], SY: [9, 9], TW: [9, 9], TJ: [9, 9], TZ: [9, 9],
  TH: [9, 9], TL: [8, 8], TG: [8, 8], TO: [7, 7], TT: [10, 10], TN: [8, 8], TR: [10, 10], TM: [8, 8],
  TV: [6, 7], UG: [9, 9], UA: [9, 9], AE: [9, 9], GB: [10, 10], US: [10, 10], UY: [8, 8], UZ: [9, 9],
  VU: [7, 7], VA: [9, 10], VE: [10, 10], VN: [9, 9], YE: [9, 9], ZM: [9, 9], ZW: [9, 9],
};

export type DialCountry = { code: string; name: string; dial: string; min: number; max: number };

export const DIAL_COUNTRIES: readonly DialCountry[] = NATIONALITIES.flatMap(([code, name]) => (DIAL[code] && LENGTHS[code] ? [{ code, name, dial: DIAL[code], min: LENGTHS[code][0], max: LENGTHS[code][1] }] : []));

export const countryByCode = (code: string): DialCountry => DIAL_COUNTRIES.find((c) => c.code === code) ?? DIAL_COUNTRIES.find((c) => c.code === 'IN')!;

/** "10 digits" or "9 to 11 digits". */
export const limitText = (c: DialCountry): string => (c.min === c.max ? `${c.max} digits` : `${c.min} to ${c.max} digits`);

/** Digits of what was typed, without the leading 0 some countries put in front of a mobile number when dialling at home (07911 123456). */
export function nationalDigits(c: DialCountry, typed: string): string {
  const d = typed.replace(/\D/g, '');
  return d.startsWith('0') && d.length === c.max + 1 ? d.slice(1) : d;
}

/** Keeps digits, spaces, brackets and hyphens, and drops every digit past the longest number the country allows (one more when it starts with 0). */
export function clampPhone(c: DialCountry, typed: string): string {
  let digits = 0;
  let out = '';
  for (const ch of typed) {
    if (/\d/.test(ch)) {
      const cap = out.replace(/\D/g, '').startsWith('0') ? c.max + 1 : c.max;
      if (digits >= cap) continue;
      digits += 1;
      out += ch;
    } else if (/[\s()-]/.test(ch)) out += ch;
  }
  return out;
}

/** Returns an error message, or null when the national number is acceptable for the country. */
export function phoneError(c: DialCountry, typed: string): string | null {
  if (!typed.trim()) return 'Enter your mobile number.';
  if (/[^0-9\s()-]/.test(typed)) return 'Use digits only. Spaces and hyphens are fine.';
  const d = nationalDigits(c, typed);
  if (d.length < c.min) return `${c.name} mobile numbers have ${limitText(c)} after +${c.dial}. You entered ${d.length}.`;
  if (d.length > c.max) return `${c.name} mobile numbers have at most ${c.max} digits after +${c.dial}.`;
  if (c.dial === '91' && !/^[6-9][0-9]{9}$/.test(d)) return 'Indian mobile numbers have 10 digits and start with 6, 7, 8 or 9.';
  if (c.dial === '1' && !/^[2-9][0-9]{9}$/.test(d)) return `${c.name} numbers have 10 digits and the first digit is 2 to 9.`;
  return null;
}

/** The number as the API receives it: + country code + digits. */
export const fullPhone = (c: DialCountry, typed: string): string => (typed.trim() ? `+${c.dial}${nationalDigits(c, typed)}` : '');
