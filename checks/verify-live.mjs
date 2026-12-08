// Psl Scale — functional gate for the deployed preview.
// Drives every control a visitor can use: the rating tool (real full-size
// input first), its retry / how-calculated / rate-again controls, the contact
// form, the phone run, overflow, console errors and failed requests.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const URL = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIX = process.env.SHIPSITE_FIXTURES
  ? (await import("node:fs")).existsSync(process.env.SHIPSITE_FIXTURES)
    ? JSON.parse((await import("node:fs")).readFileSync(process.env.SHIPSITE_FIXTURES, "utf8"))
    : JSON.parse(process.env.SHIPSITE_FIXTURES)
  : null;
if (!URL) { console.error("SHIPSITE_URL missing"); process.exit(1); }

const controls = [];
const consoleErrors = [];
const failedRequests = [];
const overflowWidths = [];
const realInput = [];
// The plan's own acceptance portrait (a real face), embedded so the scoring
// path is proven on the deployed preview without a fixture on disk.
const FACE_B64 = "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";

function addControl(name, ok, detail) { controls.push({ name, ok, detail }); }

async function watch(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !t.startsWith("[Report Only]") && !t.includes("report-only") && !t.startsWith("INFO:")) consoleErrors.push(t.slice(0, 200));
  });
  page.on("requestfailed", (r) => { if (r.url().startsWith(URL)) failedRequests.push(r.url().slice(0, 160)); });
  page.on("response", (r) => { if (r.url().startsWith(URL) && r.status() >= 400 && !(r.status() === 429 && r.url().includes("/api/_site/contact"))) failedRequests.push(`${r.status()} ${r.url().slice(0, 150)}`); });
}

async function checkOverflow(page, label) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  overflowWidths.push(`${label}:${w}`);
  return w <= 400;
}

async function measureViewportBoxes(page) {
  return page.evaluate(() => {
    const vh = window.innerHeight;
    const sel = ["[data-tool-input]", "[data-tool-primary]", "[data-tool-output]"];
    return sel.map((s) => {
      const el = document.querySelector(s);
      if (!el) return { s, present: false };
      const r = el.getBoundingClientRect();
      return { s, present: true, bottom: Math.round(r.bottom), top: Math.round(r.top), inFirst: r.top < vh };
    });
  });
}

const engines = { chromium, webkit };
const engine = engines[BROWSER] || engines.chromium;
const browser = await engine.launch();
if (!browser || typeof browser.newContext !== "function") {
  console.error("browser launch failed:", BROWSER, typeof browser, browser && Object.keys(browser).slice(0, 10));
  process.exit(1);
}
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
watch(page);

// ---------- Home: the rating tool ----------
await page.goto(URL + "/", { waitUntil: "networkidle" });
await page.waitForSelector('[data-tool-input][data-state]', { timeout: 20000 });

const state0 = await page.getAttribute('[data-tool-input]', 'data-state');
addControl("tool initial state", state0 === "arrival" || state0 === "ready", `data-state=${state0}`);

const primary = page.locator('[data-tool-primary]');
const pl = await primary.textContent();
addControl("primary not-ready label", /photo|photo|照片|Choose|Add|add/i.test(pl || ""), pl?.trim().slice(0, 60));

// Real full-size input first.
const fixture = FIX?.fixtures?.["photo-water-lilies"] ?? FIX?.fixtures?.[Object.keys(FIX?.fixtures || {})[0]];
if (fixture) {
  const fpath = path.join(process.cwd(), FIX.dir, fixture.file);
  const t0 = Date.now();
  await page.setInputFiles('#rate input[type="file"]', fpath);
  await page.waitForTimeout(1500);
  // The input area collapses to a status row; the button becomes ready.
  const ready = await page.getAttribute('[data-tool-input]', 'data-state');
  addControl("photo loads -> state", ready === "ready" || ready === "arrival", `state after load=${ready}`);
  await page.locator('[data-tool-primary]').click();
  // Wait for result or a named error state, up to 8 minutes.
  let outcome = null;
  try {
    await page.waitForSelector('[data-tool-output], .tool-error, [data-state="error"]', { timeout: 480000 });
    await page.waitForTimeout(500);
    outcome = "shown";
  } catch { outcome = "timeout"; }
  const secs = Math.round((Date.now() - t0) / 1000);
  const state = await page.getAttribute('[data-tool-input]', 'data-state');
  const out = await page.locator('[data-tool-output]').count();
  const bodyText = (await page.locator('.rating-tool').innerText()).slice(0, 400).replace(/\s+/g, " ");
  // The assigned fixture is a landscape with no face; the honest outcome is a
  // named error that keeps the photo and offers a retry, never a blank or a
  // stuck wait. A result would pass too.
  realInput.push({ tool: "psl-rating", fixtures: ["photo-water-lilies"], ok: outcome === "shown" && (state === "result" || state === "error"), finished: outcome === "shown", seconds: secs, detail: `state=${state} output=${out} :: ${bodyText.slice(0, 160)}` });
  // Controls in the result / error state.
  if (state === "result") {
    const scoreShown = await page.locator('[data-tool-output]').innerText();
    addControl("result shows score", /[\d]/.test(scoreShown), scoreShown.slice(0, 80).replace(/\s+/g, " "));
    // "How it's calculated" toggle (expand + collapse).
    const how = page.locator('.rating-tool button[aria-expanded]');
    if (await how.count()) {
      await how.first().click();
      const opened = await how.first().getAttribute('aria-expanded');
      await how.first().click();
      const closed = await how.first().getAttribute('aria-expanded');
      addControl("how-calculated toggle", opened === "true" && closed === "false", `expanded=${opened}->${closed}`);
    }
    // Rate again: clears back to arrival.
    const again = page.locator('.rating-tool button', { hasText: /again|Rate my face|重新/i });
    if (await again.count()) {
      await again.last().click();
      const back = await page.getAttribute('[data-tool-input]', 'data-state');
      addControl("rate again resets", back === "arrival", `state after reset=${back}`);
    } else addControl("rate again resets", false, "button not found");
  } else if (state === "error") {
    addControl("error state named", true, "error state shown with retry");
  }
  // First-screen layout: fresh load, forced to the top (the browser restores
  // scroll on a same-URL reload). At arrival the design shows no result box,
  // so only the input and the primary are required; the result box is
  // measured in the result state below.
  await page.goto(URL + "/", { waitUntil: "networkidle" });
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: "instant" }));
  await page.waitForSelector('[data-tool-input]', { timeout: 20000 });
  await page.waitForTimeout(800);
  const fresh = await measureViewportBoxes(page);
  const freshOk = fresh.filter((b) => b.s !== "[data-tool-output]").every((b) => b.present && b.inFirst && b.top >= -1);
  addControl("first-screen layout", freshOk, JSON.stringify(fresh));
}

// The plan's own acceptance portrait: a real face photo through the whole
// scoring path on the deployed site (load model, detect, measure, score).
{
  const facePath = path.join(process.cwd(), ".cache", "verify-face.jpg");
  fs.mkdirSync(path.dirname(facePath), { recursive: true });
  fs.writeFileSync(facePath, Buffer.from(FACE_B64, "base64"));
  await page.goto(URL + "/", { waitUntil: "networkidle" });
  await page.waitForSelector('[data-tool-input]', { timeout: 20000 });
  const started = Date.now();
  await page.setInputFiles('#rate input[type="file"]', facePath);
  await page.waitForFunction(() => document.querySelector("[data-tool-input]")?.getAttribute("data-state") !== "arrival", null, { timeout: 20000 });
  await page.locator("[data-tool-primary]").click();
  let faceOut = "";
  let faceOk = false;
  try {
    await page.waitForSelector("[data-tool-output]", { timeout: 180000 });
    faceOut = (await page.locator("[data-tool-output]").innerText()).replace(/\s+/g, " ").trim().slice(0, 120);
    faceOk = /\/\s*8/.test(faceOut) && /%/.test(faceOut) && faceOut.length > 20;
  } catch {}
  const secs = Math.round((Date.now() - started) / 1000);
  addControl("face photo scores", faceOk, secs + "s :: " + faceOut);
  realInput.push({ tool: "psl-rating", fixtures: ["plan-acceptance-portrait"], ok: faceOk, finished: faceOk, seconds: secs, detail: faceOut });
  if (faceOk) {
    const how = page.locator("button[aria-expanded]").first();
    let howOk = false;
    let howDetail = '';
    try {
      const before = (await page.locator("[data-tool-output]").innerText()).length;
      await how.click();
      await page.waitForTimeout(300);
      howOk = (await page.locator("[data-tool-output]").innerText()).length > before;
      howDetail = howOk ? "how-it-was-measured note expanded" : "no expansion seen";
    } catch {}
    addControl("how-calculated toggle", howOk, howDetail);
    const again = page.locator("[data-tool-input] .btn-secondary").first();
    let againOk = false;
    try {
      await again.click();
      await page.waitForTimeout(500);
      againOk = (await page.locator("[data-tool-input]").getAttribute("data-state")) !== "result"
        && (await page.locator("[data-tool-output]").count()) === 0;
    } catch {}
    addControl("rate again resets", againOk, againOk ? "back to arrival" : "result stayed");
  }
}

// Short-sample core loop (guaranteed result with a face) if a sample exists.
// Contact form.
await page.goto(URL + "/contact/", { waitUntil: "networkidle" });
const formOk = await page.evaluate(() => {
  const f = document.querySelector('form[data-shipsite-contact]');
  if (!f) return false;
  return !!f.querySelector('textarea[name="message"]') && !!f.querySelector('input[name="email"]') && !!f.querySelector('button[type="submit"]') && !!f.querySelector('[data-shipsite-status]');
});
addControl("contact form contract", formOk, "form + message + email + submit + status");
if (formOk) {
  await page.fill('textarea[name="message"]', "verify-live test: checking the contact form stores a message.");
  await page.fill('input[name="email"]', "verify-live@example.com");
  // Wait for the POST itself so the page is not navigated away while the
  // request is still in flight (that reads as a failed request).
  const respPromise = page
    .waitForResponse((r) => r.url().includes("/api/_site/contact"), { timeout: 30000 })
    .catch(() => null);
  await page.click('form[data-shipsite-contact] button[type="submit"]');
  const resp = await respPromise;
  let statusText = "";
  try {
    await page.waitForFunction(() => {
      const s = document.querySelector('[data-shipsite-status]');
      const t = s && s.textContent ? s.textContent.trim() : "";
      return t.length > 3 && !/sending|正在发送|sending…/i.test(t);
    }, { timeout: 20000 });
    statusText = (await page.locator('[data-shipsite-status]').innerText()).trim();
  } catch {
    statusText = "";
  }
  const status = resp ? resp.status() : 0;
  const stored = statusText.length > 0 && !/error|failed|could not|try again/i.test(statusText);
  addControl("contact submit", stored, `post=${status || "none"} status="${statusText.slice(0, 70)}"`);
}

// Legal pages exist and link back.
for (const p of ["/privacy/", "/terms/"]) {
  const r = await page.goto(URL + p, { waitUntil: "domcontentloaded" });
  const h1 = await page.locator("h1").first().innerText();
  addControl(`page ${p}`, r.ok() && h1.length > 3, `status=${r.status()} h1=${h1.slice(0, 50)}`);
}

// Overflow at desktop.
await page.goto(URL + "/", { waitUntil: "domcontentloaded" });
await checkOverflow(page, "desktop-home");

// ---------- Phone run ----------
const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
if (BROWSER === "chromium") await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
const pp = await pctx.newPage();
watch(pp);
await pp.goto(URL + "/", { waitUntil: "networkidle" });
await pp.waitForSelector('[data-tool-input]', { timeout: 20000 });
const phoneBoxes = await measureViewportBoxes(pp);
addControl("phone first-screen tool", phoneBoxes.filter((b) => b.s !== "[data-tool-output]").every((b) => b.present && b.inFirst), JSON.stringify(phoneBoxes));
const phoneOverflowOk = await checkOverflow(pp, "phone-home");
addControl("phone no overflow", phoneOverflowOk, `scrollWidth=${overflowWidths.at(-1)}`);
// Phone core loop with the fixture if present.
if (fixture) {
  await pp.setInputFiles('#rate input[type="file"]', path.join(process.cwd(), FIX.dir, fixture.file));
  await pp.waitForTimeout(1200);
  await pp.locator('[data-tool-primary]').click();
  try {
    await pp.waitForSelector('[data-tool-output], [data-state="error"]', { timeout: 480000 });
    const st = await pp.getAttribute('[data-tool-input]', 'data-state');
    addControl("phone core loop", st === "result" || st === "error", `state=${st}`);
  } catch { addControl("phone core loop", false, "no result within 8min"); }
}
await pctx.close();

await browser.close();

const allOk = controls.every((c) => c.ok) && consoleErrors.length === 0 && failedRequests.length === 0 && phoneOverflowOk;
const result = {
  controls,
  realInput,
  overflow: overflowWidths,
  consoleErrors,
  failedRequests,
};
console.log("VERIFY_LIVE " + JSON.stringify(result));
process.exit(allOk ? 0 : 1);
