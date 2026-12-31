"use client";
import { useEffect, useState } from "react";
import { sendEmailVerification, User } from "firebase/auth";
import { initialSend, logout } from "@/lib/auth";
const FAIL = "No se pudo enviar el correo. Espera un momento y pulsa «Enviar correo».";
export default function Verify({ user }: { user: User }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { initialSend?.then(r => { if (r?.uid === user.uid) setMsg(r.ok ? "Correo enviado." : FAIL); }); }, [user.uid]);
  async function run(task: () => Promise<string>, fail: string) {
    setBusy(true); setMsg("");
    try { setMsg(await task()); }
    catch (e) {
      // TEMPORAL: diagnóstico. No se registra customData, que podría contener datos de sesión
      const { name, code = "sin código", message = "sin mensaje", stack } = e as { name?: string; code?: string; message?: string; stack?: string };
      console.error("Verify: fallo en Firebase", { name, code, message, stack });
      setMsg(`${fail} [${code}] ${message}`);
    }
    setBusy(false);
  }
  return <main className="view mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
    <h1>Verifica tu correo</h1>
    <p>Para entrar, abre el enlace de verificación que llega a {user.email}. Mira también en spam.</p>
    <button className="btn" disabled={busy} onClick={() => run(async () => { await user.reload(); if (!user.emailVerified) return "Aún no está verificado."; await user.getIdToken(true); location.reload(); return "Verificado. Entrando…"; }, "No se pudo comprobar. Revisa la conexión.")}>Ya lo he verificado</button>
    <button className="link" disabled={busy} onClick={() => run(async () => { await sendEmailVerification(user); return "Correo enviado."; }, FAIL)}>Enviar correo</button>
    <button className="link" onClick={() => logout()}>Cerrar sesión</button>
    <p role="status">{msg}</p>
  </main>;
}
