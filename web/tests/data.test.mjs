// src/lib/data.ts and src/lib/db.ts with the real `pg` driver against a seeded local Postgres (db/schema.sql +
// db/seed.sql; see tests/db-setup.mjs). Expected values are worked out by hand from db/seed.sql.
import "./ts-resolve.mjs";
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { resetTestDatabase, testDatabaseUrl } from "./db-setup.mjs";

const url = testDatabaseUrl();

describe("data.ts on the real pg driver", { skip: url ? false : "TEST_DATABASE_URL not set (see tests/db-setup.mjs)" }, () => {
  let db, data;

  before(async () => {
    await resetTestDatabase(url);
    // db.ts reads DATABASE_URL when it is first imported.
    process.env.DATABASE_URL = url;
    db = await import("../src/lib/db.ts");
    data = await import("../src/lib/data.ts");
  });

  after(async () => {
    await db?.pool.end();
  });

  test("type parsers: DATE stays a YYYY-MM-DD string, INT8 and NUMERIC come back as numbers", async () => {
    const [row] = await db.query(
      "SELECT '2024-02-29'::date AS d, NULL::date AS nd, 9007199254740::int8 AS big, count(*) AS n, 1.25::numeric AS num FROM votes",
    );
    assert.deepEqual(row, { d: "2024-02-29", nd: null, big: 9007199254740, n: 14, num: 1.25 });
  });

  test("getBoard: each pick's alignment from members' last support vote, and the overall total", async () => {
    const categories = await data.getCategories();
    const rows = await data.getBoard(
      [
        { slug: "cost_of_living", dir: 1 },
        { slug: "immigration", dir: -1 },
      ],
      categories,
    );
    const member = (chamber, icpsr, bioguide_id, name, party, state, district) => ({ chamber, icpsr, bioguide_id, name, party, state, district });
    assert.deepEqual(rows, [
      {
        // Roll 12 (nay) is Adams' last support vote on HR100; roll 10 (yea) and the roll 9 amendment don't count.
        ...member("House", 90001, "X000001", "ADAMS, Alma Test", "D", "NC", 12),
        byPick: [{ points: -1.5, possible: 1.5, votes: 1 }, null],
        overall: { points: -1.5, possible: 1.5, votes: 1 },
      },
      {
        ...member("House", 90002, "X000002", "BAKER, Bob Test", "R", "TX", 7),
        byPick: [{ points: 1.5, possible: 1.5, votes: 1 }, null],
        overall: { points: 1.5, possible: 1.5, votes: 1 },
      },
      {
        // Nay on S200 (+2 immigration) with immigration picked in its negative direction: +2.
        ...member("Senate", 90003, "X000003", "CARTER, Cora Test", "D", "WA", null),
        byPick: [{ points: 1.5, possible: 1.5, votes: 1 }, { points: 2, possible: 2, votes: 1 }],
        overall: { points: 3.5, possible: 3.5, votes: 2 },
      },
      {
        ...member("Senate", 90004, "X000004", "DIAZ, Dan Test", "R", "FL", null),
        byPick: [{ points: -1.5, possible: 1.5, votes: 1 }, { points: -2, possible: 2, votes: 1 }],
        overall: { points: -3.5, possible: 3.5, votes: 2 },
      },
    ]);

    const none = await data.getBoard([], categories);
    assert.deepEqual(
      none.map((r) => [r.name, r.byPick, r.overall]),
      [
        ["ADAMS, Alma Test", [], null],
        ["BAKER, Bob Test", [], null],
        ["CARTER, Cora Test", [], null],
        ["DIAZ, Dan Test", [], null],
      ],
    );
  });

  test("getBill: averaged scores, raw scores, roll calls and the last support roll call's board per chamber", async () => {
    const { bill, scores, rawScores, rollcalls, boards } = await data.getBill("HR100");
    assert.deepEqual(
      {
        bill_id: bill.bill_id,
        number: bill.number,
        title: bill.title,
        introduced_date: bill.introduced_date,
        latest_action_date: bill.latest_action_date,
        law_number: bill.law_number,
        sponsor_bioguide_id: bill.sponsor_bioguide_id,
        sponsor_name: bill.sponsor_name,
        exclude_reason: bill.exclude_reason,
      },
      {
        bill_id: "HR100",
        number: 100,
        title: "Lower Grocery Prices Test Act",
        introduced_date: "2023-01-09",
        latest_action_date: "2023-06-30",
        law_number: "118-901",
        sponsor_bioguide_id: "X000001",
        sponsor_name: "ADAMS, Alma Test",
        exclude_reason: null,
      },
    );
    // Two scorers on cost_of_living: average 1.5, the newer confidence, the written reason over the TypeSafe shorthand.
    assert.deepEqual(scores, [
      { slug: "cost_of_living", name: "Cost of living", is_axis: false, score: 1.5, confidence: "medium", rationale: "Caps grocery price markups." },
      { slug: "workers_wages", name: "Workers & wages", is_axis: false, score: -1, confidence: "low", rationale: "Cuts overtime protections for grocery workers." },
    ]);
    assert.deepEqual(rawScores, [
      { slug: "cost_of_living", score: 2, scored_by: "claude-opus-5-5", rationale: "Caps grocery price markups." },
      { slug: "workers_wages", score: -1, scored_by: "claude-opus-5-5", rationale: "Cuts overtime protections for grocery workers." },
      { slug: "cost_of_living", score: 1, scored_by: "typesafe:jev-1.14", rationale: "TypeSafe: affects p=0.91" },
    ]);
    assert.deepEqual(
      rollcalls.map((r) => [r.chamber, r.rollnumber, r.date, r.measures_support, r.yea_count, r.nay_count]),
      [
        ["House", 9, "2023-04-30", false, 1, 1],
        ["House", 10, "2023-05-01", true, 1, 1],
        ["Senate", 20, "2023-06-01", true, 1, 1],
        ["House", 12, "2023-06-15", true, 1, 1],
      ],
    );
    assert.deepEqual(
      boards.map((b) => [b.call.chamber, b.call.rollnumber, b.votes.map((v) => [v.name, v.vote])]),
      [
        ["House", 12, [["ADAMS, Alma Test", "nay"], ["BAKER, Bob Test", "yea"]]],
        ["Senate", 20, [["CARTER, Cora Test", "yea"], ["DIAZ, Dan Test", "nay"]]],
      ],
    );
    assert.equal(await data.getBill("HR999"), null);
  });

  test("getLegislator, getBills, getCategories and getCoverage read the seeded rows", async () => {
    const baker = await data.getLegislator("X000002");
    assert.equal(baker.legislator.name, "BAKER, Bob Test");
    assert.deepEqual(baker.tally, { yea: 3, nay: 1, missed: 1 });
    assert.deepEqual(
      baker.votes.map((v) => [v.bill_id, v.date, v.vote, v.scores.map((s) => [s.slug, s.score])]),
      [["HR100", "2023-06-15", "yea", [["cost_of_living", 1.5], ["workers_wages", -1]]]],
    );
    assert.equal(await data.getLegislator("X999999"), null);

    // Excluded HRES300 is left out; scored bills first, then by latest action.
    assert.deepEqual(
      (await data.getBills()).map((b) => [b.bill_id, b.latest_action_date, b.scores.length]),
      [
        ["S200", "2023-07-01", 1],
        ["HR100", "2023-06-30", 2],
        ["HR400", "2023-03-01", 0],
      ],
    );
    assert.deepEqual(
      (await data.getCategories()).map((c) => [c.slug, c.is_axis, c.scored_bills]),
      [
        ["cost_of_living", false, 1],
        ["workers_wages", false, 1],
        ["immigration", true, 1],
      ],
    );
    assert.deepEqual(await data.getCoverage(), { scorable: 3, scored: 2, scores: 3 });
  });
});
