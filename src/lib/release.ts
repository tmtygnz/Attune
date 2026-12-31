export const runtime = 1;

export type Release = { build: number; runtime: number; signature: string };

const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function verifyRelease(
  envelope: unknown,
  pem: string,
): Promise<Release> {
  if (
    !envelope ||
    typeof envelope !== "object" ||
    !("payload" in envelope) ||
    typeof envelope.payload !== "string" ||
    !("proof" in envelope) ||
    typeof envelope.proof !== "string"
  )
    throw Error("Invalid manifest");
  const algorithm = "RSASSA-PKCS1-v1_5";
  const key = await crypto.subtle.importKey(
    "spki",
    decode(pem.replace(/-----[^-]+-----|\s/g, "")),
    { name: algorithm, hash: "SHA-256" },
    false,
    ["verify"],
  );
  if (
    !(await crypto.subtle.verify(
      algorithm,
      key,
      decode(envelope.proof),
      new TextEncoder().encode(envelope.payload),
    ))
  )
    throw Error("Invalid signature");
  const release = JSON.parse(envelope.payload);
  if (
    !Number.isSafeInteger(release.build) ||
    release.build < 1 ||
    !Number.isSafeInteger(release.runtime) ||
    typeof release.signature !== "string" ||
    !release.signature
  )
    throw Error("Invalid release");
  return release;
}
