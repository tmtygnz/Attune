export { initializeApp } from "firebase/app";
export {
  initializeAuth,
  updateProfile,
  indexedDBLocalPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
export { doc, getFirestore, runTransaction } from "firebase/firestore/lite";
