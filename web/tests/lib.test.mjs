// Unit tests for the pure helpers in src/lib (no database, no build).
// Node 24 strips TypeScript types itself, so these import the .ts sources directly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { surname, displayName, seat, percent, rankKey, SHRINK, signed, formatDate, billLabel } from "../src/lib/format.ts";
import { parsePicks, serializePicks, picksQuery, MAX_PICKS } from "../src/lib/picks.ts";

test("names: Voteview 'LAST, First Middle' format", () => {
  assert.equal(surname("ADERHOLT, Robert Brown"), "ADERHOLT");
  assert.equal(displayName("ADERHOLT, Robert Brown"), "Robert Aderholt");
  assert.equal(displayName("McCONNELL, Addison Mitchell (Mitch)"), "Mitch McConnell");
  assert.equal(displayName("O'ROURKE, Beto"), "Beto O'Rourke");
  assert.equal(displayName("SMITH"), "Smith");
});

test("seat", () => {
  assert.equal(seat({ chamber: "Senate", state: "AL", district: null, party: "R" }), "R · AL senator");
  assert.equal(seat({ chamber: "House", state: "AL", district: 4, party: "R" }), "R · AL-4");
  assert.equal(seat({ chamber: "House", state: "WY", district: 0, party: "R" }), "R · WY at-large");
});

test("percent and rankKey", () => {
  assert.equal(percent(null), null);
  assert.equal(percent({ points: 0, possible: 0 }), null);
  assert.equal(percent({ points: 3, possible: 4 }), 75);
  assert.equal(percent({ points: -1, possible: 3 }), -33);
  assert.equal(rankKey(null), -Infinity);
  // A short perfect record ranks below a long strong one.
  assert.ok(rankKey({ points: 2, possible: 2 }) < rankKey({ points: 40, possible: 50 }));
  assert.equal(rankKey({ points: SHRINK, possible: SHRINK }), 0.5);
});

test("signed uses a real minus sign", () => {
  assert.equal(signed(3), "+3");
  assert.equal(signed(-2.5), "−2.5");
  assert.equal(signed(0), "0");
});

test("formatDate is timezone-safe", () => {
  assert.equal(formatDate(null), "");
  assert.equal(formatDate("2025-01-01"), "Jan 1, 2025");
});

test("billLabel", () => {
  assert.equal(billLabel("HR4984"), "H.R. 4984");
  assert.equal(billLabel("SJRES12"), "S.J.Res. 12");
  assert.equal(billLabel("XYZ9"), "XYZ 9");
  assert.equal(billLabel("not-a-bill"), "not-a-bill");
});

test("picks round-trip through the ?i= query", () => {
  const valid = new Set(["veterans", "immigration", "environment_climate", "housing", "energy", "education", "firearms"]);
  const axis = new Set(["immigration", "firearms"]);
  const picks = parsePicks("environment_climate,immigration-,veterans", valid, axis);
  assert.deepEqual(picks, [
    { slug: "environment_climate", dir: 1 },
    { slug: "immigration", dir: -1 },
    { slug: "veterans", dir: 1 },
  ]);
  assert.equal(picksQuery(picks), "?i=environment_climate,immigration-,veterans");
  assert.equal(serializePicks(parsePicks(serializePicks(picks), valid, axis)), serializePicks(picks));
  assert.equal(picksQuery([]), "");
});

test("parsePicks drops junk, duplicates, non-axis negatives and extras", () => {
  const valid = new Set(["veterans", "immigration", "housing", "energy", "education", "firearms", "health_care"]);
  const axis = new Set(["immigration"]);
  assert.deepEqual(parsePicks(undefined, valid, axis), []);
  assert.deepEqual(parsePicks("bogus,veterans,veterans", valid, axis), [{ slug: "veterans", dir: 1 }]);
  assert.deepEqual(parsePicks("veterans-", valid, axis), [{ slug: "veterans", dir: 1 }]);
  assert.deepEqual(parsePicks(["veterans", "immigration-"], valid, axis).map((p) => p.dir), [1, -1]);
  assert.equal(parsePicks([...valid].join(","), valid, axis).length, MAX_PICKS);
});
