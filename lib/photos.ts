import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
// Caché solo en memoria: los enlaces caducan a los 60 min, se reutilizan 50
const cache = new Map<string, { url: string; until: number }>();
let session = 0;
onAuthStateChanged(auth, () => { cache.clear(); session++; });
export const cached = (ids: string[]): Record<string, string> => Object.fromEntries(ids.flatMap(id => { const c = cache.get(id); return c && c.until > Date.now() ? [[id, c.url]] : []; }));
export const forgetUrl = (url: string) => cache.forEach((c, id) => { if (c.url === url) cache.delete(id); });
async function api(body: object, signal?: AbortSignal) {
  const base = process.env.NEXT_PUBLIC_PHOTO_API;
  if (!base) throw new Error("Las fotos no están configuradas (falta NEXT_PUBLIC_PHOTO_API).");
  const res = await fetch(base, { signal, method: "POST", headers: { authorization: `Bearer ${await auth.currentUser!.getIdToken()}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error("El servicio de fotos ha fallado.");
  return res.json();
}
export async function upload(file: File, kind = "g"): Promise<string> {
  const { url, fields } = await api({ action: "sign-upload", kind });
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => form.append(k, String(v)));
  form.append("file", file);
  const res = await fetch(url, { method: "POST", body: form });
  if (!res.ok) throw new Error("No se pudo subir la foto.");
  return fields.public_id;
}
export async function view(ids: string[]): Promise<Record<string, string>> {
  const known = cached(ids), missing = ids.filter(id => !known[id]);
  if (!missing.length) return known;
  const started = session, until = Date.now() + 50 * 60 * 1000;
  const urls: Record<string, string> = {};
  for (let i = 0; i < missing.length; i += 100) Object.assign(urls, (await api({ action: "view", ids: missing.slice(i, i + 100) }, AbortSignal.timeout(10000))).urls);
  if (started !== session) return {};
  Object.entries(urls).forEach(([id, url]) => cache.set(id, { url, until }));
  return { ...known, ...urls };
}
export const remove = async (ids: (string | null | undefined)[]) => {
  const list = ids.filter(Boolean);
  if (!list.length) return true;
  list.forEach(id => cache.delete(id!));
  return api({ action: "delete", ids: list }).then(() => true, () => false);
};
export async function list() {
  const files: { id: string; created: string }[] = [];
  let cursor: string | undefined;
  do {
    const page: { files: typeof files; next?: string } = await api({ action: "list", cursor });
    files.push(...page.files);
    cursor = page.next;
  } while (cursor);
  return files;
}
