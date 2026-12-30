"use client";
import { useState } from "react";
import { CATEGORIES, Garment, setFavorite } from "@/lib/garments";
import GarmentPhoto from "@/components/GarmentPhoto";
export default function Wardrobe({ items, loading, start, onEdit, reload }: { items: Garment[]; loading: boolean; start: { cat?: string; fav?: boolean }; onEdit: (g: Garment) => void; reload: () => void }) {
  const [closet, setCloset] = useState(false), [q, setQ] = useState(""), [cat, setCat] = useState(start.cat ?? ""), [fav, setFav] = useState(!!start.fav), [color, setColor] = useState(""), [season, setSeason] = useState(""), [style, setStyle] = useState(""), [order, setOrder] = useState("new"), [open, setOpen] = useState(false);
  const match = (v: string | null, f: string) => !f || v === f;
  const term = q.trim().toLowerCase();
  const shown = items.filter(g => [g.name, g.brand, g.model].join(" ").toLowerCase().includes(term) && (!fav || g.favorite) && match(g.category, cat) && match(g.color, color) && match(g.season, season) && match(g.style, style));
  if (order === "old") shown.reverse();
  if (order === "uses") shown.sort((a, b) => b.uses - a.uses);
  if (order === "least") shown.sort((a, b) => a.uses - b.uses);
  if (order === "name") shown.sort((a, b) => a.name.localeCompare(b.name, "es"));
  const clear = () => { setQ(""); setCat(""); setFav(false); setColor(""); setSeason(""); setStyle(""); };
  const filter = (label: string, value: string, set: (v: string) => void, options: (string | null)[]) =>
    <select className="field" aria-label={label} value={value} onChange={e => set(e.target.value)}><option value="">{label}</option>{[...new Set(options.filter(Boolean))].map(o => <option key={o}>{o}</option>)}</select>;
  const card = (g: Garment) => <figure key={g.id}>
    <button className="frame" onClick={() => onEdit(g)}><GarmentPhoto src={g.url} alt={g.name} className="photo" /></button>
    <figcaption className="flex items-start justify-between gap-2 pt-3">
      <span className="min-w-0">{g.name}<small className="block opacity-60">{[g.brand, `${g.uses} ${g.uses === 1 ? "uso" : "usos"}`].filter(Boolean).join(" · ")}</small></span>
      <button className="p-1 text-lg text-navy" aria-label={`Favorita: ${g.name}`} aria-pressed={g.favorite} onClick={() => setFavorite(g).then(reload, e => alert(e.message))}>{g.favorite ? "♥" : "♡"}</button>
    </figcaption>
  </figure>;
  return <section className="view">
    <header className="flex items-end justify-between gap-4"><div><p className="eyebrow">{shown.length} de {items.length}</p><h1>Tu armario</h1></div>
      <button className="link" onClick={() => setCloset(!closet)}>{closet ? "Ver catálogo" : "Ver armario"}</button></header>
    <input className="field mt-6" type="search" aria-label="Buscar" placeholder="Buscar por nombre, marca o modelo" value={q} onChange={e => setQ(e.target.value)} />
    <div className="flex gap-2 overflow-x-auto py-4">
      <button className="chip" aria-pressed={!cat} onClick={() => setCat("")}>Todo</button>
      <button className="chip" aria-pressed={fav} onClick={() => setFav(!fav)}>♥ Favoritas</button>
      {CATEGORIES.map(c => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}
    </div>
    <div className="mb-8 flex justify-between gap-4">
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>Filtros</button>
      <select className="bg-transparent text-sm" aria-label="Orden" value={order} onChange={e => setOrder(e.target.value)}><option value="new">Más recientes</option><option value="old">Más antiguas</option><option value="uses">Más usadas</option><option value="least">Menos usadas</option><option value="name">Nombre A–Z</option></select>
    </div>
    {open && <div className="mb-8 grid gap-3 sm:grid-cols-3">{filter("Color", color, setColor, items.map(g => g.color))}{filter("Temporada", season, setSeason, items.map(g => g.season))}{filter("Estilo", style, setStyle, items.map(g => g.style))}</div>}
    {loading && !items.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="skeleton" />)}</div>
    : !shown.length ? <div className="py-16 text-center"><p className="mb-4">{items.length ? "Ninguna prenda coincide." : "Tu armario está vacío. Añade tu primera prenda."}</p>{items.length > 0 && <button className="link" onClick={clear}>Quitar filtros</button>}</div>
    : closet ? <div className="closet">{CATEGORIES.map(c => { const row = shown.filter(g => g.category === c); if (!row.length) return null;
        const shelf = c === "Zapatillas y zapatos" || c === "Accesorios";
        return <div key={c}><h2>{c} <small className="eyebrow">{row.length}</small></h2><div className={shelf ? "shelf" : "rail"}>{row.map(g => <div key={g.id} className={shelf ? "w-40 shrink-0" : "hanger"}>{card(g)}</div>)}</div></div>; })}</div>
    : <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">{shown.map(card)}</div>}
  </section>;
}
