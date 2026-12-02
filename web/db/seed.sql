-- A small, made-up 118th Congress for tests (web/tests/db-setup.mjs loads it after schema.sql). The members and bills
-- are fictional. Expected values in web/tests/data.test.mjs and web/smoke/ are worked out from these rows by hand.
--
-- HR100 is scored on cost_of_living by two models (+2 written, +1 "TypeSafe:" shorthand → average 1.5, the written
-- reason and the newer confidence win) and on workers_wages (-1). The House voted on it twice in support
-- (roll 10, then roll 12, where Adams and Baker swapped sides: the later vote counts) and once on an amendment
-- (roll 9, which doesn't measure support). S200 is scored +2 on immigration (an axis). HRES300 is a procedural
-- rule (excluded) and HR400 is unscored.

INSERT INTO categories (category_id, slug, name, is_axis, positive_means, negative_means) VALUES
  (1, 'cost_of_living', 'Cost of living', false, 'Lowers everyday costs (groceries, childcare, general prices)', 'Raises everyday costs'),
  (3, 'workers_wages', 'Workers & wages', false, 'Better pay, job security or worker protections', 'Weakens pay, job security or worker protections'),
  (11, 'immigration', 'Immigration', true, 'Tighter enforcement and limits', 'Expanded legal pathways');

INSERT INTO legislators (congress, chamber, icpsr, bioguide_id, name, party, state, district, opensecrets_id, fec_ids, govtrack_id) VALUES
  (118, 'House', 90001, 'X000001', 'ADAMS, Alma Test', 'D', 'NC', 12, NULL, NULL, '900001'),
  (118, 'House', 90002, 'X000002', 'BAKER, Bob Test', 'R', 'TX', 7, NULL, NULL, '900002'),
  (118, 'Senate', 90003, 'X000003', 'CARTER, Cora Test', 'D', 'WA', NULL, NULL, NULL, '900003'),
  (118, 'Senate', 90004, 'X000004', 'DIAZ, Dan Test', 'R', 'FL', NULL, NULL, NULL, '900004');

INSERT INTO bills (congress, bill_id, bill_type, number, title, introduced_date, origin_chamber, policy_area,
                   sponsor_bioguide_id, latest_action_date, latest_action_text, law_number, url, summary,
                   summary_version, exclude_reason) VALUES
  (118, 'HR100', 'HR', 100, 'Lower Grocery Prices Test Act', '2023-01-09', 'House', 'Economics and Public Finance',
   'X000001', '2023-06-30', 'Became Public Law No: 118-901.', '118-901', 'https://www.congress.gov/bill/118th-congress/house-bill/100',
   'This bill caps grocery price markups in the test fixture.', 'Introduced in House', NULL),
  (118, 'S200', 'S', 200, 'Border Staffing Test Act', '2023-02-01', 'Senate', 'Immigration',
   'X000004', '2023-07-01', 'Passed Senate.', NULL, NULL, NULL, NULL, NULL),
  (118, 'HRES300', 'HRES', 300, 'Providing for consideration of the bill (H.R. 100) to test things', '2023-04-28', 'House',
   NULL, NULL, '2023-04-29', 'Resolution agreed to.', NULL, NULL, NULL, NULL, 'procedural_rule'),
  (118, 'HR400', 'HR', 400, 'Unscored Test Act', '2023-02-15', 'House', 'Transportation and Public Works',
   'X000002', '2023-03-01', 'Passed House.', NULL, NULL, NULL, NULL, NULL);

INSERT INTO bill_category_scores (congress, bill_id, category_id, score, confidence, rationale, scored_by, scored_at) VALUES
  (118, 'HR100', 1, 2, 'high', 'Caps grocery price markups.', 'claude-opus-5-5', '2026-01-01T00:00:00Z'),
  (118, 'HR100', 3, -1, 'low', 'Cuts overtime protections for grocery workers.', 'claude-opus-5-5', '2026-01-15T00:00:00Z'),
  (118, 'HR100', 1, 1, 'medium', 'TypeSafe: affects p=0.91', 'typesafe:jev-1.14', '2026-02-01T00:00:00Z'),
  (118, 'S200', 11, 2, 'high', 'Hires more border agents.', 'claude-opus-5-5', '2026-01-01T00:00:00Z');

INSERT INTO rollcalls (congress, chamber, rollnumber, date, session, clerk_rollnumber, bill_id, vote_question, vote_desc,
                       vote_result, majority_requirement, yea_count, nay_count, measures_support) VALUES
  (118, 'House', 9, '2023-04-30', 1, 109, 'HR100', 'On Agreeing to the Amendment', 'Test amendment', 'Failed', '1/2', 1, 1, false),
  (118, 'House', 10, '2023-05-01', 1, 110, 'HR100', 'On Passage', 'Lower Grocery Prices Test Act', 'Passed', '1/2', 1, 1, true),
  (118, 'House', 11, '2023-04-29', 1, 111, 'HRES300', 'On Agreeing to the Resolution', 'Providing for consideration', 'Passed', '1/2', 1, 0, true),
  (118, 'House', 12, '2023-06-15', 1, 112, 'HR100', 'On Motion to Concur in the Senate Amendment', 'Lower Grocery Prices Test Act', 'Agreed to', '1/2', 1, 1, true),
  (118, 'House', 13, '2023-03-01', 1, 113, 'HR400', 'On Passage', 'Unscored Test Act', 'Passed', '1/2', 2, 0, true),
  (118, 'Senate', 20, '2023-06-01', 1, NULL, 'HR100', 'On Passage of the Bill', 'Lower Grocery Prices Test Act', 'Bill Passed', '1/2', 1, 1, true),
  (118, 'Senate', 21, '2023-07-01', 1, NULL, 'S200', 'On Passage of the Bill', 'Border Staffing Test Act', 'Bill Passed', '1/2', 1, 1, true);

INSERT INTO votes (congress, chamber, rollnumber, icpsr, vote) VALUES
  (118, 'House', 9, 90001, 'nay'), (118, 'House', 9, 90002, 'yea'),
  (118, 'House', 10, 90001, 'yea'), (118, 'House', 10, 90002, 'nay'),
  (118, 'House', 11, 90001, 'yea'), (118, 'House', 11, 90002, 'not_voting'),
  (118, 'House', 12, 90001, 'nay'), (118, 'House', 12, 90002, 'yea'),
  (118, 'House', 13, 90001, 'yea'), (118, 'House', 13, 90002, 'yea'),
  (118, 'Senate', 20, 90003, 'yea'), (118, 'Senate', 20, 90004, 'nay'),
  (118, 'Senate', 21, 90003, 'nay'), (118, 'Senate', 21, 90004, 'yea');
