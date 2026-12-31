export { initializeApp } from "firebase/app";
export {
  initializeAuth,
  indexedDBLocalPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
export { doc, getFirestore, runTransaction } from "firebase/firestore/lite";
import { Capacitor } from "@capacitor/core";
import {
  GoogleAuthProvider,
  OAuthProvider,
  browserPopupRedirectResolver,
  signInWithCredential,
  signInWithPopup,
  type Auth,
} from "firebase/auth";

export async function social(
  auth: Auth,
  provider: "google" | "apple",
  alternate = false,
) {
  const apple = new OAuthProvider("apple.com");
  apple.addScope("email");
  if (!Capacitor.isNativePlatform()) {
    return signInWithPopup(
      auth,
      provider === "google" ? new GoogleAuthProvider() : apple,
      browserPopupRedirectResolver,
    );
  }
  const { FirebaseAuthentication } =
    await import("@capacitor-firebase/authentication");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const { credential } =
    provider === "google"
      ? await Promise.race([
          FirebaseAuthentication.signInWithGoogle({
            skipNativeAuth: true,
            useCredentialManager: !alternate,
            scopes: [],
          }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Google picker timed out")),
              60000,
            );
          }),
        ]).finally(() => clearTimeout(timer))
      : await FirebaseAuthentication.signInWithApple({ scopes: ["email"] });
  try {
    if (!credential?.idToken || (provider === "apple" && !credential.nonce))
      throw Object.assign(new Error(), { code: "auth/missing-token" });
    return await signInWithCredential(
      auth,
      provider === "google"
        ? GoogleAuthProvider.credential(credential.idToken)
        : apple.credential({
            idToken: credential.idToken,
            rawNonce: credential.nonce,
          }),
    );
  } finally {
    // Android's Apple flow may establish a native session. Only retain the web session.
    if (provider === "apple") await FirebaseAuthentication.signOut();
  }
}
