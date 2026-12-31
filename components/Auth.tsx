"use client";
import { useState } from "react";
import { login, signup, recover } from "@/lib/auth";
type Mode = "login" | "signup" | "recover";
const TITLE = { login: "Entrar", signup: "Crear cuenta", recover: "Recuperar contraseña" };
export default function Auth() {
  const [mode, setMode] = useState<Mode>("login");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), email = String(f.get("email")), password = String(f.get("password"));
    setBusy(true); setMsg("");
    try {
      if (mode === "login") await login(email, password);
      else if (mode === "signup") await signup(email, password);
      else { await recover(email); setMsg("Si la cuenta existe, recibirás un correo."); }
    } catch (x) {
      const code = (x as { code?: string }).code ?? "";
      setMsg(({ "auth/invalid-credential": "Correo o contraseña incorrectos.", "auth/email-already-in-use": "Ese correo ya tiene cuenta.", "auth/weak-password": "La contraseña es demasiado débil.", "auth/network-request-failed": "Sin conexión. Revisa tu red.", "auth/user-disabled": "Esta cuenta está desactivada.", "auth/too-many-requests": "Demasiados intentos. Espera un momento." } as Record<string, string>)[code] ?? "No se pudo completar. Inténtalo más tarde.");
    }
    setBusy(false);
  }
  return <main className="mx-auto flex min-h-dvh max-w-sm view flex-col justify-center gap-6 p-6">
    <div><h1 className="display text-navy">VESTIA</h1><p>Your Wardrobe. Your Style. Your Rules.</p></div>
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input className="field" name="email" type="email" required placeholder="Correo" />
      {mode !== "recover" && <input className="field" name="password" type="password" required minLength={8} placeholder="Contraseña" />}
      <button className="btn" disabled={busy}>{busy ? "Un momento…" : TITLE[mode]}</button>
      <p role="status">{msg}</p>
    </form>
    {(["login","signup","recover"] as const).filter(m => m !== mode).map(m => <button key={m} className="link text-left" onClick={() => { setMode(m); setMsg(""); }}>{TITLE[m]}</button>)}
  </main>;
}
