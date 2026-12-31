"use client";
import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { CATEGORIES, Garment, listGarments } from "@/lib/garments";
import Profile from "@/components/Profile";
import GarmentPhoto from "@/components/GarmentPhoto";
import Auth from "@/components/Auth";
import Wardrobe from "@/components/Wardrobe";
import GarmentForm from "@/components/GarmentForm";

export default function App() {
  const [user, setUser] = useState<User | null>();
  const [items, setItems] = useState<Garment[]>([]), [tab, setTab] = useState("Inicio");
  const [editing, setEditing] = useState<Garment | "new" | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const uid = user?.uid;
  const [start, setStart] = useState<{ cat?: string; fav?: boolean }>({});
  const [broken, setBroken] = useState(false);
  useEffect(() => { const fail = () => setBroken(true); window.addEventListener("photo-error", fail); return () => window.removeEventListener("photo-error", fail); }, []);
  const [tokenError, setTokenError] = useState(false);
  useEffect(() => onAuthStateChanged(auth, async u => {
    // El token en caché puede seguir como "no verificado" y las reglas lo rechazarían
    let failed = false;
    if (u?.emailVerified) {
      try {
        if (!(await u.getIdTokenResult()).claims.email_verified) await u.getIdToken(true);
        failed = !(await u.getIdTokenResult()).claims.email_verified;
      } catch (e) { console.error("No se pudo renovar la sesión", e); failed = true; }
    }
    if (auth.currentUser?.uid !== u?.uid) return;
    setTokenError(failed); setUser(u);
  }), []);
  const reload = useCallback(() => { setLoading(true); listGarments().then(setItems, e => setError(`No se pudo cargar el armario. ${e.message}`)).finally(() => setLoading(false)); }, []);
  useEffect(() => { setItems([]); setEditing(null); if (uid) reload(); }, [uid, reload]);
  if (user === undefined) return <p className="p-6">Cargando…</p>;
  if (!user) return <Auth />;
  if (tokenError) return <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
    <p role="alert">No se pudo renovar tu sesión. Revisa la conexión.</p>
    <button className="btn" onClick={() => location.reload()}>Reintentar</button>
    <button className="link" onClick={() => auth.signOut()}>Cerrar sesión</button>
  </main>;
  const open = (preset: { cat?: string; fav?: boolean } = {}) => { setStart(preset); setTab("Armario"); };
  const top = [...items].sort((a, b) => b.uses - a.uses).filter(g => g.uses > 0).slice(0, 4);
  const row = (title: string, list: Garment[]) => list.length > 0 && <section className="mt-16"><h2 className="mb-5">{title}</h2>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{list.map(g => <figure key={g.id}><button className="frame" onClick={() => setEditing(g)}><GarmentPhoto src={g.url} alt={g.name} className="photo" /></button><figcaption className="pt-2 text-sm">{g.name}</figcaption></figure>)}</div></section>;
  const meta = { name: user.displayName };
  const close = (message = "") => { setEditing(null); setError(message); reload(); };
  return <main className="mx-auto max-w-6xl px-5 py-8 pb-28 md:ml-52 md:px-12">
    <p role="status" className="min-h-6 text-navy">{loading ? "Cargando armario…" : error}</p>
    {(broken || items.some(g => !g.url || !g.originalUrl)) && <p role="alert" className="mb-6 flex flex-wrap items-center gap-4 border border-stone p-3 text-sm">Algunas fotos no están disponibles. Tus datos siguen aquí.
      <button type="button" className="link" disabled={loading} onClick={() => { setBroken(false); reload(); }}>Reintentar</button></p>}
    {editing && <GarmentForm userId={user.uid} garment={editing === "new" ? undefined : items.find(i => i.id === editing.id) ?? editing} onClose={close} />}
    {tab === "Armario" ? <div hidden={!!editing}><Wardrobe items={items} loading={loading} start={start} onEdit={setEditing} reload={reload} /></div>
    : editing ? null
    : tab === "Perfil" ? <Profile user={user} />
    : <div className="view">
        <div className="grid items-end gap-8 md:grid-cols-2">
          <div className="flex min-w-0 flex-col items-start gap-6 md:pb-8">
            <p className="eyebrow">{new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="display">Hola{meta.name ? `, ${meta.name}` : ""}.</h1>
            {!items.length && !loading && <p>Empieza fotografiando tu prenda favorita.</p>}
            <div className="flex flex-wrap items-center gap-6"><button className="btn" onClick={() => setEditing("new")}>Añadir prenda</button><button className="link" onClick={() => open()}>Abrir armario</button></div>
          </div>
          {items[0] ? <figure><button className="frame" onClick={() => setEditing(items[0])}><GarmentPhoto src={items[0].url} alt={items[0].name} className="photo" /></button><figcaption className="eyebrow pt-2">Última incorporación · {items[0].name}</figcaption></figure> : loading && <div className="skeleton" />}
        </div>
        {items.length > 0 && <>
          <div className="mt-12 grid grid-cols-3 border-y border-stone py-6 text-center">
            {([["Prendas", items.length, {}], ["Favoritas", items.filter(g => g.favorite).length, { fav: true }], ["Usos", items.reduce((n, g) => n + g.uses, 0), null]] as const).map(([label, n, preset]) =>
              <button key={label} disabled={!preset} onClick={() => preset && open(preset)}><span className="block text-4xl font-light text-navy">{n}</span><span className="eyebrow">{label}</span></button>)}
          </div>
          <section className="mt-16"><h2 className="mb-3">Por categorías</h2>
            {CATEGORIES.map(c => { const list = items.filter(g => g.category === c); return list.length > 0 && <button key={c} className="flex w-full items-center gap-4 border-b border-stone py-3 text-left" onClick={() => open({ cat: c })}><GarmentPhoto src={list[0].url} alt="" className="h-16 w-12 object-cover" /><span className="flex-1">{c}</span><span className="opacity-60">{list.length}</span></button>; })}
          </section>
          {row("Lo que más te pones", top)}
          {row("Tus favoritas", items.filter(g => g.favorite).slice(0, 4))}
        </>}
      </div>}
    <nav className="fixed inset-x-0 bottom-0 z-10 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm tracking-wide flex justify-around border-t border-stone bg-paper p-4 md:right-auto md:top-0 md:w-52 md:flex-col md:justify-start md:gap-6 md:border-r md:border-t-0 md:p-8 md:text-left">
      <strong className="hidden text-2xl font-light tracking-widest text-navy md:block">VESTIA</strong>
      {["Inicio","Armario","Añadir","Perfil"].map(t => <button key={t} className={"md:text-left " + (t === tab ? "font-semibold text-navy" : "")} aria-current={t === tab ? "page" : undefined} onClick={() => { setError(""); setStart({}); if (t === "Añadir") setEditing("new"); else { setTab(t); setEditing(null); } }}>{t}</button>)}
    </nav>
  </main>;
}
