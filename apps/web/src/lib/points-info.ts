/** Countries on the platform that do not rank applicants by points. They still appear next to the others, with what is used instead. */
export interface NoPointsCountry { id: string; name: string; summary: string; how: string[]; links: { label: string; href: string }[] }

export const NO_POINTS: NoPointsCountry[] = [
  {
    id: 'US', name: 'United States',
    summary: 'No points system',
    how: [
      'Work visas such as the H-1B are chosen through a yearly selection, not by a score.',
      'Green cards depend on the category (family, employment, or other), the applicant\'s country of birth and the yearly limits.',
      'Student visas (F-1) are decided on the school\'s admission, funds and ties to the home country.',
    ],
    links: [
      { label: 'H-1B specialty occupations', href: 'https://www.uscis.gov/working-in-the-united-states/h-1b-specialty-occupations' },
      { label: 'Green card', href: 'https://www.uscis.gov/green-card' },
    ],
  },
  {
    id: 'AE', name: 'United Arab Emirates',
    summary: 'No points system',
    how: [
      'Residence is granted by category: employment with a work permit, investor, student, family and the long-term Golden Visa.',
      'The Golden Visa follows set criteria such as investment, salary, specialised talent or exceptional study results, not a points score.',
    ],
    links: [{ label: 'Federal Authority for Identity, Citizenship, Customs and Port Security', href: 'https://icp.gov.ae/en/' }],
  },
];
