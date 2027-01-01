import { expect, test } from "bun:test";
import { generateKeyPairSync, verify, sign } from "node:crypto";
import { signRelease } from "../../scripts/ota";
import { stageUpdate, updateNotice, watchLaunch } from "./updates";
import { verifyRelease } from "./release";

test("only newly activated OTA builds get a joke", () => {
  const ready = { previousBundleId: null, currentBundleId: "4", rollback: false };
  const first = updateNotice(ready);
  expect(first?.title).toContain("Build 4");
  expect(first?.body).toBeTruthy();
  expect(updateNotice({ ...ready, previousBundleId: "4" })).toBeUndefined();
  expect(updateNotice({ ...ready, currentBundleId: null })).toBeUndefined();
  expect(updateNotice({ ...ready, rollback: true })).toBeUndefined();
  expect(updateNotice({ ...ready, previousBundleId: "4", currentBundleId: "5" })?.body)
    .not.toBe(first?.body);
});

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const zip = Buffer.from("test bundle");
const manifest = signRelease(zip, 4, privateKey);

test("manifest and bundle signatures reject modifications", async () => {
  const { signature } = await verifyRelease(manifest, publicKey);
  const bytes = Buffer.from(signature, "base64");
  expect(verify("sha256", zip, publicKey, bytes)).toBe(true);
  expect(verify("sha256", Buffer.from("modified"), publicKey, bytes)).toBe(
    false,
  );
  await expect(
    verifyRelease({ ...manifest, payload: manifest.payload + " " }, publicKey),
  ).rejects.toThrow();
});

function fixture() {
  const calls: string[] = [];
  const plugin = {
    getCurrentBundle: async () => ({ bundleId: "3" }),
    getNextBundle: async () => ({ bundleId: "3" }),
    getBlockedBundles: async () => ({ bundleIds: [] as string[] }),
    getDownloadedBundles: async () => ({ bundleIds: [] as string[] }),
    downloadBundle: async ({
      url,
      signature,
    }: {
      url: string;
      signature?: string;
    }) => {
      expect(signature).toBe(JSON.parse(manifest.payload).signature);
      calls.push(url);
    },
    setNextBundle: async ({ bundleId }: { bundleId: string | null }) => {
      calls.push(String(bundleId));
    },
  };
  const app = {
    getInfo: async () => ({
      build: "2",
      version: "2",
      name: "Attune",
      id: "app.attune.care",
    }),
  };
  return {
    calls,
    plugin,
    run: (data = manifest) =>
      stageUpdate("https://updates.example", publicKey, plugin, app, async () =>
        Response.json(data),
      ),
  };
}

test("a running OTA can stage its successor once", async () => {
  const { plugin, run, calls } = fixture();
  expect(await run()).toContain("ready");
  plugin.getNextBundle = async () => ({ bundleId: "4" });
  await run();
  expect(calls).toEqual(["https://updates.example/4.zip", "4"]);
});

test("skip blocked, older and incompatible releases", async () => {
  const { plugin, run, calls } = fixture();
  plugin.getBlockedBundles = async () => ({ bundleIds: ["4"] });
  expect(await run()).toContain("couldn’t start");
  expect(await run(signRelease(zip, 2, privateKey))).toContain("up to date");
  const payload = JSON.stringify({
    ...JSON.parse(manifest.payload),
    runtime: 99,
  });
  expect(
    await run({
      payload,
      proof: sign("sha256", Buffer.from(payload), privateKey).toString(
        "base64",
      ),
    }),
  ).toContain("APK");
  expect(calls).toEqual([]);
});

test("automatic reload only during an uninterrupted launch", () => {
  const page = new EventTarget() as Document;
  let time = 100;
  const launch = watchLaunch(page, () => time);
  expect(launch.canReload()).toBe(true);
  time = 5000;
  expect(launch.canReload()).toBe(false);
  launch.cancel();
  for (const event of [
    "pointerdown",
    "keydown",
    "input",
    "click",
    "visibilitychange",
  ]) {
    const attempt = watchLaunch(page, () => 100);
    page.dispatchEvent(new Event(event));
    expect(attempt.canReload()).toBe(false);
  }
});
