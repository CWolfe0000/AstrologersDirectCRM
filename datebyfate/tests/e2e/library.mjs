// The Reading Library: the approved account can Save and Restore Built-In Text; anyone else is refused.
// Needs a server started with ADMIN_EMAILS=lib-admin@example.com (see the note in README) and DATABASE_URL.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const ADMIN = process.env.LIB_ADMIN_EMAIL ?? "lib-admin@example.com";
const password = "correct-horse-battery";
const browser = await chromium.launch();

async function member(email, name) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup`);
  await page.fill("#name", name); await page.fill("#email", email); await page.fill("#password", password);
  await page.getByRole("button", { name: "Create Account" }).click();
  await page.waitForURL("**/app");
  return page;
}

// An ordinary account is refused: the pages are not found and the sidebar has no link.
const other = await member(`lib-other-${Date.now()}@example.com`, "Other");
const refused = await other.goto(`${BASE}/app/library`);
assert.equal(refused.status(), 404, "an ordinary account must not see the library");
assert.equal(await other.getByRole("link", { name: "Reading Library" }).count(), 0);

// The approved account: sign in (create it on the first run, sign in after).
const ctx = await browser.newContext(); const page = await ctx.newPage();
await page.goto(`${BASE}/signup`);
await page.fill("#name", "Editor"); await page.fill("#email", ADMIN); await page.fill("#password", password);
await page.getByRole("button", { name: "Create Account" }).click();
await page.waitForURL(/\/app|\/signup|\/login/);
if (!/\/app/.test(page.url())) {
  await page.goto(`${BASE}/login`); await page.fill("#email", ADMIN); await page.fill("#password", password);
  await page.getByRole("button", { name: "Sign In" }).click(); await page.waitForURL("**/app**");
}
await page.goto(`${BASE}/app/library`);
await page.getByRole("heading", { level: 1, name: "Reading Library" }).waitFor();
await page.getByRole("link", { name: "Reading Library" }).first().waitFor();

// Open one reading, edit its core, Save, see it on the preview, then Restore.
await page.goto(`${BASE}/app/library?q=${encodeURIComponent("Venus In Pisces")}`);
await page.locator("main a[href*='/app/library/natal.venus.sign.11']").first().click();
await page.waitForURL(/\/app\/library\/natal\.venus\.sign\.11/);
const core = page.locator("textarea[name='core']");
const original = await core.inputValue();
const edited = "An edited reading used only by this check. It stands in for the built-in text for as long as the check runs.";
await core.fill(edited);
await page.getByRole("button", { name: "Save" }).first().click();
await page.getByText(/Saved\./).waitFor();
await page.reload();
assert.equal(await page.locator("textarea[name='core']").inputValue(), edited, "the saved text is shown after a reload");

await page.getByRole("button", { name: "Restore Built-In Text" }).click();
await page.getByText(/The built-in text is back\./).waitFor();
await page.reload();
assert.equal(await page.locator("textarea[name='core']").inputValue(), original, "Restore brings the built-in text back");
await browser.close();
console.log("Library check passed: Save and Restore Built-In Text work for the approved account, and an ordinary account is refused.");
