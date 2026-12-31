import { createUserWithEmailAndPassword, sendEmailVerification, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "./firebase";
export const login = (e: string, p: string) => signInWithEmailAndPassword(auth, e, p);
export let initialSend: Promise<{ uid: string; ok: boolean } | null> | null = null;
export function signup(e: string, p: string) {
  const created = createUserWithEmailAndPassword(auth, e, p);
  // Se asigna antes de que cambie la sesión, para que Verify conozca el resultado
  initialSend = created.then(c => sendEmailVerification(c.user).then(() => ({ uid: c.user.uid, ok: true }), () => ({ uid: c.user.uid, ok: false })), () => null);
  return created;
}
export const recover = (e: string) => sendPasswordResetEmail(auth, e);
export const logout = () => signOut(auth);
export const reauth = (p: string) => reauthenticateWithCredential(auth.currentUser!, EmailAuthProvider.credential(auth.currentUser!.email!, p));
