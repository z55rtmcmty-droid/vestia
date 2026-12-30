import { deleteDoc, doc, getDoc, getDocs, increment, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import { auth } from "./firebase";
import { garmentsRef, profileRef } from "./firestore";
import * as photos from "./photos";
export const CATEGORIES = ["Camisetas y polos","Sudaderas","Camisas","Pantalones","Bermudas","Chaquetas y abrigos","Zapatillas y zapatos","Accesorios"];
export const FIELDS = { color: "Color principal", secondary_colors: "Colores secundarios", brand: "Marca", model: "Modelo", size: "Talla", season: "Temporada", style: "Estilo", material: "Material", description: "Descripción", notes: "Notas" } as const;
type Text = { [K in keyof typeof FIELDS]: string | null };
export type Garment = Text & { id: string; name: string; category: string; favorite: boolean; uses: number; original_path: string; catalog_path: string | null; created_at: number; url?: string; originalUrl?: string };
export function checkFile(f: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(f.type) || !f.size || f.size > 8 * 1024 * 1024) throw new Error("Cada foto debe ser JPG, PNG o WebP de máximo 8 MB.");
}
const LEFTOVER = "Guardado, pero no se pudo borrar un archivo antiguo. Usa «Limpiar archivos» en Perfil.";
const mine = () => garmentsRef(auth.currentUser!.uid);

export async function listGarments(): Promise<Garment[]> {
  const snap = await getDocs(query(mine(), orderBy("created_at", "desc")));
  const data = snap.docs.map(d => ({ ...d.data(), id: d.id }) as Garment);
  const ids = data.flatMap(g => [g.original_path, g.catalog_path]).filter(Boolean) as string[];
  const urls = await photos.view(ids).catch(() => photos.cached(ids));
  return data.map(g => ({ ...g, originalUrl: urls[g.original_path], url: urls[g.catalog_path ?? g.original_path] }));
}
export async function saveGarment(userId: string, values: Record<string, unknown>, original?: File, catalog?: File, current?: Garment): Promise<string> {
  if (!current && !original) throw new Error("Añade la fotografía original.");
  [original, catalog].forEach(f => f && checkFile(f));
  const uploaded: string[] = [];
  const up = async (f: File) => { const id = await photos.upload(f); uploaded.push(id); return id; };
  try {
    const row = { ...values, ...(original && { original_path: await up(original) }), ...(catalog && { catalog_path: await up(catalog) }) };
    if (current) await updateDoc(doc(garmentsRef(userId), current.id), row);
    else await setDoc(doc(garmentsRef(userId)), { catalog_path: null, ...row, created_at: Date.now() });
  } catch (e) { await photos.remove(uploaded); throw e; }
  const ok = await photos.remove([original && current?.original_path, catalog && current?.catalog_path]);
  return ok ? "Prenda guardada." : LEFTOVER;
}
export async function deleteGarment(g: Garment) {
  await deleteDoc(doc(mine(), g.id));
  return (await photos.remove([g.original_path, g.catalog_path])) ? "Prenda eliminada." : LEFTOVER;
}
export async function cleanOrphans(userId: string) {
  const [rows, me, files] = await Promise.all([getDocs(garmentsRef(userId)), getDoc(profileRef(userId)), photos.list()]);
  const used = new Set([me.data()?.avatar_path, ...rows.docs.flatMap(d => [d.data().original_path, d.data().catalog_path])]);
  const old = files.filter(f => !used.has(f.id) && Date.now() - Date.parse(f.created) > 36e5).map(f => f.id);
  for (let i = 0; i < old.length; i += 20) if (!(await photos.remove(old.slice(i, i + 20)))) throw new Error("No se pudieron borrar los archivos.");
  return `Archivos huérfanos eliminados: ${old.length}.`;
}
export const setFavorite = (g: Garment) => updateDoc(doc(mine(), g.id), { favorite: !g.favorite });
export const wear = (g: Garment) => updateDoc(doc(mine(), g.id), { uses: increment(1) });
