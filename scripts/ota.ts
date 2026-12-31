import { sign } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { runtime, verifyRelease } from "../src/lib/release";

export function signRelease(zip: Uint8Array, build: number, key: string) {
  const signature = (bytes: Uint8Array) =>
    sign("sha256", bytes, key).toString("base64");
  const payload = JSON.stringify({ build, runtime, signature: signature(zip) });
  return { payload, proof: signature(new TextEncoder().encode(payload)) };
}

if (import.meta.main) {
  const files: Record<string, Uint8Array> = {};
  for (const path of new Bun.Glob("**/*").scanSync({
    cwd: "dist",
    onlyFiles: true,
    dot: true,
  })) {
    files[path.replaceAll("\\", "/")] = readFileSync("dist/" + path);
  }
  if (!files["index.html"]?.length) throw Error("Build Attune first");
  const zip = zipSync(files);
  const build = Number(process.env.GITHUB_RUN_NUMBER);
  const manifest = signRelease(zip, build, process.env.OTA_PRIVATE_KEY!);
  await verifyRelease(manifest, process.env.VITE_OTA_PUBLIC_KEY!);
  const dir = process.argv[2];
  mkdirSync(dir);
  writeFileSync(dir + "/" + build + ".zip", zip);
  writeFileSync(dir + "/latest.json", JSON.stringify(manifest));
  writeFileSync(
    dir + "/_headers",
    "/latest.json\n  Access-Control-Allow-Origin: *\n  Cache-Control: no-store\n",
  );
}
