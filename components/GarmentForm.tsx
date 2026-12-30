"use client";
import { useState } from "react";
import { CATEGORIES, FIELDS, Garment, saveGarment, deleteGarment, checkFile, wear } from "@/lib/garments";

import GarmentPhoto from "@/components/GarmentPhoto";

function Photo({ name, label, src, required, stored }: { name: string; label: string; src?: string; required?: boolean; stored?: boolean }) {
  const [local, setPreview] = useState<string>(), preview = local ?? src, [error, setError] = useState("");
  return <label className="block cursor-pointer">
    {preview || stored ? <GarmentPhoto src={preview} alt={label} className="photo" /> : <span className="photo grid place-items-center">Elegir foto</span>}
    <span className="mt-2 block">{label}</span>
    <input name={name} type="file" accept="image/jpeg,image/png,image/webp" required={required} className="w-full text-sm" onChange={e => {
      const f = e.target.files?.[0];
      try { if (f) checkFile(f); setError(""); setPreview(f ? URL.createObjectURL(f) : undefined); }
      catch (x) { setError((x as Error).message); e.target.value = ""; setPreview(undefined); }
    }} />
    <span role="alert" className="text-red-800">{error}</span>
  </label>;
}
export default function GarmentForm({ userId, garment, onClose }: { userId: string; garment?: Garment; onClose: (message?: string) => void }) {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  async function run(task: () => Promise<string>) {
    setBusy(true); setError("");
    try { onClose(await task()); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), text = (k: string) => String(f.get(k) ?? "").trim();
    const file = (k: string) => { const v = f.get(k) as File; return v.name ? v : undefined; };
    if (!text("name")) return setError("Escribe un nombre.");
    const values: Record<string, unknown> = { name: text("name"), category: text("category"), uses: Number(text("uses")), favorite: f.has("favorite") };
    Object.keys(FIELDS).forEach(k => values[k] = text(k) || null);
    run(() => saveGarment(userId, values, file("original"), file("catalog"), garment));
  }
  return <form onSubmit={submit} onChange={() => setDirty(true)} className="view grid items-start gap-10 lg:grid-cols-2">
    <div className="grid grid-cols-2 content-start gap-4 lg:sticky lg:top-8">
      <Photo name="original" label="Fotografía original" src={garment?.originalUrl} required={!garment} stored={!!garment} />
      <Photo name="catalog" label="Foto de catálogo (opcional)" src={garment?.catalog_path ? garment.url : undefined} stored={!!garment?.catalog_path} />
    </div>
    <fieldset disabled={busy} className="flex flex-col gap-3">
      <p className="eyebrow">{garment ? garment.category : "Añadir al armario"}</p>
      <h1>{garment ? garment.name : "Nueva prenda"}</h1>
      {garment && <div className="flex flex-wrap items-center gap-6 border-y border-stone py-4">
        <p><span className="text-3xl font-light text-navy">{garment.uses}</span> <span className="eyebrow">{garment.uses === 1 ? "uso" : "usos"}</span></p>
        {garment.favorite && <p className="text-navy">♥ Favorita</p>}
        <button type="button" className="btn ml-auto" onClick={() => { if (!dirty || confirm("Se perderán los cambios sin guardar. ¿Continuar?")) run(async () => { await wear(garment); return "Uso registrado."; }); }}>Me la he puesto</button>
      </div>}
      <input className="field" name="name" required maxLength={80} defaultValue={garment?.name} placeholder="Nombre" />
      <select className="field" name="category" aria-label="Categoría" defaultValue={garment?.category}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      {Object.entries(FIELDS).map(([k, label]) => <input key={k} className="field" name={k} aria-label={label} placeholder={label} maxLength={k === "notes" || k === "description" ? 1000 : 60} defaultValue={garment?.[k as keyof typeof FIELDS] ?? ""} />)}
      <label>Número de usos<input className="field" name="uses" type="number" min={0} max={100000} step={1} required defaultValue={garment?.uses ?? 0} /></label>
      <label className="flex gap-2"><input type="checkbox" name="favorite" defaultChecked={garment?.favorite} />Favorita</label>
      <p role="alert" className="text-red-800">{error}</p>
      <button className="btn">{busy ? "Guardando…" : "Guardar prenda"}</button>
      <button type="button" onClick={() => { if (!dirty || confirm("¿Descartar los cambios?")) onClose(); }}>Volver</button>
      {garment && <button type="button" className="text-red-800" onClick={() => confirm(`¿Eliminar «${garment.name}» y sus fotos?`) && run(() => deleteGarment(garment))}>Eliminar prenda</button>}
    </fieldset>
  </form>;
}
