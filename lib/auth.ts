import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "./firebase";
export const login = (e: string, p: string) => signInWithEmailAndPassword(auth, e, p);
export const signup = (e: string, p: string) => createUserWithEmailAndPassword(auth, e, p);
export const recover = (e: string) => sendPasswordResetEmail(auth, e);
export const logout = () => signOut(auth);
export const reauth = (p: string) => reauthenticateWithCredential(auth.currentUser!, EmailAuthProvider.credential(auth.currentUser!.email!, p));
