-- The site's database schema: tables, indexes and views, as production (Neon, Postgres 18) has them.
-- Checked against `pg_dump --schema-only -n public` of production on 2026-12-02.
--
-- Production wasn't built from this file. scripts/load_congress.py creates the data tables and views, and the
-- scoring scripts add the bills.*_categorization columns. This file is for tests (web/tests/db-setup.mjs) and
-- for rebuilding an empty database. When load_congress.py or a scoring script changes the schema, change this too.

CREATE TABLE bills (
    congress integer NOT NULL, bill_id text NOT NULL, bill_type text, number integer, title text,
    introduced_date date, origin_chamber text, policy_area text, sponsor_bioguide_id text,
    latest_action_date date, latest_action_text text, law_number text, url text,
    summary text, summary_version text, exclude_reason text,
    gemma_categorization jsonb,       -- scripts/score_bills_openrouter.py, score_bills_gemma.py
    gpt_6_astra_categorization jsonb, -- written by scripts/import_astra_categories.py; the column was added by hand
    PRIMARY KEY (congress, bill_id));

CREATE TABLE rollcalls (
    congress integer NOT NULL, chamber text NOT NULL, rollnumber integer NOT NULL, date date, session integer,
    clerk_rollnumber integer, bill_id text, vote_question text, vote_desc text, vote_result text,
    majority_requirement text, yea_count integer, nay_count integer, measures_support boolean,
    PRIMARY KEY (congress, chamber, rollnumber));
CREATE INDEX rollcalls_bill_id_idx ON rollcalls (bill_id);

CREATE TABLE legislators (
    congress integer NOT NULL, chamber text NOT NULL, icpsr integer NOT NULL, bioguide_id text, name text,
    party text, state text, district integer, opensecrets_id text, fec_ids text, govtrack_id text,
    PRIMARY KEY (congress, chamber, icpsr));
CREATE INDEX legislators_bioguide_id_idx ON legislators (bioguide_id);

CREATE TABLE votes (
    congress integer NOT NULL, chamber text NOT NULL, rollnumber integer NOT NULL, icpsr integer NOT NULL, vote text,
    PRIMARY KEY (congress, chamber, rollnumber, icpsr));
CREATE INDEX votes_congress_chamber_icpsr_idx ON votes (congress, chamber, icpsr);

CREATE TABLE categories (
    category_id integer PRIMARY KEY, slug text UNIQUE, name text, is_axis boolean,
    positive_means text, negative_means text);

CREATE TABLE bill_category_scores (
    congress integer NOT NULL, bill_id text NOT NULL, category_id integer NOT NULL REFERENCES categories,
    score integer CHECK (score BETWEEN -2 AND 2),
    confidence text CHECK (confidence IN ('low', 'medium', 'high')),
    rationale text, scored_by text NOT NULL, scored_at timestamptz DEFAULT now(),
    PRIMARY KEY (congress, bill_id, category_id, scored_by));

CREATE VIEW category_comparison AS
SELECT s.congress, s.bill_id, c.slug AS category,
       max(s.score) FILTER (WHERE s.scored_by LIKE '%pilot') AS pilot_score,
       max(s.score) FILTER (WHERE s.scored_by LIKE 'typesafe:jev%') AS jev_score,
       max(s.score) FILTER (WHERE s.scored_by = 'claude-opus-5-5') AS opus_score,
       max(s.score) FILTER (WHERE s.scored_by LIKE 'gemma%') AS gemma_score
FROM bill_category_scores s JOIN categories c USING (category_id)
GROUP BY s.congress, s.bill_id, c.slug;

-- Production's view is load_congress.py's `SELECT * FROM bills`, expanded before the *_categorization columns
-- existed, so it lists the original columns only.
CREATE VIEW scorable_bills AS
SELECT congress, bill_id, bill_type, number, title, introduced_date, origin_chamber, policy_area,
       sponsor_bioguide_id, latest_action_date, latest_action_text, law_number, url, summary, summary_version,
       exclude_reason
FROM bills WHERE exclude_reason IS NULL;

CREATE VIEW legislator_votes AS
SELECT r.date, r.chamber, r.rollnumber, b.bill_id, b.title AS bill_title, r.vote_question, r.vote_result,
       l.bioguide_id, l.name, l.party, l.state, l.district, v.vote
FROM votes v
JOIN rollcalls r USING (congress, chamber, rollnumber)
JOIN bills b ON b.congress = r.congress AND b.bill_id = r.bill_id
JOIN legislators l ON l.congress = v.congress AND l.chamber = v.chamber AND l.icpsr = v.icpsr;
