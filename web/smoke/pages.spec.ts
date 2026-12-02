import { expect, test as base } from "@playwright/test";

// Critical flows (AGENTS.md) against the production build and the seeded database (db/seed.sql): every page
// renders the seeded rows, the board re-ranks when an issue is picked (hydration plus /api/board), and the API
// returns the hand-computed alignments.

/** Fails a test on any uncaught page error. */
const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on("pageerror", (e) => errors.push(e));
      await use(errors);
      expect(errors.map((e) => e.message)).toEqual([]);
    },
    { auto: true },
  ],
});

const surnames = (page: import("@playwright/test").Page) =>
  page.locator(".board__rows .row__name").evaluateAll((els) => els.map((el) => el.firstChild?.textContent?.trim()));

test("/ lists every member A to Z, and picking an issue re-ranks the board", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 2, name: /The full board/ })).toContainText("4 members");
  expect(await surnames(page)).toEqual(["ADAMS", "BAKER", "CARTER", "DIAZ"]);

  const board = page.waitForResponse((r) => r.url().includes("/api/board?i=cost_of_living"));
  await page.getByRole("group", { name: "Issues" }).getByRole("button", { name: /Cost of living/ }).click();
  expect((await board).status()).toBe(200);
  await expect(page).toHaveURL(/\?i=cost_of_living$/);
  await expect(page.getByRole("heading", { level: 2, name: /Who voted for your issues/ })).toBeVisible();
  // Baker and Carter cast their last support vote for HR100 (+1.5 on cost of living); Adams and Diaz against.
  await expect.poll(async () => (await surnames(page)).slice(0, 2).sort()).toEqual(["BAKER", "CARTER"]);
});

test("/bills lists the scored bills first and leaves out the procedural rule", async ({ page }) => {
  const res = await page.goto("/bills");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("3 bills");
  await expect(page.locator(".bill-row__title")).toHaveText(["Border Staffing Test Act", "Lower Grocery Prices Test Act", "Unscored Test Act"]);
  await expect(page.getByText("Providing for consideration")).toHaveCount(0);
});

test("/bill/HR100 shows the averaged scores, the sponsor and each chamber's board", async ({ page }) => {
  const res = await page.goto("/bill/HR100");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Lower Grocery Prices Test Act" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Alma Adams" })).toHaveAttribute("href", "/legislator/X000001");
  await expect(page.getByText("Caps grocery price markups.")).toBeVisible();
  await expect(page.getByText(/AI scores averaged: \+2 from claude-opus-5-5, \+1 from typesafe:jev-1\.14/)).toBeVisible();
  await expect(page.getByText("Public Law 118-901")).toBeVisible();
  // Each chamber's board is its last support roll call on the bill (House roll 12, not roll 10).
  const boards = {
    "House board": ["On Motion to Concur in the Senate Amendment, Jun 15, 2023", [["ADAMS NC", "Nay"], ["BAKER TX", "Yea"]]],
    "Senate board": ["On Passage of the Bill, Jun 1, 2023", [["CARTER WA", "Yea"], ["DIAZ FL", "Nay"]]],
  } as const;
  for (const [region, [call, votes]] of Object.entries(boards)) {
    const board = page.getByRole("region", { name: region });
    await expect(board).toContainText(call);
    for (const [member, vote] of votes) {
      const row = board.getByRole("listitem").filter({ has: page.getByRole("link", { name: member }) });
      await expect(row.getByRole("img", { name: vote })).toBeVisible();
    }
  }
});

test("/legislator/X000002 shows the member's tally and scored votes", async ({ page }) => {
  const res = await page.goto("/legislator/X000002");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bob Baker");
  await expect(page.getByText("U.S. House, TX-7")).toBeVisible();
  await expect(page.locator(".member__record")).toContainText(
    "Cast 4 yea or nay votes in the 118th Congress and missed or voted present on 1. 1 of those votes were on scored bills",
  );
  await expect(page.getByText("Lower Grocery Prices Test Act").first()).toBeVisible();
});

test("/method renders", async ({ page }) => {
  const res = await page.goto("/method");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "How a vote becomes a lamp" })).toBeVisible();
});

test("unknown bill and member pages render not-found, marked noindex", async ({ page }) => {
  await page.goto("/bill/HR999");
  await expect(page).toHaveTitle(/Bill not found/);
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await page.goto("/legislator/X999999");
  await expect(page).toHaveTitle(/Member not found/);
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});

// TODO: unknown /bill/<id> and /legislator/<id> answer 200, not 404 (production too, checked 2026-12-02):
// notFound() runs inside the page's <Suspense>, after the 200 shell has streamed. Un-fixme once they return 404.
test.fixme("unknown bill and member pages return 404", async ({ request }) => {
  expect((await request.get("/bill/HR999")).status()).toBe(404);
  expect((await request.get("/legislator/X999999")).status()).toBe(404);
});

test("/api/board returns each member's alignment for the picks", async ({ request }) => {
  const res = await request.get("/api/board?i=cost_of_living,immigration-");
  expect(res.status()).toBe(200);
  const { picks, rows } = await res.json();
  expect(picks).toEqual([
    { slug: "cost_of_living", dir: 1 },
    { slug: "immigration", dir: -1 },
  ]);
  expect(rows.map((r: { name: string; byPick: unknown; overall: unknown }) => [r.name, r.byPick, r.overall])).toEqual([
    ["ADAMS, Alma Test", [{ points: -1.5, possible: 1.5, votes: 1 }, null], { points: -1.5, possible: 1.5, votes: 1 }],
    ["BAKER, Bob Test", [{ points: 1.5, possible: 1.5, votes: 1 }, null], { points: 1.5, possible: 1.5, votes: 1 }],
    ["CARTER, Cora Test", [{ points: 1.5, possible: 1.5, votes: 1 }, { points: 2, possible: 2, votes: 1 }], { points: 3.5, possible: 3.5, votes: 2 }],
    ["DIAZ, Dan Test", [{ points: -1.5, possible: 1.5, votes: 1 }, { points: -2, possible: 2, votes: 1 }], { points: -3.5, possible: 3.5, votes: 2 }],
  ]);
});
