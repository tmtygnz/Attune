import { vault, chat, guideFailure } from "./guide";
import { SignJWT, importPKCS8, createRemoteJWKSet, jwtVerify } from "jose";
import { parseData } from "../src/lib/backup";
import { overlay, sharedRecord } from "../src/lib/shared";
const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
type Account = {
  project_id: string;
  private_key: string;
  client_email: string;
};
let cached: { email: string; token: string; until: number } | undefined;
async function access(a: Account) {
  if (cached?.email === a.client_email && cached.until > Date.now())
    return cached.token;
  const url = "https://oauth2.googleapis.com/token";
  const assertion = await new SignJWT({
    scope:
      "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging",
  })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(a.client_email)
    .setAudience(url)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(await importPKCS8(a.private_key, "RS256"));
  const res = await fetch(url, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) throw Error();
  const { access_token } = (await res.json()) as { access_token: string };
  cached = {
    email: a.client_email,
    token: access_token,
    until: Date.now() + 3300000,
  };
  return access_token;
}
class Problem extends Error {}
function fail(message: string): never {
  throw new Problem(message);
}
function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function hash(value: string) {
  return hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  );
}
type Doc = {
  name: string;
  fields: Record<string, { stringValue: string }>;
  updateTime?: string;
};
const val = (d: Doc, k: string) => d.fields?.[k]?.stringValue || "";
const fields = (data: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(data).map(([k, stringValue]) => [k, { stringValue }]),
  );
export async function handle(
  uid: string,
  input: Record<string, string | boolean>,
  project: string,
  bearer: string,
  secret = "",
) {
  const root = "projects/" + project + "/databases/(default)/documents";
  const url = "https://firestore.googleapis.com/v1/";
  const headers = {
    Authorization: "Bearer " + bearer,
    "Content-Type": "application/json",
  };
  const post = (endpoint: string, data: unknown) =>
    fetch(endpoint, { method: "POST", headers, body: JSON.stringify(data) });
  async function read(path: string): Promise<Doc> {
    const name = root + "/" + path;
    const res = await fetch(url + name, { headers });
    if (res.status === 404) return { name, fields: {} };
    if (!res.ok) throw Error();
    return (await res.json()) as Doc;
  }
  const writes: unknown[] = [];
  // Compare every edited document's version in one atomic Firestore commit.
  function save(doc: Doc, data: Record<string, string>) {
    writes.push({
      update: { name: doc.name, fields: fields(data) },
      currentDocument: doc.updateTime
        ? { updateTime: doc.updateTime }
        : { exists: false },
    });
  }
  function remove(doc: Doc) {
    if (doc.updateTime)
      writes.push({
        delete: doc.name,
        currentDocument: { updateTime: doc.updateTime },
      });
  }
  async function commit() {
    if (!writes.length) return;
    const res = await post(url + root + ":commit", { writes });
    if (res.status === 409 || res.status === 400)
      fail("Records changed. Refresh and try again.");
    if (!res.ok) throw Error();
  }
  const { action, token, code, text } = input;
  if (action === "device") {
    if (typeof token !== "string" || !token || token.length > 4096)
      fail("Missing phone token.");
    const device = await read("devices/" + (await hash(token)));
    if (input.enabled === false) {
      if (val(device, "uid") === uid) remove(device);
    } else save(device, { uid, token });
    await commit();
    return {};
  }
  const me = await read("users/" + uid),
    link = val(me, "link");
  if (
    action === "unlink" ||
    action === "notify" ||
    action === "guideKey" ||
    action === "guideChat"
  ) {
    if (!link || link !== input.link)
      fail("Link changed. Refresh and try again.");
    const pair = await read("pairs/" + link),
      owner = val(pair, "owner"),
      partner = val(pair, "partner");
    if (!owner || !partner || ![owner, partner].includes(uid))
      fail("Link ended.");
    const target = uid === owner ? partner : owner;
    if (action === "guideKey" || action === "guideChat") {
      const doc = await read("guideKeys/" + link);
      if (action === "guideChat") {
        if (!doc.updateTime) fail("No shared key.");
        if (!secret) return guideFailure("config", 503);
        let key;
        try {
          const box = await vault(secret, link);
          key = await box.open(val(doc, "sealed"));
        } catch {
          return guideFailure("decrypt", 503);
        }
        return chat(key, input.payload);
      }
      const data = { owner, partner, records: val(pair, "records") };
      if (input.remove === true) {
        remove(doc);
        save(pair, data);
      } else {
        if (
          typeof input.key !== "string" ||
          !/^sk-or-[a-zA-Z0-9_-]{1,500}$/.test(input.key)
        )
          fail("Invalid key.");
        const box = await vault(secret, link);
        save(doc, { sealed: await box.seal(input.key) });
        save(pair, { ...data, guide: "enabled" });
      }
      await commit();
      return {};
    }
    if (action === "unlink") {
      remove(await read("guideKeys/" + link));
      const other = await read("users/" + target);
      if (val(other, "link") !== link) fail("Link changed.");
      const [a, b] = uid === owner ? [me, other] : [other, me];
      let records = val(a, "records");
      try {
        const payload = overlay(
          val(pair, "records"),
          "self",
          parseData(records, true),
        );
        records = JSON.stringify({ version: 1, payload });
      } catch {
        /* Preserve original if shared data is unreadable. */
      }
      save(a, { records });
      save(b, val(b, "records") ? { records: val(b, "records") } : {});
      remove(pair);
      await commit();
      return {};
    }
    if (typeof text !== "string" || !text.trim() || text.length > 300)
      fail("Use 1–300 characters.");
    const limit = await read("limits/" + uid);
    if (Number(val(limit, "last")) > Date.now() - 15000)
      fail("Wait 15 seconds before sending again.");
    save(limit, { last: String(Date.now()) });
    await commit();
    const res = await post(url + root + ":runQuery", {
      structuredQuery: {
        from: [{ collectionId: "devices" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "uid" },
            op: "EQUAL",
            value: { stringValue: target },
          },
        },
        limit: 10,
      },
    });
    if (!res.ok) throw Error();
    const list = (await res.json()) as { document?: Doc }[];
    const phones = list.flatMap((r) =>
      r.document ? [val(r.document, "token")] : [],
    );
    if (!phones.length)
      fail("Your partner needs to enable notifications on their phone.");
    if (val(await read("users/" + target), "link") !== link)
      fail("Link ended.");
    const results = await Promise.all(
      phones.map((token) =>
        post(
          "https://fcm.googleapis.com/v1/projects/" +
            project +
            "/messages:send",
          {
            message: {
              token,
              notification: {
                title: "A note from your partner",
                body: text.trim(),
              },
              android: {
                ttl: "3600s",
                notification: { visibility: "PRIVATE" },
              },
            },
          },
        ),
      ),
    );
    if (!results.some((r) => r.ok))
      fail(
        "Couldn’t reach your partner’s phone. Ask them to enable notifications again.",
      );
    return {};
  }
  if (link) fail("Disconnect your current partner first.");
  const issued = await read("issued/" + uid),
    old = val(issued, "key");
  if (old) remove(await read("invites/" + old));
  if (action === "cancel") {
    remove(issued);
    await commit();
    return {};
  }
  if (action === "invite") {
    if (
      !val(me, "records") ||
      parseData(val(me, "records"), true).settings.role !== "self"
    )
      fail("Sync My cycle first.");
    const invite = hex(crypto.getRandomValues(new Uint8Array(8))).toUpperCase(),
      key = await hash(invite),
      expires = Date.now() + 600000;
    save(
      { name: root + "/invites/" + key, fields: {} },
      { uid, expires: String(expires) },
    );
    save(issued, { key });
    await commit();
    return { code: invite, expires };
  }
  if (
    action !== "join" ||
    typeof code !== "string" ||
    !/^[0-9A-F]{16}$/.test(code)
  )
    fail("Enter the full invite code.");
  const key = await hash(code),
    invite = await read("invites/" + key),
    owner = val(invite, "uid");
  if (!owner || owner === uid || !(Number(val(invite, "expires")) > Date.now()))
    fail("Code invalid or expired.");
  const [source, issuer] = await Promise.all([
    read("users/" + owner),
    read("issued/" + owner),
  ]);
  if (val(issuer, "key") !== key || val(source, "link"))
    fail("Invite no longer available.");
  const original = val(source, "records"),
    data = parseData(original, true);
  if (data.settings.role !== "self") fail("Invite no longer available.");
  const id = crypto.randomUUID();
  remove(issuer);
  remove(invite);
  remove(issued);
  save(
    { name: root + "/pairs/" + id, fields: {} },
    { owner, partner: uid, records: sharedRecord(data) },
  );
  save(source, { records: original, link: id });
  save(
    me,
    val(me, "records")
      ? { records: val(me, "records"), link: id }
      : { link: id },
  );
  await commit();
  return {};
}
export default {
  async fetch(
    req: Request,
    env: { FIREBASE_SERVICE_ACCOUNT: string; GUIDE_ENCRYPTION_KEY?: string },
  ) {
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization,content-type",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
    };
    const reply = (data: unknown, status = 200) =>
      Response.json(data, { headers, status });
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply({}, 405);
    try {
      const a = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as Account;
      const token = req.headers
        .get("Authorization")
        ?.match(/^Bearer (.+)$/)?.[1];
      const auth =
        token &&
        (await jwtVerify(token, keys, {
          issuer: "https://securetoken.google.com/" + a.project_id,
          audience: a.project_id,
          algorithms: ["RS256"],
          requiredClaims: ["exp", "iat", "sub", "auth_time"],
        }).catch(() => null));
      if (
        !auth ||
        !auth.payload.sub ||
        !/^[\w-]{1,128}$/.test(auth.payload.sub)
      )
        return reply({ error: "Sign in again." }, 401);
      const input = (await req.json()) as Record<string, string | boolean>;
      const result = await handle(
        auth.payload.sub,
        input,
        a.project_id,
        await access(a),
        env.GUIDE_ENCRYPTION_KEY,
      );
      if (result instanceof Response) {
        for (const [name, value] of Object.entries(headers))
          result.headers.set(name, value);
        return result;
      }
      return reply(result);
    } catch (e) {
      return e instanceof Problem
        ? reply({ error: e.message }, 400)
        : reply(
            {
              error: "Partner service unavailable. Check Worker configuration.",
            },
            503,
          );
    }
  },
};
