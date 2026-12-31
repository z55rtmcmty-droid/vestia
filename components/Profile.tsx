"use client";
import { useEffect, useState } from "react";
import { deleteUser, updateProfile, User } from "firebase/auth";
import { deleteDoc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { garmentsRef, profileRef } from "@/lib/firestore";
import { logout, reauth, recover } from "@/lib/auth";
import * as photos from "@/lib/photos";
import { checkFile, cleanOrphans } from "@/lib/garments";
const F = { top_size: "Talla superior", bottom_size: "Talla de pantalón", shoe_size: "Número de calzado", colors: "Colores favoritos", brands: "Marcas favoritas", styles: "Estilos favoritos", occasions: "Ocasiones habituales", avoid: "Lo que prefieres no llevar" };
export default function Profile({ user }: { user: User }) {
  const [data, setData] = useState<Record<string, string | null>>(), [avatar, setAvatar] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const uid = user.uid;
  const sign = async (p?: string | null) => setAvatar(p ? (await photos.view([p]))[p] : "");
  useEffect(() => { getDoc(profileRef(uid)).then(async d => { const row = (d.data() ?? {}) as Record<string, string | null>; setData(row); await sign(row.avatar_path); }).catch(e => setMsg((e as Error).message)); }, [uid]);
  async function run(task: () => Promise<string>) {
    setBusy(true); setMsg("");
    try { setMsg(await task()); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  async function save(f: FormData, removePhoto = false) {
    const old = data?.avatar_path, file = f.get("avatar") as File;
    const row: Record<string, string | null> = { avatar_path: removePhoto ? null : old ?? null };
    Object.keys(F).forEach(k => row[k] = String(f.get(k) ?? "").trim() || null);
    if (file?.name && !removePhoto) { checkFile(file); row.avatar_path = await photos.upload(file, "avatar"); }
    try { await setDoc(profileRef(uid), row); }
    catch { if (row.avatar_path !== old) await photos.remove([row.avatar_path]); throw new Error("No se pudo guardar el perfil."); }
    await updateProfile(user, { displayName: String(f.get("name")).trim() });
    setData(row); await sign(row.avatar_path);
    if (old && old !== row.avatar_path && !(await photos.remove([old]))) return "Guardado. Usa la limpieza para borrar la foto antigua.";
    return "Perfil guardado.";
  }
  async function destroy(password: string) {
    await reauth(password).catch(() => { throw new Error("Contraseña incorrecta o sesión no válida."); });
    if (!navigator.onLine) throw new Error("Sin conexión. No se ha borrado nada.");
    let step = "las fotos";
    try {
      const files = (await photos.list()).map(f => f.id);
      for (let i = 0; i < files.length; i += 20) if (!(await photos.remove(files.slice(i, i + 20)))) throw new Error();
      step = "las prendas"; // añadir aquí las colecciones privadas futuras
      for (const d of (await getDocs(garmentsRef(uid))).docs) await deleteDoc(d.ref);
      step = "el perfil"; await deleteDoc(profileRef(uid));
      step = "la cuenta"; await deleteUser(user);
    } catch { throw new Error(`Eliminación incompleta: falló al borrar ${step}. Parte de tus datos puede haberse borrado. Es posible que la cuenta siga activa: vuelve a intentarlo o inicia sesión de nuevo.`); }
    return "Cuenta eliminada.";
  }
  if (!data) return <p>{msg || "Cargando perfil…"}</p>;
  return <section className="view max-w-xl">
    <h1>Perfil</h1><p className="opacity-60">{user.email}</p>
    <form className="mt-8 flex flex-col gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => save(f)); }}>
      {avatar && <img src={avatar} alt="Tu foto de perfil" className="h-28 w-28 rounded-full object-cover" />}
      <label>Fotografía de perfil<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" className="w-full" /></label>
      {avatar && <button type="button" className="text-left underline" onClick={e => { const f = new FormData(e.currentTarget.form!); run(() => save(f, true)); }}>Quitar foto</button>}
      <input className="field" name="name" aria-label="Nombre" placeholder="Tu nombre" defaultValue={user.displayName ?? ""} />
      {Object.entries(F).map(([k, l]) => <input key={k} className="field" name={k} aria-label={l} placeholder={l} maxLength={200} defaultValue={data[k] ?? ""} />)}
      <button className="btn" disabled={busy}>{busy ? "Un momento…" : "Guardar perfil"}</button>
    </form>
    <p role="status" className="py-3">{msg}</p>
    <div className="flex flex-col items-start gap-4">
      <button onClick={() => logout()}>Cerrar sesión</button>
      <button disabled={busy} onClick={() => confirm("Te enviaremos un correo para cambiar la contraseña. Enviarlo no cierra ninguna sesión. Tras cambiarla, las sesiones abiertas pueden seguir activas hasta 1 hora.") && run(async () => { await recover(user.email!); return "Revisa tu correo y cambia la contraseña."; })}>Cambiar contraseña por correo</button>
      <button disabled={busy} onClick={() => confirm("¿Borrar fotos que ya no se usan?") && run(() => cleanOrphans(uid))}>Limpiar archivos</button>
      <form className="flex w-full flex-col gap-3 border-t border-stone pt-6" onSubmit={e => { e.preventDefault(); const p = String(new FormData(e.currentTarget).get("password")); if (confirm("Se borrarán tu cuenta, prendas y fotos. No se puede deshacer.")) run(() => destroy(p)); }}>
        <input className="field" name="password" type="password" required aria-label="Contraseña" placeholder="Contraseña para eliminar la cuenta" />
        <button disabled={busy} className="text-left text-red-800">Eliminar cuenta</button>
      </form>
    </div>
  </section>;
}
