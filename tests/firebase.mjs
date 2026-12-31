import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const browser = await chromium.launch(
  process.platform === "win32" ? { channel: "msedge" } : {},
);
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
page.setDefaultTimeout(10000);
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const field = (name, value) =>
  page.getByLabel(name, { exact: true }).fill(value);
const uid = "sample",
  email = "example@example.test",
  now = Math.floor(Date.now() / 1000);
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const idToken = [
  encode({ alg: "none" }),
  encode({
    sub: uid,
    user_id: uid,
    email,
    iat: now,
    exp: now + 3600,
    auth_time: now,
  }),
  "test",
].join(".");
let raw = "";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/*", async (route) => {
  const req = route.request(),
    url = new URL(req.url());
  if (url.origin === "http://localhost") {
    const root = path.resolve(".preview/firebase-test");
    const file = path.resolve(
      root,
      url.pathname === "/" ? "index.html" : url.pathname.slice(1),
    );
    return file.startsWith(root + path.sep) && fs.existsSync(file)
      ? route.fulfill({ path: file })
      : route.abort();
  }
  const reply = (json) =>
    route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
  if (url.hostname === "identitytoolkit.googleapis.com") {
    if (url.pathname.endsWith(":lookup"))
      return reply({ users: [{ localId: uid, email, emailVerified: true }] });
    return reply({
      idToken,
      localId: uid,
      email,
      refreshToken: "sample",
      expiresIn: "3600",
    });
  }
  if (url.hostname === "firestore.googleapis.com") {
    const body = req.postDataJSON(),
      time = new Date().toISOString();
    if (url.pathname.endsWith(":batchGet")) {
      const name = body.documents[0];
      assert.ok(name.endsWith("/users/sample"));
      return reply([
        raw
          ? {
              found: {
                name,
                fields: { records: { stringValue: raw } },
                updateTime: time,
                createTime: time,
              },
              readTime: time,
            }
          : { missing: name, readTime: time },
      ]);
    }
    if (url.pathname.endsWith(":commit")) {
      for (const w of body.writes)
        if (w.update) raw = w.update.fields.records.stringValue;
      return reply({
        commitTime: time,
        writeResults: body.writes.map(() => ({ updateTime: time })),
      });
    }
  }
  errors.push(url.hostname + url.pathname);
  return route.abort();
});
async function signIn() {
  await click("Sign in to sync");
  for (const provider of ["Google", "Apple"]) {
    await page.getByRole("button", { name: "Continue with " + provider }).waitFor();
  }
  await field("Email", email);
  await field("Password", "test-password");
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".preview/login.png" });
  await click("Sign in & sync");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}
try {
  await page.goto("http://localhost/");
  await signIn();
  await field("Her name or nickname", "Mia");
  for (const name of [
    "Continue",
    "Yesterday",
    "Continue",
    "Still bleeding",
    "Continue",
    "Regular",
    "Show predictions",
    "Daily check-in",
    "Good",
    "Done",
  ])
    await click(name);
  await page.waitForTimeout(2200);
  assert.equal(JSON.parse(raw).payload.settings.name, "Mia");
  assert.ok(raw.includes("Good"));
  assert.ok(!raw.includes("test-password"));
  await page.reload();
  await page.getByText("Edit daily check-in", { exact: true }).waitFor();
  await click("Settings");
  await page
    .getByRole("button", { name: /Account & sync/ })
    .first()
    .click();
  await click("Sign out");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await signIn();
  await page.getByText("Edit daily check-in", { exact: true }).waitFor();
  await click("Settings");
  const other = JSON.parse(raw);
  other.payload.settings.name = "Remote";
  raw = JSON.stringify(other);
  await page.getByLabel("Dark mode").click();
  await page.getByText("Choose which records to keep").click();
  assert.equal(JSON.parse(raw).payload.theme, "light");
  await click("Replace device records with cloud copy");
  await click("Sync now");
  await click("Close");
  assert.equal(await page.getByLabel("Her name", {exact:true}).inputValue(), "Remote");
  assert.deepEqual(errors, []);
  console.log(
    "Mock Firebase sign-in, upload, reload, sign-out and restore passed",
  );
} catch (e) {
  console.log(errors, (await page.innerText("body")).slice(0, 450));
  throw e;
} finally {
  await browser.close();
}
