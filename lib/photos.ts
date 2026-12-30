import { auth } from "./firebase";
async function api(body: object) {
  const base = process.env.NEXT_PUBLIC_PHOTO_API;
  if (!base) throw new Error("Las fotos no están configuradas (falta NEXT_PUBLIC_PHOTO_API).");
  const res = await fetch(base, { method: "POST", headers: { authorization: `Bearer ${await auth.currentUser!.getIdToken()}`, "content-type": "application/json" }, body: JSON.stringify(body) });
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
export const view = async (ids: string[]): Promise<Record<string, string>> => ids.length ? (await api({ action: "view", ids })).urls : {};
export const remove = async (ids: (string | null | undefined)[]) => {
  const list = ids.filter(Boolean);
  if (!list.length) return true;
  return api({ action: "delete", ids: list }).then(() => true, () => false);
};
export const list = async (): Promise<{ id: string; created: string }[]> => (await api({ action: "list" })).files;
