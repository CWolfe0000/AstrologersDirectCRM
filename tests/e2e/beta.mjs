/**
 * Beta readiness: the dashboard's Getting Started checklist, the beta surveys
 * (sign-up questions, the two-weekly check-in, the end-of-beta survey the
 * admin opens), the welcome emails (days 0, 2, 5, 10; steps already done are
 * skipped), and the admin's beta numbers and survey results.
 *   node tests/e2e/beta.mjs   (server with ADMIN_EMAILS=admin-e2e@example.com, CRON_SECRET=ci-only-cron-secret)
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { Client } = require("pg");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const CRON = process.env.CRON_SECRET || "ci-only-cron-secret";
const ADMIN = "admin-e2e@example.com";
const db = new Client({ connectionString: process.env.DATABASE_URL || "postgres://postgres@localhost:5432/astrologersdirect" });
await db.connect();
const stamp = Date.now().toString(36);
const errors = [];
const step = (s) => console.log("•", s);
const email = `beta-${stamp}@example.com`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push("app: " + e.message));
const call = (p, url, init) => p.evaluate(async ({ url, init }) => { const r = await fetch(url, init ? { ...init, headers: { "Content-Type": "application/json" } } : undefined); return { status: r.status, body: await r.json().catch(() => null) }; }, { url, init });
const mail = async (to) => (await db.query('select subject, body from outbox where "to"=$1 order by created_at', [to])).rows;
const cron = async () => (await fetch(`${BASE}/api/cron/reminders`, { headers: { Authorization: `Bearer ${CRON}` } })).json();

step("a new astrologer, set up");
await page.goto(BASE + "/auth/signup");
await page.fill("#fn", "Vera");
await page.fill("#em", email);
await page.fill("#pw", "beta-pass-12345");
await page.check('input[type="checkbox"][required]');
await page.click('button[type="submit"]');
await page.waitForURL(/verify/);
const st = (await call(page, "/api/v1/bootstrap?view=app")).body;
await call(page, "/api/v1/settings", { method: "PUT", body: JSON.stringify({ practitioner: { ...st.practitioner, name: "Vera Sol", onboarding: { step: 6, done: true } }, defaults: st.defaults }) });

step("welcome email on day 0; day 2 nudges clients; a step already done is skipped");
let r = await cron();
assert.ok(r.welcome >= 1, JSON.stringify(r));
assert.ok((await mail(email)).some((m) => m.subject === "Welcome to AstrologersDirect ✨" && /Stop them:/.test(m.body)));
assert.ok((await mail(email)).some((m) => m.subject === "Welcome to AstrologersDirect ✨" && /P\.S\. Today’s Moon is (the|a) [A-Za-z ]+ in [A-Z][a-z]+ /.test(m.body)), "today's Moon");
await cron();
assert.equal((await mail(email)).filter((m) => m.subject.startsWith("Welcome")).length, 1, "sent once");
await db.query("update users set created_at = now() - interval '3 days' where email=$1", [email]);
await cron();
assert.ok((await mail(email)).some((m) => m.subject === "Bring Your Clients Into AstrologersDirect"));
await db.query("update users set created_at = now() - interval '11 days' where email=$1", [email]);
await cron();
const subjects = (await mail(email)).map((m) => m.subject);
assert.ok(subjects.includes("What Would You Love to See Next?"));
assert.ok(!subjects.includes("Put Your Booking Link in Your Bio"), "the day-5 email isn't sent late");
const { rows: [{ welcome_sent }] } = await db.query("select welcome_sent from users where email=$1", [email]);
assert.equal(welcome_sent, 4);

step("the feedback email's link opens Suggest a Feature in the app");
assert.ok((await mail(email)).some((m) => m.subject === "What Would You Love to See Next?" && /\/app\?suggest=1/.test(m.body)));
await page.goto(BASE + "/app?suggest=1");
await page.getByRole("button", { name: "Send Suggestion" }).waitFor();
assert.ok(!page.url().includes("suggest="), "the address is tidied");
await page.keyboard.press("Escape");

step("Getting Started: five steps; copying the page link ticks one");
await page.goto(BASE + "/app");
await page.getByRole("heading", { name: "Getting Started" }).waitFor();
await page.getByText("0 of 5 done").waitFor();
await page.getByRole("button", { name: "Copy Link" }).click();
await page.getByText("1 of 5 done").waitFor();
if (SHOTS) await page.screenshot({ path: `${SHOTS}/beta-dashboard.png`, fullPage: true });

step("the sign-up survey: required answers, then thanks");
await page.getByRole("heading", { name: "Tell Us About Your Practice" }).waitFor();
assert.equal((await call(page, "/api/v1/surveys", { method: "POST", body: JSON.stringify({ survey: "signup", answers: { years: "1–3 years" } }) })).status, 422, "incomplete");
await page.getByRole("button", { name: "Answer Now" }).click();
await page.getByRole("button", { name: "4–10 years" }).click();
await page.getByRole("button", { name: "6–15", exact: true }).click();
await page.getByRole("button", { name: "Traditional or Hellenistic" }).click();
await page.getByRole("button", { name: "Horary" }).click();
await page.getByRole("button", { name: "Solar Fire" }).click();
await page.getByRole("button", { name: "$20–50" }).click();
await page.getByLabel(/most frustrating part/).fill("Juggling five different tools.");
await page.getByRole("button", { name: "Mac" }).click();
if (SHOTS) await page.screenshot({ path: `${SHOTS}/beta-survey.png`, fullPage: true });
await page.getByRole("button", { name: "Send Answers" }).click();
await page.getByText("Your answers help decide what we build next.").waitFor();
assert.equal((await call(page, "/api/v1/surveys")).body.survey, null, "nothing more due today");

step("two weeks later: the check-in; Later puts it off");
await db.query("update survey_responses set created_at = now() - interval '15 days' where user_id = (select id from users where email=$1)", [email]);
assert.equal((await call(page, "/api/v1/surveys")).body.survey.id, "pulse");
await call(page, "/api/v1/surveys", { method: "POST", body: JSON.stringify({ survey: "pulse", later: true }) });
assert.equal((await call(page, "/api/v1/surveys")).body.survey, null);
await db.query("update survey_responses set created_at = now() - interval '4 days' where skipped = 1 and user_id = (select id from users where email=$1)", [email]);
assert.equal((await call(page, "/api/v1/surveys")).body.survey.id, "pulse", "back after the snooze");
assert.equal((await call(page, "/api/v1/surveys", { method: "POST", body: JSON.stringify({ survey: "pulse", answers: { ease: 4, next: "Harmonic charts" } }) })).status, 200);

step("admin: beta numbers, survey answers and CSV, and opening the end-of-beta survey");
await db.query("delete from practices where id in (select practice_id from users where email=$1)", [ADMIN]);
const adminPage = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
adminPage.on("pageerror", (e) => errors.push("admin: " + e.message));
await adminPage.goto(BASE + "/auth/signup");
await adminPage.fill("#fn", "Admin");
await adminPage.fill("#em", ADMIN);
await adminPage.fill("#pw", "admin-test-pass-1");
await adminPage.check('input[type="checkbox"][required]');
await adminPage.click('button[type="submit"]');
await adminPage.waitForURL(/verify/);
await db.query("update users set totp_enabled_at=now() where email=$1", [ADMIN]);
assert.equal((await call(page, "/api/admin/beta")).status, 404, "only the admin");
const m = (await call(adminPage, "/api/admin/beta")).body;
assert.ok(m.astrologers.total >= 2 && m.astrologers.active >= 1 && m.funnel.setup >= 1 && m.surveys.signup >= 1 && m.surveys.pulse >= 1, JSON.stringify(m));
const res = (await call(adminPage, "/api/admin/surveys?survey=signup")).body;
assert.ok(res.responses.some((x) => x.email === email && x.answers.frustration === "Juggling five different tools."));
const csv = await adminPage.evaluate(async () => (await fetch("/api/admin/surveys?survey=signup&format=csv")).text());
assert.match(csv.split("\n")[0], /^Date,Name,Email,How long have you practiced/);
assert.ok(csv.includes("Traditional or Hellenistic; Horary"));
await adminPage.goto(BASE + "/app/admin");
await adminPage.getByRole("heading", { name: "Beta at a Glance" }).waitFor();
await adminPage.getByRole("heading", { name: "Beta Surveys" }).waitFor();
await adminPage.getByRole("switch", { name: /Open the End-of-Beta Survey/ }).click();
await adminPage.getByText("End-of-Beta Survey Open").waitFor();
if (SHOTS) await adminPage.screenshot({ path: `${SHOTS}/beta-admin.png`, fullPage: true });

step("the end-of-beta survey reaches astrologers");
assert.equal((await call(page, "/api/v1/surveys")).body.survey.id, "final");
const final = { disappointed: "Very disappointed", recommend: 9, used: ["Charts", "Booking page"], top: "Charts, booking, portal", tooCheap: 10, bargain: 25, expensive: 50, tooExpensive: 90, plan: "Professional ($39/mo)", quote: "Yes, first name only" };
assert.equal((await call(page, "/api/v1/surveys", { method: "POST", body: JSON.stringify({ survey: "final", answers: final }) })).status, 200);
assert.equal((await call(page, "/api/v1/surveys")).body.survey, null);
const m2 = (await call(adminPage, "/api/admin/beta")).body;
assert.ok(m2.surveys.final >= 1 && m2.surveys.veryDisappointed >= 1);
await call(adminPage, "/api/admin/surveys", { method: "PUT", body: JSON.stringify({ finalOpen: false }) });

assert.deepEqual(errors, []);
await browser.close();
await db.end();
console.log("beta: all checks passed");
