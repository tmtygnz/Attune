import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { mockCloud } from "./mock-cloud.mjs";
const browser = await chromium.launch(
  process.platform === "win32" ? { channel: "msedge" } : {},
);
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.setDefaultTimeout(10000);
mkdirSync(".preview", { recursive: true });
const shot = async (name) => {
  await page.waitForTimeout(name === "setup" ? 1150 : 450);
  await page.screenshot({ path: ".preview/" + name + ".png" });
};
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const label = (name) => page.getByLabel(name, { exact: true });
const text = (s) => page.getByText(s, { exact: true }).first();
let raw = "";
try {
  const fixture = await mockCloud(page);
  async function login() {
    await label("Email").fill(fixture.email);
    await label("Password").fill("sample-password");
    await click("Sign in & sync");
  }
  await page.goto("http://localhost/");
  await click("Create account");
  await label("Your name").fill("Alex");
  await label("Email").fill(fixture.email);
  await label("Password").fill("sample-password");
  const profileUpdate = page.waitForRequest(req => req.url().endsWith(":update") || req.url().includes(":update?"));
  await click("Create account & sync");
  assert.equal((await profileUpdate).postDataJSON().displayName, "Alex");
  await shot("roles");
  await click("My cycle");
  await label("Your name or nickname").waitFor();
  await click("Change view");
  await click("My partner’s cycle");
  await label("Her name or nickname").fill("Mia");
  await shot("setup");
  await click("Continue");
  await shot("start");
  await click("Not sure");
  await click("Continue");
  await text("Step 3 of 3").waitFor();
  await click("Back");
  await click("Yesterday");
  await click("Continue");
  await shot("bleeding");
  await click("Still bleeding");
  await click("Continue");
  await shot("regular");
  await click("Regular");
  await click("Show predictions");
  await click("Daily check-in");
  await click("Good");
  await click("Cramps");
  await click("Done");
  await shot("today");
  await click("Predict the future");
  await label("Choose a future date").fill("2030-08-15");
  await click("See forecast");
  await text("How she might feel").waitFor();
  await shot("future");
  await click("Back to today");
  await click("Show a care tip");
  await page.getByRole("dialog", { name: "Care tip" }).waitFor();
  await click("Done");
  const ring = page.getByRole("slider", { name: "Cycle day" });
  const box = await ring.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.05);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.5, {
    steps: 10,
  });
  await page.mouse.up();
  await page.waitForTimeout(400);
  assert.equal(await ring.getAttribute("aria-valuenow"), "8");
  await shot("ring");
  assert.equal(
    await page.locator(".plot button.active").innerText(),
    String(new Date(new Date().setDate(new Date().getDate() + 6)).getDate()),
  );
  await click("Back to today");
  await page.locator(".railbox").hover();
  await page.mouse.wheel(460, 0);
  await page.waitForTimeout(600);
  await text("Back to today").waitFor();
  await shot("swipe");
  await click("Next");
  await shot("cycle");
  await click("Previous month");
  await click("Daily check-in");
  await click("Okay");
  await click("Done");
  await click("Edit daily check-in");
  await click("Great");
  await click("Done");
  await click("Edit daily check-in");
  const moodPressed = (name) =>
    page.getByRole("button", { name, exact: true }).getAttribute("aria-pressed");
  assert.equal(await moodPressed("Great"), "true");
  assert.equal(await moodPressed("Okay"), "false");
  await click("Great");
  await click("Done");
  await page.getByRole("button", { name: "Daily check-in", exact: true }).waitFor();
  await page.locator("button.link").filter({ hasText: /^Today$/ }).click();
  await click("Edit daily check-in");
  assert.equal(await moodPressed("Good"), "true");
  await click("Done");
  await click("Trends");
  await text("Cramps").waitFor();
  await click("Care");
  await label("A favorite activity").fill("Walk");
  await click("Add activity");
  await click("Walk");
  await shot("care");
  await click("Guide");
  await click("Offline questions");
  await label("Search questions").fill("cycle");
  await click("Back to chat");
  await click("Add OpenRouter key in Settings");
  const picker = page.getByRole("combobox", { name: "Guide model" });
  await picker.selectOption("demo/chat:free");
  assert.equal(await picker.locator("option").count(), 2);
  await label("OpenRouter API key").fill("sk-or-test");
  await click("Save key");
  await text("Key saved.").waitFor();
  await label("Guide record access").click();
  await page.waitForTimeout(200);
  await label("Dark mode").click();
  await click("Data & privacy");
  await click("Export backup");
  raw = await label("Backup").inputValue();
  assert.equal(JSON.parse(raw).payload.settings.name, "Mia");
  assert.ok(!raw.includes("sk-or-test"));
  await click("Close");
  await click("Back");
  await page.route("https://openrouter.ai/api/v1/chat/completions", (r) => {
    const body = r.request().postDataJSON();
    assert.equal(body.model, "demo/chat:free");
    assert.ok(body.messages[1].content.includes("Cramps"));
    return r.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content: "**Try this**\n\n- Ask first" } }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await label("Message Guide").fill("Ideas?");
  await click("Send message");
  await text("Try this").waitFor();
  await shot("chat");
  await page.setViewportSize({ width: 320, height: 680 });
  await click("Today");
  await shot("small");
  await page.reload();
  await text("Edit daily check-in").waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-ready")));
  await click("Settings, update ready");
  await shot("update-ready");
  await click("Update now");
  await page.getByText(/Couldn’t restart/).waitFor();
  await click("Later");
  await click("Back");
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-installed")));
  await click("Dismiss update");
  await click("Settings");
  await shot("settings-dark");
  await click("Data & privacy");
  await click("Delete all data");
  await click("Yes, delete");
  fixture.raw = "";
  await login();
  await click("Restore a backup");
  await label("Paste backup").fill(raw);
  await click("Review backup");
  await click("Replace records");
  await text("Edit daily check-in").waitFor();
  await click("Settings");
  await click("Cycle & profile");
  await click("My cycle");
  await click("Back");
  await click("Edit daily check-in");
  await text("How did you feel?").waitFor();
  await click("Done");
  await click("Care");
  await click("Check in");
  assert.match(
    await label("Message to my partner").inputValue(),
    /How are you/,
  );
  await label("Message to my partner").fill("Want a walk together?");
  await click("Say thanks");
  await click("Check in");
  assert.equal(
    await label("Message to my partner").inputValue(),
    "Want a walk together?",
  );
  await shot("self-care");
  await page.reload();
  await click("Care");
  await text("Care for me").waitFor();
  await click("Guide");
  await click("Offline questions");
  await label("Search questions").fill("support my partner");
  await page
    .locator("summary")
    .filter({ hasText: "How can I support my partner?" })
    .click();
  await page.getByText(/Offer something you have the energy for/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Mobile flows passed");
} catch (e) {
  await shot("failure");
  console.log((await page.innerText("body")).slice(0, 350));
  throw e;
} finally {
  await browser.close();
}
