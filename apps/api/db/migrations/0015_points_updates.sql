-- Recent rule changes and results per country, shown on the points statistics page. Each entry can link to its source.
CREATE TABLE points_updates (
  id CHAR(36) NOT NULL PRIMARY KEY,
  country_id CHAR(2) NOT NULL,
  happened_on DATE NULL,
  period VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  detail VARCHAR(500) NULL,
  source_url VARCHAR(300) NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY ix_updates_country (country_id, happened_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO points_updates (id, country_id, happened_on, period, title, detail, source_url, created_at, updated_at) VALUES
  (UUID(), 'GB', '2025-07-22', NULL, 'Skilled Worker skill level raised to RQF level 6', 'Degree level. About 180 occupations that were eligible at RQF level 3 lost eligibility. People already holding the visa can renew and change employer. Below-level roles can come through temporary shortage lists.', 'https://www.davidsonmorris.com/skill-level-for-skilled-worker-visa-rising-to-rqf-6/', NOW(3), NOW(3)),
  (UUID(), 'GB', '2025-07-22', NULL, 'General salary threshold raised to £41,700', 'It was £38,700. The new entrant threshold is £33,400. The higher of the threshold and the going rate for the job applies.', 'https://www.ein.org.uk/news/major-changes-immigration-rules-raise-skilled-worker-thresholds-and-end-overseas-recruitment', NOW(3), NOW(3)),
  (UUID(), 'GB', '2026-03-17', NULL, 'Spring 2026 immigration rule changes', 'Salary counted towards the threshold must be net of deductions, and optional benefits such as salary sacrifice are left out. Check the full rules before relying on this.', 'https://www.lewissilkin.com/en/insights/2026/03/17/analysis-of-spring-2026-uk-immigration-rule-changes-for-employers', NOW(3), NOW(3)),
  (UUID(), 'DE', NULL, '2026', 'Opportunity Card: 6 points needed', 'Applicants also need a recognised qualification, enough money (a blocked account of at least €1,091 a month is quoted for 2026) and either English B2 or German A1. The card allows up to one year to look for work.', 'https://www.make-it-in-germany.com/en/visa-recognition/opportunity-card/job-search', NOW(3), NOW(3)),
  (UUID(), 'US', '2026-02-27', NULL, 'Wage-weighted H-1B selection takes effect', 'A DHS rule makes selection odds depend on the wage level of the job. Higher wage levels have better odds.', 'https://ogletree.com/insights-resources/blog-posts/uscis-completes-fiscal-year-2027-h-1b-lottery/', NOW(3), NOW(3)),
  (UUID(), 'US', '2026-03-31', NULL, 'USCIS completes the FY 2027 H-1B selection', 'The first selection under the weighted process. Selected registrations could file from 1 April to 30 June 2026.', 'https://ogletree.com/insights-resources/blog-posts/uscis-completes-fiscal-year-2027-h-1b-lottery/', NOW(3), NOW(3)),
  (UUID(), 'US', '2026-07-17', NULL, 'FY 2027 H-1B cap reached', 'No second lottery this year. The next chance is the registration in March 2027 for FY 2028.', 'https://www.shrm.org/topics-tools/news/talent-acquisition/uscis-reaches-fy2027-h1b-visa-cap', NOW(3), NOW(3)),
  (UUID(), 'AE', '2026-04-23', NULL, 'Golden Visa widened to more professions', 'Reported by law firms as an expansion of the eligible categories and some looser restrictions.', 'https://vialtopartners.com/regional-alerts/united-arab-emirates-immigration-further-developments-to-uae-golden-visa-eligibility-criteria', NOW(3), NOW(3)),
  (UUID(), 'AE', '2026-12-01', NULL, 'Golden Visa: basic salary and two-year history criteria', 'Reported as applying to cases from 1 December 2026. The exact amounts were not confirmed, check with the authority.', 'https://newlandchase.com/golden-visa-basic-salary-requirement-new-minimum-basic-salary-requirement-for-golden-visa-applications-effective-immediately/', NOW(3), NOW(3)),
  (UUID(), 'CA', '2026-11-23', NULL, 'First Express Entry draw under the CRS rules in force since 3 November 2026', 'Draw 454. Cut-offs before late November may not compare directly with later ones.', 'https://www.visaplace.com/blog-immigration-law/express-entry/draws/', NOW(3), NOW(3));
