// Cloudflare Worker (plan gratuito): el API Secret de Cloudinary solo vive aquí
const sha1 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin") ?? "";
    const headers = { "access-control-allow-origin": env.ORIGINS.split(",").includes(origin) ? origin : "null", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "POST" };
    const reply = (body, status = 200) => Response.json(body, { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply({}, 405);
    const idToken = (req.headers.get("authorization") ?? "").replace("Bearer ", "");
    const who = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`, { method: "POST", body: JSON.stringify({ idToken }) });
    const uid = who.ok ? (await who.json()).users?.[0]?.localId : null;
    if (!uid) return reply({ error: "auth" }, 401);
    const { action, ids = [], kind } = await req.json();
    const prefix = `vestia/${uid}/`, base = `https://api.cloudinary.com/v1_1/${env.CLOUD_NAME}`;
    if (!Array.isArray(ids) || ids.some(i => typeof i !== "string" || !i.startsWith(prefix) || !/^[\w/-]+$/.test(i))) return reply({ error: "forbidden" }, 403);
    const sign = async p => ({ ...p, signature: await sha1(Object.keys(p).sort().map(k => `${k}=${p[k]}`).join("&") + env.API_SECRET), api_key: env.API_KEY });
    const timestamp = Math.floor(Date.now() / 1000);
    if (action === "sign-upload") {
      const public_id = `${prefix}${kind === "avatar" ? "avatar-" : ""}${crypto.randomUUID()}`;
      return reply({ url: `${base}/image/upload`, fields: await sign({ allowed_formats: "jpg,png,webp", format: "jpg", public_id, timestamp, type: "authenticated" }) });
    }
    if (action === "view") {
      const urls = {};
      for (const public_id of ids) urls[public_id] = `${base}/image/download?${new URLSearchParams(await sign({ expires_at: timestamp + 3600, format: "jpg", public_id, timestamp, type: "authenticated" }))}`;
      return reply({ urls });
    }
    if (action === "delete") {
      for (const public_id of ids.slice(0, 20)) {
        const res = await fetch(`${base}/image/destroy`, { method: "POST", body: new URLSearchParams(await sign({ invalidate: true, public_id, timestamp, type: "authenticated" })) });
        const out = res.ok ? await res.json() : {};
        if (!["ok", "not found"].includes(out.result)) return reply({ error: "delete" }, 502);
      }
      return reply({ ok: true });
    }
    if (action === "list") {
      const res = await fetch(`${base}/resources/image/authenticated?prefix=${prefix}&max_results=500`, { headers: { authorization: "Basic " + btoa(`${env.API_KEY}:${env.API_SECRET}`) } });
      if (!res.ok) return reply({ error: "list" }, 502);
      return reply({ files: (await res.json()).resources.map(r => ({ id: r.public_id, created: r.created_at })) });
    }
    return reply({ error: "action" }, 400);
  }
};
