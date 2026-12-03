import { initializeApp } from "firebase/app";
import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithPopup,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleAuthProvider);
}

export async function signInWithPin(email: string, pin: string) {
  if (!/^\d{8}$/.test(pin)) {
    throw new Error("PIN must contain exactly 8 digits.");
  }
  return signInWithEmailAndPassword(auth, email.trim(), pin);
}

export async function saveAccountPin(pin: string): Promise<User> {
  if (!/^\d{8}$/.test(pin)) {
    throw new Error("PIN must contain exactly 8 digits.");
  }

  const currentUser = auth.currentUser;
  if (
    !currentUser?.email ||
    !currentUser.emailVerified ||
    !currentUser.providerData.some((provider) => provider.providerId === "google.com")
  ) {
    throw new Error("Verify this account with Google before creating or changing its PIN.");
  }

  const verifiedUser = (
    await reauthenticateWithPopup(currentUser, googleAuthProvider)
  ).user;
  if (!verifiedUser.email) {
    throw new Error("This Google account has no verified email address.");
  }

  if (verifiedUser.providerData.some((provider) => provider.providerId === "password")) {
    await updatePassword(verifiedUser, pin);
    return verifiedUser;
  }

  const credential = EmailAuthProvider.credential(verifiedUser.email, pin);
  return (await linkWithCredential(verifiedUser, credential)).user;
}

export function getPinAuthErrorMessage(error: unknown, action: "sign-in" | "setup"): string {
  const fallback =
    action === "sign-in"
      ? "Unable to sign in with that email and PIN."
      : "Unable to create or change the PIN.";

  if (!(error instanceof FirebaseError)) {
    return error instanceof Error ? error.message : fallback;
  }

  switch (error.code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      return "Unable to sign in with that email and PIN.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a while or verify with Google to reset your PIN.";
    case "auth/operation-not-allowed":
      return "PIN sign-in is not enabled for this Firebase project. Contact your administrator.";
    case "auth/credential-already-in-use":
    case "auth/provider-already-linked":
      return "This account cannot be linked to PIN sign-in. Contact your administrator.";
    case "auth/requires-recent-login":
      return "Verify your Google account again, then retry.";
    case "auth/weak-password":
      return "Choose an eight-digit PIN.";
    default:
      return fallback;
  }
}

export async function signOutUser() {
  return signOut(auth);
}
