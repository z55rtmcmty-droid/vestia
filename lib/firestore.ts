import { collection, doc } from "firebase/firestore";
import { store } from "./firebase";
export const profileRef = (uid: string) => doc(store, "users", uid);
export const garmentsRef = (uid: string) => collection(store, "users", uid, "garments");
