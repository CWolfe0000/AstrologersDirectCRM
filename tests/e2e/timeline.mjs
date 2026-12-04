/**
 * Convergence timeline: Swiss Ephemeris contacts, busy periods, detail panel,
 * hand-off to a timing chart with a prefilled observation, and API validation.
 *   node tests/e2e/timeline.mjs   (production server running with SWISS_EPHEMERIS_LICENSE=staging)
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const step = (s) => console.log("•", s);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

step("sign up and load sample data");
const stamp = Date.now().toString(36);
await page.goto(BASE + "/auth/signup");
await page.fill("#fn", "Timeline");
await page.fill("#em", `timeline-${stamp}@example.com`);
await page.fill("#pw", "timeline-password-123");
await page.check('input[type="checkbox"][required]');
await page.click('button[type="submit"]');
await page.waitForURL(/verify/);
assert.equal((await page.evaluate(() => fetch("/api/v1/sample-data", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.status))), 200);

const call = (body) =>
  page.evaluate((b) => fetch("/api/v1/timeline", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, json: await r.json() })), body);
const boot = await page.evaluate(() => fetch("/api/v1/bootstrap?view=app").then((r) => r.json()));
const amelia = boot.people.find((p) => p.id === "c1");

step("API: a year of contacts from Swiss Ephemeris");
const res = await call({ birth: amelia.birth, settings: boot.defaults, from: "2027-01-01", to: "2027-12-31", options: { transitBodies: ["saturn", "jupiter", "pluto"] } });
assert.equal(res.status, 200, JSON.stringify(res.json).slice(0, 300));
const tl = res.json.timeline;
assert.equal(res.json.engine.id, "swiss");
assert.equal(tl.days.length, 365);
assert.ok(tl.contacts.length > 10);
assert.ok(tl.contacts.some((c) => c.technique === "transit") && tl.contacts.some((c) => c.technique === "solar-arc"));
// Every transit hit is inside the range, numbered in order, and inside its window.
for (const c of tl.contacts.filter((x) => x.technique === "transit")) {
  const ex = c.windows.flatMap((w) => w.exacts);
  assert.deepEqual(ex.map((e) => e.pass), ex.map((_, i) => i + 1), c.id);
  for (const w of c.windows) for (const e of w.exacts) assert.ok(e.utc >= w.start && e.utc <= w.end, c.id);
}
// Swiss's eclipse search labels the 2027 eclipses (Feb 6 annular solar, Aug 2 total solar).
const ecl = tl.lunations.filter((l) => l.eclipse);
assert.ok(ecl.some((l) => l.utc.startsWith("2027-02-06") && /annular solar/.test(l.eclipse)), JSON.stringify(ecl));
assert.ok(ecl.some((l) => l.utc.startsWith("2027-08-02") && /total solar/.test(l.eclipse)));
assert.ok(ecl.every((l) => !l.eclipseApproximate));

step("API: validation");
assert.equal((await call({ birth: amelia.birth, settings: boot.defaults, from: "2027-01-01", to: "2031-01-01" })).status, 422);
assert.equal((await call({ birth: amelia.birth, settings: boot.defaults, from: "2027-05-01", to: "2027-01-01" })).status, 422);
assert.equal((await call({ birth: amelia.birth, settings: boot.defaults, from: "2027-01-01", to: "2027-02-01", options: { orbs: { transit: 50, directed: 1, lunation: 1, eclipse: 1 } } })).status, 422);

step("page: four views of the same contacts");
await page.goto(BASE + "/app/timeline?client=c1");
await page.getByRole("heading", { name: "Client Activation" }).waitFor({ timeout: 30000 });
assert.deepEqual(await page.getByRole("tablist", { name: "Timeline Views" }).getByRole("tab").allInnerTexts(), ["Now", "Patterns", "Periods", "Contacts"]);
assert.ok(!(await page.getByRole("heading", { name: "Busiest Periods" }).isVisible()), "one view at a time");
await page.getByRole("tab", { name: "Contacts", exact: true }).click();
await page.getByRole("tab", { name: "Background Cycles" }).click();
await page.getByRole("heading", { name: "Background Influences" }).waitFor();
await page.getByRole("tab", { name: "Every Contact" }).click();
await page.getByRole("tab", { name: "Periods", exact: true }).click();
assert.match(page.url(), /view=periods/);

step("page: busy periods, rows");
await page.getByRole("heading", { name: "Busiest Periods" }).waitFor({ timeout: 30000 });
assert.equal(await page.getByRole("img", { name: /Convergence from/ }).count(), 0, "the intensity strip is gone");
const rows = page.locator("li > button[data-contact]");
const total = await rows.count();
assert.ok(total > 20, `rows: ${total}`);

step("page: focusing a busy period filters the rows");
await page.locator("section[aria-labelledby=tl-conv] button[aria-pressed]").first().click();
await page.getByText(/^Showing the short-term contacts in orb/).waitFor();
assert.ok((await rows.count()) < total);
await page.getByRole("button", { name: "Show All", exact: true }).click();

step("page: turning off techniques recalculates");
await page.getByLabel("Progressions").uncheck();
await page.getByLabel("Solar Arcs").uncheck();
await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && ![...document.querySelectorAll("li > button[data-contact]")].some((b) => /^(progressed|solar-arc):/.test(b.dataset.contact || "")), null, { timeout: 30000 });

step("orbs: change for this view, save as the practice default, persists on the server");
await page.getByRole("button", { name: /Bodies, Aspects & Orbs/ }).click();
const transitOrb = page.getByLabel("Transits orb", { exact: true });
await transitOrb.fill("1.5");
await transitOrb.press("Enter");
await page.getByText("Changed for this view only.").waitFor();
await page.getByLabel("Different transit orb for each planet").check();
const plutoOrb = page.getByLabel("Pluto transit orb");
await plutoOrb.fill("2");
await plutoOrb.press("Enter");
await page.getByRole("button", { name: "Save as My Defaults" }).click();
await page.getByText("These are your saved defaults.").waitFor();
await page.keyboard.press("Escape");
await page.waitForTimeout(1500);
await page.waitForFunction(() => document.body.innerText.includes("All Changes Saved"), null, { timeout: 15000 });
const saved = await page.evaluate(() => fetch("/api/v1/bootstrap?view=app").then((r) => r.json()));
assert.deepEqual(saved.defaults.timeline.orbs, { transit: 1.5, directed: 1, lunation: 3, eclipse: 5 });
assert.deepEqual(saved.defaults.timeline.transitOrbs, { pluto: 2 });
await page.goto(BASE + "/app/settings?section=timeline");
assert.equal(await page.getByLabel("Transits orb", { exact: true }).inputValue(), "1.5");
assert.equal(await page.getByLabel("Pluto transit orb").inputValue(), "2");
await page.getByRole("button", { name: "Restore Defaults" }).last().click();
await page.waitForTimeout(1500);
await page.waitForFunction(() => document.body.innerText.includes("All Changes Saved"), null, { timeout: 15000 });
assert.equal((await page.evaluate(() => fetch("/api/v1/bootstrap?view=app").then((r) => r.json()))).defaults.timeline.orbs.transit, 1);
await page.goto(BASE + "/app/timeline?client=c1&view=contacts");
await page.locator("li > button[data-contact]").first().waitFor({ timeout: 30000 });

step("detail panel → observation on a timing chart");
await page.locator('li > button[data-contact="transit:pluto:conjunction:moon"]').click();
const dialog = page.getByRole("dialog");
await dialog.getByText(/Pass 1 of/).first().waitFor();
await dialog.getByRole("button", { name: /Add Observation/ }).click();
await page.waitForURL(/\/app\/charts\/[^?]+\?note=1/);
await page.getByText("Pluto conjunct natal Moon").first().waitFor();
await page.getByText(/Belongs to the timing chart/).waitFor();

step("open chart at a date");
await page.goto(BASE + "/app/timeline?client=c1&view=contacts");
await page.locator("li > button[data-contact]").first().waitFor({ timeout: 30000 });
await rows.first().click();
await page.getByRole("dialog").getByRole("button", { name: /Open Chart at/ }).click();
await page.waitForURL(/\/app\/charts\/[^?]+\?date=\d{4}-\d{2}-\d{2}/);
const date = new URL(page.url()).searchParams.get("date");
assert.equal(await page.locator('input[type="date"]').first().inputValue(), date);

step("sensitive points: degrees that reach several natal points, sourced and timed");
await page.goto(BASE + "/app/timeline?client=c1&view=patterns");
const sp = page.getByRole("list", { name: "Sensitive Points" });
await sp.waitFor({ timeout: 30000 });
assert.ok((await sp.locator("> li").count()) >= 2, "several sensitive points listed");
await sp.locator("> li button").first().click();
await sp.getByText(/What a Planet at .* Touches/).waitFor();
await sp.getByRole("columnheader", { name: "Orb From This Degree" }).waitFor();
await sp.getByText("When It Is Triggered").waitFor();
const foundBefore = await page.getByText(/\d+ Found/).first().innerText();
await page.getByRole("tab", { name: "All Major Aspects" }).click();
await page.waitForTimeout(300);
assert.notEqual(await page.getByText(/\d+ Found/).first().innerText(), foundBefore, "more aspects, more points");
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sensitive-points.png`, fullPage: true });

step("patterns forming: layers switch on and off, each pattern with dates and its orbs");
const pf = page.getByRole("list", { name: "Patterns Forming" });
const pcall = (body) => page.evaluate((b) => fetch("/api/v1/astro/patterns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, body: await r.json() })), body);
const layerBtn = (name) => page.getByRole("group", { name: "Layers" }).getByRole("button", { name, exact: true });
assert.deepEqual(await Promise.all(["Natal", "Progressed", "Solar Arc", "Transits"].map((n) => layerBtn(n).getAttribute("aria-pressed"))), ["true", "true", "true", "false"]);
// Natal alone: the chart's own patterns, always in place.
await layerBtn("Progressed").click();
await layerBtn("Solar Arc").click();
await page.getByLabel("Pattern Orb").selectOption("3");
await pf.getByText("Always in Place").first().or(page.getByText(/No patterns between these layers/)).waitFor({ timeout: 30000 });
const natalOnly = await pcall({ birth: amelia.birth, settings: boot.defaults, from: "2026-01-01", to: "2027-01-01", layers: ["natal"], orb: 5, crossOnly: false });
assert.ok(natalOnly.status === 200 && natalOnly.body.patterns.windows.every((w) => w.fixed && w.layers.join() === "natal"));
// Transits layered on: patterns that mix the two, dated.
await page.getByLabel("Pattern Orb").selectOption("1.5");
await layerBtn("Transits").click();
await pf.getByText(/Transiting /).first().waitFor({ timeout: 60000 });
await pf.locator("> li button").first().click();
await pf.getByText("Aspects and Orbs").waitFor();
const mixed = await pcall({ birth: amelia.birth, settings: boot.defaults, from: "2026-01-01", to: "2027-01-01", layers: ["natal", "transit"], orb: 1.5, crossOnly: true });
assert.ok(mixed.body.patterns.windows.length > 0 && mixed.body.patterns.windows.every((w) => w.layers.length === 2 && w.start <= w.peak && w.peak <= w.end && w.maxOrb <= 1.5));
assert.equal((await pcall({ birth: amelia.birth, settings: boot.defaults, from: "2020-01-01", to: "2027-01-01", layers: ["transit"], orb: 1.5, crossOnly: false })).status, 422, "transits: three years at most");
// Past patterns sit in their own section, closed until asked for.
assert.equal(await pf.getByText("Past", { exact: true }).count(), 0, "no past rows among the current ones");
const pastBtn = page.getByRole("button", { name: /^Past Patterns/ });
if (await pastBtn.count()) {
  assert.equal(await pastBtn.getAttribute("aria-expanded"), "false");
  await pastBtn.click();
  await page.getByRole("list", { name: "Past Patterns" }).getByText("Past", { exact: true }).first().waitFor();
  await pastBtn.click();
}
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/patterns-forming.png`, fullPage: true });
// View Chart opens the Multi-Wheel on the tightest date with one of the pattern's points selected.
await pf.getByRole("link", { name: "View Chart" }).click();
await page.waitForURL(/\/app\/timeline\/wheel\?/);
const wq = new URL(page.url()).searchParams;
assert.ok(wq.get("rings").startsWith("natal.c1~") && /^[0-3]:[a-z]+$/.test(wq.get("sel")) && /^\d{4}-\d{2}-\d{2}$/.test(wq.get("date")), page.url());
await page.getByRole("button", { name: "Show All" }).waitFor({ timeout: 30000 });
await page.getByText(/^For /).first().waitFor();

step("multi-wheel: up to four rings of any kind, close contacts, triggers, stepping and playing");
await page.goto(BASE + "/app/timeline/wheel?client=c1&date=2026-11-18");
await page.getByRole("heading", { name: "Close Contacts" }).waitFor();
await page.getByRole("heading", { name: "Triggers Now" }).waitFor();
assert.equal(await page.getByLabel("Date and Time").inputValue(), "2026-11-18T12:00");
// Four rings: natal, progressions, solar arcs and transits.
await page.getByRole("button", { name: "Natal, Progressions, Solar Arcs + Transits" }).click();
assert.equal(await page.getByLabel("Ring 4 chart type").inputValue(), "transits");
await page.getByRole("list", { name: "Close Contacts" }).getByText(/Solar Arc /).first().waitFor({ timeout: 30000 });
assert.ok(new URL(page.url()).searchParams.get("rings").startsWith("natal.c1~progressed.c1~solar-arc.c1~transits"), "the view is in the address");
// Points with a close contact are ringed on the wheel.
assert.ok((await page.locator("[data-lit]").count()) > 0);
// A second person and a composite ring.
await page.getByLabel("Ring 3 chart type").selectOption("composite");
await page.getByLabel("Ring 3 second person").waitFor();
await page.getByText(/& .* · Composite/).first().waitFor({ timeout: 30000 });
// Step by the hour until the Moon (or another fast planet) sets something off.
await page.getByRole("button", { name: "Natal + Transits" }).click();
await page.getByRole("tab", { name: "Hour" }).click();
let found = false;
for (let i = 0; i < 48 && !found; i++) {
  await page.getByRole("button", { name: "Forward one hour" }).click();
  await page.waitForTimeout(250);
  found = (await page.getByRole("list", { name: "Triggers" }).count()) > 0;
}
assert.ok(found, "a fast-planet trigger within two days");
assert.ok((await page.locator('[data-lit="trigger"]').count()) > 0, "the trigger is shown in gold on the wheel");
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/multiwheel.png`, fullPage: true });
// Progressed Stations: Saturn stationed retrograde about April 10, 1988 at 2°33′ Capricorn, 27 days after Amelia's
// birth (Mar 14, 1988), so her progressed Saturn turns retrograde 27 years into her life, in 2015.
const st = await page.evaluate(async () => (await fetch("/api/v1/astro/stations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ birth: { date: "1988-03-14", time: "07:42", timeAccuracy: "exact", place: "Portland", lat: 45.52, lon: -122.68, tz: "America/Los_Angeles" }, settings: { zodiac: "tropical", houseSystem: "placidus" } }) })).json());
const sat = st.stations.find((x) => x.body === "saturn" && x.turns === "retrograde");
assert.ok(sat && sat.date >= "2015-01-01" && sat.date <= "2016-03-01" && Math.abs(sat.lon - 272.5) < 0.5, JSON.stringify(sat));
console.log("   progressed Saturn turns retrograde", sat.date);
await page.getByRole("button", { name: "Natal, Progressions, Solar Arcs + Transits" }).click();
await page.getByRole("heading", { name: "Progressed Stations" }).waitFor();
// Her nearest station (Saturn, 2015) is more than ten years before this date, so the card says so.
await page.getByText("No progressed planet turns in the ten years before or thirty after this date.").waitFor({ timeout: 30000 });
await page.getByLabel("Date and Time").fill("2016-01-01T12:00");
await page.getByRole("list", { name: "Progressed Stations" }).getByText("Progressed Saturn turns retrograde").waitFor({ timeout: 30000 });
await page.getByRole("button", { name: "Play" }).click();
const before = await page.getByLabel("Date and Time").inputValue();
await page.waitForFunction((b) => document.querySelector('input[type="datetime-local"]').value > b, before, { timeout: 30000 });
await page.getByRole("button", { name: "Pause" }).click();

step("client profile: a lifetime of planets on the angles");
const life = await page.evaluate(async (birth) => (await fetch("/api/v1/astro/life-angles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ birth, settings: { zodiac: "tropical", houseSystem: "placidus" } }) })).json(), amelia.birth);
const kinds = new Set(life.events.map((e) => e.kind));
assert.deepEqual([...kinds].sort(), ["progressed", "solar-arc", "station", "transit"], JSON.stringify([...kinds]));
assert.ok(life.events.some((e) => e.kind === "transit" && e.body === "saturn" && e.angle === "Ascendant" && e.dates[0] >= "2027-06-01" && e.dates[0] <= "2028-12-31"), "transiting Saturn reaches her Ascendant around 2028");
assert.ok(life.events.every((e, i, a) => i === 0 || a[i - 1].dates[0] <= e.dates[0]), "in date order");
await page.goto(BASE + "/app/clients/c1");
await page.getByRole("heading", { name: "Life Map: Planets on the Angles" }).waitFor({ timeout: 30000 });
await page.getByRole("listitem", { name: /Transiting Saturn conjunct Ascendant/ }).first().waitFor({ timeout: 30000 });
// The whole life on one short list, youngest first; Jupiter and the progressed Moon (too frequent) are left out.
assert.ok(!life.events.some((e) => (e.kind === "transit" && e.body === "jupiter") || (e.kind === "progressed" && e.body === "moon")));
assert.ok(life.events.length < 50, `${life.events.length} events`);
assert.match(await page.locator('[aria-label="Life Map"] li').first().getAttribute("aria-label"), /^Age [0-4],/);
await page.getByRole("button", { name: "Stations", exact: true }).click();
await page.getByRole("listitem", { name: /Progressed Saturn turns retrograde/ }).waitFor();
await page.getByRole("button", { name: "All", exact: true }).click();
// A line opens to its orb, the aspects the planet makes meanwhile, and eclipses.
const satAsc = life.events.find((e) => e.kind === "transit" && e.body === "saturn" && e.angle === "Ascendant" && e.dates[0] >= "2027-06-01");
const det = await page.evaluate(async ([birth, event]) => (await fetch("/api/v1/astro/life-detail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ birth, settings: { zodiac: "tropical", houseSystem: "placidus" }, event }) })).json(), [amelia.birth, { kind: satAsc.kind, body: satAsc.body, angle: satAsc.angle, dates: satAsc.dates }]);
assert.ok(det.detail.window.start < satAsc.dates[0] && det.detail.window.end > satAsc.dates[satAsc.dates.length - 1], "in orb before the first exact date and after the last");
assert.ok(det.detail.aspects.every((x) => (x.exact.length || x.closestOrb <= 1) && x.id !== "asc"), "aspects exact or within the orb; the angle itself is not repeated");
assert.ok(det.detail.aspects.some((x) => x.layer === "natal") && det.detail.aspects.every((x) => !(x.layer === "transit" && x.id === "saturn")));
const row = page.getByRole("listitem", { name: /Transiting Saturn conjunct Ascendant/ }).filter({ hasText: satAsc.dates[0].slice(0, 4) }).first();
await row.getByRole("button").first().click();
const region = page.getByRole("region", { name: /Transiting Saturn conjunct Ascendant: Details/ });
await region.getByText("In Orb (1°)").waitFor({ timeout: 30000 });
await region.getByText("Aspects It Makes While in Orb").waitFor();
await region.getByText(/Eclipses on the Angle Meanwhile/).waitFor();
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/life-map.png`, fullPage: true });

assert.deepEqual(errors, []);
await browser.close();
console.log("✓ timeline");
