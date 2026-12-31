import { generateKeyPairSync, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(homedir(), "attune-signing");
mkdirSync(dir, { mode: 0o700 });
const password = randomBytes(32).toString("hex");
const store = join(dir, "attune.p12");
execFileSync(
  "keytool",
  [
    "-genkeypair",
    "-keystore",
    store,
    "-storetype",
    "PKCS12",
    "-alias",
    "attune",
    "-keyalg",
    "RSA",
    "-keysize",
    "3072",
    "-validity",
    "10000",
    "-dname",
    "CN=Attune",
    "-storepass:env",
    "ATTUNE_PASSWORD",
    "-keypass:env",
    "ATTUNE_PASSWORD",
  ],
  { env: { ...process.env, ATTUNE_PASSWORD: password } },
);
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 3072,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
for (const [name, value] of Object.entries({
  ATTUNE_RELEASE_PASSWORD: password,
  ATTUNE_RELEASE_KEYSTORE_BASE64: readFileSync(store).toString("base64"),
  OTA_PRIVATE_KEY: privateKey,
  VITE_OTA_PUBLIC_KEY: publicKey,
}))
  writeFileSync(join(dir, name), value, { mode: 0o600, flag: "wx" });
console.log("Back up this private folder securely:", dir);
execFileSync(
  "keytool",
  ["-list", "-v", "-keystore", store, "-storepass:env", "ATTUNE_PASSWORD"],
  { env: { ...process.env, ATTUNE_PASSWORD: password }, stdio: "inherit" },
);
