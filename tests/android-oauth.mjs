import { readFileSync } from "node:fs";

const config = JSON.parse(
  readFileSync("android/app/google-services.json", "utf8"),
);
const cert = readFileSync(process.argv[2], "utf8");
const sha = cert.match(/certificate SHA-1 digest:\s*([a-f0-9:]+)/i)?.[1];
if (!sha) throw Error("Missing APK SHA-1");
const normalize = (s = "") => s.replaceAll(":", "").toLowerCase();
const pkg = process.argv[3] ?? "app.attune.care.preview";
const clients =
  config.client.find(
    (c) => c.client_info.android_client_info?.package_name === pkg,
  )?.oauth_client ?? [];
if (!clients.some((c) => c.client_type === 3))
  console.log(
    "::warning::Missing web OAuth client. Enable Google in Firebase and refresh ATTUNE_GOOGLE_SERVICES_JSON.",
  );
if (
  !clients.some(
    (c) =>
      c.client_type === 1 &&
      c.android_info?.package_name === pkg &&
      normalize(c.android_info.certificate_hash) === normalize(sha),
  )
)
  console.log(
    `::warning::No Android OAuth match in google-services.json. Register SHA-1 ${sha} for ${pkg} in Firebase and refresh ATTUNE_GOOGLE_SERVICES_JSON.`,
  );
else console.log("Android OAuth package and signing certificate match.");
