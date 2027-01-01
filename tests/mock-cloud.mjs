import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
export async function mockCloud(page) {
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
  let raw = "",
    paired = "";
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
    if (url.href === "https://openrouter.ai/api/v1/models")
      return reply({ data: [{ id: "demo/chat:free" }, { id: "demo/paid" }] });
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
    if (url.hostname.endsWith(".workers.dev")) {
      const input = req.postDataJSON();
      if (input.action === "join" && input.code === "1234567890ABCDEF") {
        const copy = JSON.parse(raw);
        copy.payload.settings.name = "Linked";
        paired = JSON.stringify(copy);
      } else if (input.action === "unlink" && input.link === "example") {
        paired = "";
      } else errors.push("unexpected callable");
      assert.match(req.headers().authorization, /^Bearer /);
      return reply({});
    }
    if (url.hostname === "firestore.googleapis.com") {
      const body = req.postDataJSON(),
        time = new Date().toISOString();
      if (url.pathname.endsWith(":batchGet")) {
        const name = body.documents[0];
        const shared = name.endsWith("/pairs/example");
        assert.ok(shared || name.endsWith("/users/sample"));
        return reply([
          raw
            ? {
                found: {
                  name,
                  fields: {
                    records: { stringValue: shared ? paired : raw },
                    ...(shared
                      ? { owner: { stringValue: "person" } }
                      : paired
                        ? { link: { stringValue: "example" } }
                        : {}),
                  },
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
          if (w.update) {
            if (w.update.name.endsWith("/pairs/example"))
              paired = w.update.fields.records.stringValue;
            else raw = w.update.fields.records.stringValue;
          }
        return reply({
          commitTime: time,
          writeResults: body.writes.map(() => ({ updateTime: time })),
        });
      }
    }
    errors.push(url.hostname + url.pathname);
    return route.abort();
  });

  return {
    email,
    errors,
    get raw() {
      return raw;
    },
    set raw(value) {
      raw = value;
    },
  };
}
