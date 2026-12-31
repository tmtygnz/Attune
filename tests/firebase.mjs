import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mockCloud } from "./mock-cloud.mjs";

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
const fixture = await mockCloud(page);
const { email, errors } = fixture;
async function signIn() {
  await page.getByText("Sign in to continue").waitFor();
  assert.equal(await page.locator("nav,main,.setup").count(), 0);
  for (const provider of ["Google", "Apple"]) {
    await page
      .getByRole("button", { name: "Continue with " + provider })
      .waitFor();
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: ".preview/welcome.png" });
  await click("Continue with email");
  await field("Email", email);
  await field("Password", "test-password");
  await page.waitForTimeout(300);
  await page.screenshot({ path: ".preview/login.png" });
  await click("Sign in & sync");
  await page.getByText("Sign in to continue").waitFor({ state: "hidden" });
}
try {
  await page.goto("http://localhost/");
  await signIn();
  await click("My partner’s cycle");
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
  assert.equal(JSON.parse(fixture.raw).payload.settings.name, "Mia");
  assert.ok(fixture.raw.includes("Good"));
  assert.ok(!fixture.raw.includes("test-password"));
  await page.reload();
  await page.getByText("Edit daily check-in", { exact: true }).waitFor();
  await click("Settings");
  await page
    .getByRole("button", { name: /Account & sync/ })
    .first()
    .click();
  await click("Sign out");
  await page.getByText("Sign in to continue").waitFor();
  assert.equal(await page.locator("nav,main,.setup").count(), 0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await signIn();
  await page.getByText("Edit daily check-in", { exact: true }).waitFor();
  await click("Settings");
  const other = JSON.parse(fixture.raw);
  other.payload.settings.name = "Remote";
  fixture.raw = JSON.stringify(other);
  await page.getByLabel("Dark mode").click();
  await page.getByText("Choose which records to keep").click();
  assert.equal(JSON.parse(fixture.raw).payload.theme, "light");
  await click("Replace device records with cloud copy");
  await click("Sync now");
  await click("Close");
  assert.equal(
    await page.getByLabel("Her name", { exact: true }).inputValue(),
    "Remote",
  );
  await field("Invite code", "1234 5678 90ab cdef");
  await click("Link accounts");
  await page.getByText("Linked with your partner").waitFor();
  const profile = page.getByLabel("Her name", { exact: true });
  await page.waitForTimeout(350);
  assert.equal(await profile.inputValue(), "Linked");
  await page.reload();
  await click("Settings");
  await click("Disconnect");
  await click("Disconnect now");
  await page.getByLabel("Invite code").waitFor();
  assert.equal(await profile.inputValue(), "Remote");
  await click("Account & sync " + email);
  await click("Sign out");
  await page.getByText("Sign in to continue").waitFor();
  await page.addInitScript(() => {
    window.CapacitorCustomPlatform = { name: "android" };
    window.Capacitor = {
      PluginHeaders: [
        {
          name: "FirebaseAuthentication",
          methods: [{ name: "signInWithGoogle", rtype: "promise" }],
        },
      ],
      nativePromise: async (plugin, method, options) => {
        if (method !== "signInWithGoogle") throw Error(method);
        if (options.useCredentialManager) throw Error("Cancelled");
        return { credential: { idToken: "mock-google-id-token" } };
      },
    };
  });
  await page.reload();
  await click("Continue with Google");
  await click("Try alternate Google picker");
  await page.getByText("Edit daily check-in", { exact: true }).waitFor();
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
