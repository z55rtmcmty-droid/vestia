"use client";
import { useEffect, useState } from "react";
import { forgetUrl } from "@/lib/photos";
export default function GarmentPhoto({ src, alt, className = "" }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <span role="img" aria-label={`${alt}: foto no disponible`} className={`${className} grid place-items-center p-1 text-center text-xs`}>Foto no disponible</span>;
  return <img src={src} alt={alt} loading="lazy" className={className} onError={() => { forgetUrl(src); setFailed(true); window.dispatchEvent(new Event("photo-error")); }} />;
}
