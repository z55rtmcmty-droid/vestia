
// Cloudflare Worker: el API Secret de Cloudinary solo vive aquí
const sha1 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");

// NO es un rate limiting real: cada instancia cuenta aparte y olvida al reiniciarse
const hits = new Map();

function limited(uid, max = 90) {
  const now = Date.now(), h = hits.get(uid);
  if (!h || now - h.start > 60000) {
    if (hits.size >= 500) for (const [k, v] of hits) if (now - v.start > 60000) hits.delete(k);
    if (hits.size >= 500) hits.delete(hits.keys().next().value);
    hits.set(uid, { start: now, n: 1 });
    return false;
  }
  return ++h.n > max;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin") ?? "";
    const allowed = (env.ORIGINS ?? "").split(",").map(o => o.trim()).filter(Boolean).includes(origin);
    const headers = {
      vary: "origin",
      "cache-control": "no-store",
      ...(allowed && {
        "access-control-allow-origin": origin,
        "access-control-allow-headers": "authorization,content-type",
        "access-control-allow-methods": "POST"
      })
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers });

    if (!allowed) return reply({ error: "origin" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply({ error: "method" }, 405);
    if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return reply({ error: "type" }, 415);

    const ip = req.headers.get("cf-connecting-ip");
    if (ip && limited(`ip:${ip}`, 200)) return reply({ error: "rate" }, 429);

    try {
      const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
      if (!token || token.length > 4096) return reply({ error: "auth" }, 401);

      let body;
      try {
        const text = await req.text();
        if (text.length > 16000) return reply({ error: "size" }, 413);
        body = JSON.parse(text);
      } catch {
        return reply({ error: "json" }, 400);
      }

      const who = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ idToken: token })
        }
      );

      if (who.status >= 500) return reply({ error: "auth-service" }, 502);

      const user = who.ok ? (await who.json()).users?.[0] : null;
      if (!user?.localId || user.disabled) return reply({ error: "auth" }, 401);

      const uid = user.localId;
      if (limited(uid)) return reply({ error: "rate" }, 429);

      const { action, kind = "g", ids = [] } = body ?? {};
      const max = { "sign-upload": 0, view: 100, delete: 20, list: 0 };

      if (!Object.hasOwn(max, action)) return reply({ error: "action" }, 400);
      if (!Array.isArray(ids) || ids.length > max[action] || (max[action] && !ids.length)) {
        return reply({ error: "ids" }, 400);
      }

      const prefix = `vestia/${uid}/`;
      const base = `https://api.cloudinary.com/v1_1/${env.CLOUD_NAME}`;

      if (!ids.every(i =>
        typeof i === "string" &&
        i.startsWith(prefix) &&
        /^(avatar-)?[0-9a-f-]{36}$/.test(i.slice(prefix.length))
      )) {
        return reply({ error: "forbidden" }, 403);
      }

      const sign = async p => ({
        ...p,
        signature: await sha1(
          Object.keys(p).sort().map(k => `${k}=${p[k]}`).join("&") + env.API_SECRET
        ),
        api_key: env.API_KEY
      });

      const timestamp = Math.floor(Date.now() / 1000);

      if (action === "sign-upload") {
        if (kind !== "g" && kind !== "avatar") return reply({ error: "kind" }, 400);

        const public_id = `${prefix}${kind === "avatar" ? "avatar-" : ""}${crypto.randomUUID()}`;

        return reply({
          url: `${base}/image/upload`,
          fields: await sign({
            allowed_formats: "jpg,png,webp",
            format: "jpg",
            public_id,
            timestamp,
            type: "authenticated"
          })
        });
      }

      if (action === "view") {
        const urls = {};
        for (const public_id of ids) {
          urls[public_id] = `${base}/image/download?${new URLSearchParams(
            await sign({
              expires_at: timestamp + 3600,
              format: "jpg",
              public_id,
              timestamp,
              type: "authenticated"
            })
          )}`;
        }
        return reply({ urls });
      }

      if (action === "delete") {
        for (const public_id of ids) {
          const res = await fetch(`${base}/image/destroy`, {
            method: "POST",
            body: new URLSearchParams(await sign({
              invalidate: true,
              public_id,
              timestamp,
              type: "authenticated"
            }))
          });

          if (!res.ok || !["ok", "not found"].includes((await res.json()).result)) {
            return reply({ error: "delete" }, 502);
          }
        }
        return reply({ ok: true });
      }

      // Una página de 500 por petición; el cliente sigue con el cursor
      const { cursor } = body;

      if (cursor !== undefined &&
        !(typeof cursor === "string" && /^[\w+\/=-]{1,500}$/.test(cursor))) {
        return reply({ error: "cursor" }, 400);
      }

      const res = await fetch(
        `${base}/resources/image/authenticated?prefix=${encodeURIComponent(prefix)}&max_results=500${cursor ? `&next_cursor=${encodeURIComponent(cursor)}` : ""}`,
        {
          headers: {
            authorization: "Basic " + btoa(`${env.API_KEY}:${env.API_SECRET}`)
          }
        }
      );

      if (!res.ok) return reply({ error: "list" }, 502);

      const data = await res.json();

      return reply({
        files: data.resources.map(r => ({
          id: r.public_id,
          created: r.created_at
        })),
        next: data.next_cursor
      });

    } catch {
      return reply({ error: "server" }, 500);
    }
  }
};
