import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { randomBytes, createHash } from "node:crypto";
import { parseData } from "../src/lib/backup";
import { sharedRecord, overlay, morning } from "../src/lib/shared";
initializeApp();
const db = getFirestore();
const user = (id: string) => db.collection("users").doc(id);
const pairs = db.collection("pairs"),
  devices = db.collection("devices"),
  invites = db.collection("invites");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const reject = (msg: string): never => {
  throw new HttpsError("failed-precondition", msg);
};
function time(zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const read = (k: string) => parts.find((p) => p.type === k)!.value;
  return {
    date: [read("year"), read("month"), read("day")].join("-"),
    hour: read("hour"),
  };
}
export const together = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const uid = request.auth.uid,
    me = user(uid),
    input = request.data ?? {};
  const { action } = input;
  if (action === "device") {
    const { token, zone, enabled, daily } = input;
    if (typeof token !== "string" || !token || token.length > 4096)
      reject("Missing notification token.");
    const ref = devices.doc(hash(token));
    if (enabled === false) {
      await db.runTransaction(async (tx) => {
        if ((await tx.get(ref)).get("uid") === uid) tx.delete(ref);
      });
    } else {
      if (typeof zone !== "string") reject("Missing time zone.");
      time(zone);
      await ref.set(
        { token, zone, uid, daily: daily === true },
        { merge: true },
      );
    }
    return {};
  }
  if (action === "notify") {
    const text = typeof input.text === "string" ? input.text.trim() : "";
    if (!text || text.length > 300) reject("Use 1–300 characters.");
    const target = await db.runTransaction(async (tx) => {
      const id = (await tx.get(me)).get("link");
      if (!id || id !== input.link) reject("Link a partner first.");
      const pair = await tx.get(pairs.doc(id));
      if (
        !pair.exists ||
        ![pair.get("owner"), pair.get("partner")].includes(uid)
      )
        reject("Link ended.");
      const rate = db.collection("limits").doc(uid);
      if ((await tx.get(rate)).get("last") > Date.now() - 15000)
        reject("Wait 15 seconds before sending again.");
      tx.set(rate, { last: Date.now() }, { merge: true });
      return pair.get("owner") === uid
        ? pair.get("partner")
        : pair.get("owner");
    });
    const list = await devices.where("uid", "==", target).limit(10).get();
    if (list.empty)
      reject("Your partner needs to enable notifications on their phone.");
    if ((await me.get()).get("link") !== input.link) reject("Link ended.");
    const result = await getMessaging().sendEachForMulticast({
      tokens: list.docs.map((d) => d.get("token")),
      notification: { title: "A note from your partner", body: text },
      android: { ttl: 3600000, notification: { visibility: "private" } },
    });
    if (!result.successCount)
      reject(
        "Couldn’t reach your partner’s phone. Ask them to enable notifications again.",
      );
    return {};
  }
  return db.runTransaction(async (tx) => {
    const profile = await tx.get(me),
      link = profile.get("link");
    const ownInvite = db.collection("issued").doc(uid);
    if (action === "unlink") {
      if (!link || link !== input.link) reject("Link already changed.");
      const ref = pairs.doc(link),
        pair = await tx.get(ref);
      const owner = user(pair.get("owner")),
        partner = user(pair.get("partner"));
      if (uid !== owner.id && uid !== partner.id) reject("Not linked.");
      const original = parseData((await tx.get(owner)).get("records"), true);
      let payload = original;
      try {
        payload = overlay(pair.get("records"), "self", original);
      } catch {
        console.warn("Invalid shared record, restoring pre-link snapshot");
      }
      tx.update(owner, {
        records: JSON.stringify({ version: 1, payload }),
        link: FieldValue.delete(),
      });
      tx.set(partner, { link: FieldValue.delete() }, { merge: true });
      tx.delete(ref);
      return {};
    }
    if (link) reject("Disconnect your current partner first.");
    if (action === "invite" || action === "cancel") {
      const previous = (await tx.get(ownInvite)).get("key");
      if (previous) tx.delete(invites.doc(previous));
      if (action === "cancel") {
        tx.delete(ownInvite);
        return {};
      }
      if (
        !profile.get("records") ||
        parseData(profile.get("records"), true).settings.role !== "self"
      )
        reject("Finish setup and sync My cycle first.");
      const code = randomBytes(8).toString("hex").toUpperCase(),
        key = hash(code),
        expires = Date.now() + 600000;
      tx.create(invites.doc(key), { uid, expires });
      tx.set(ownInvite, { key });
      return { code, expires };
    }
    if (
      action !== "join" ||
      typeof input.code !== "string" ||
      !/^[A-F0-9]{16}$/.test(input.code)
    )
      reject("Enter the full invite code.");
    const ref = invites.doc(hash(input.code)),
      invite = await tx.get(ref);
    if (
      !invite.exists ||
      invite.get("expires") <= Date.now() ||
      invite.get("uid") === uid
    )
      reject("Code invalid or expired.");
    const owner = user(invite.get("uid")),
      source = await tx.get(owner);
    if (source.get("link")) reject("Already linked.");
    const data = parseData(source.get("records"), true);
    if (data.settings.role !== "self") reject("Invite no longer available.");
    const pair = pairs.doc(),
      old = (await tx.get(ownInvite)).get("key");
    if (old) tx.delete(invites.doc(old));
    tx.delete(ownInvite);
    tx.delete(ref);
    tx.delete(db.collection("issued").doc(owner.id));
    tx.create(pair, {
      owner: owner.id,
      partner: uid,
      records: sharedRecord(data),
    });
    tx.update(owner, { link: pair.id });
    tx.set(me, { link: pair.id }, { merge: true });
    return {};
  });
});
async function* dailyDevices() {
  const query = devices.where("daily", "==", true).limit(100);
  let page = await query.get();
  while (!page.empty) {
    yield* page.docs;
    if (page.size < 100) return;
    page = await query.startAfter(page.docs[page.size - 1]).get();
  }
}
export const morningForecast = onSchedule("every 60 minutes", async () => {
  for await (const device of dailyDevices()) {
    const { zone, uid, token, last } = device.data();
    const { hour, date } = time(zone);
    if (hour !== "08" || last === date) continue;
    try {
      const profile = await user(uid).get(),
        link = profile.get("link");
      const record = link ? await pairs.doc(link).get() : profile;
      if (!record.get("records")) continue;
      const body = morning(parseData(record.get("records"), true), date);
      const claimed = await db.runTransaction(async (tx) => {
        const now = await tx.get(device.ref);
        if (
          !now.exists ||
          now.get("uid") !== uid ||
          !now.get("daily") ||
          now.get("last") === date ||
          (await tx.get(user(uid))).get("link") !== link
        )
          return false;
        tx.update(device.ref, { last: date });
        return true;
      });
      if (claimed)
        await getMessaging().send({
          token,
          notification: { title: "Your Attune morning", body },
          android: { ttl: 7200000, notification: { visibility: "private" } },
        });
    } catch (e) {
      if ((e as any).code === "messaging/registration-token-not-registered")
        await device.ref.delete();
      else console.error("Morning notification failed", (e as any).code);
    }
  }
});
