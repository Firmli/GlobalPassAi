-- The sample invitation rounds seeded by 0013 are removed. Rounds are entered by an admin from the official sources.
DELETE FROM points_rounds WHERE is_demo = 1;
