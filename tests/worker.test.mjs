
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

const env = { ORIGINS: "http://localhost:3000", CLOUD_NAME: "c", API_KEY: "k", API_SECRET: "s", FIREBASE_API_KEY: "f" };
const id = (u, n = 1) => `vestia/${u}/00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const many = (u, n) => Array.from({ length: n }, (_, i) => id(u, i));

async function call(body, { uid = "ana", verified = true, origin = env.ORIGINS, auth = "Bearer a.b.c", destroy = "ok", type = "application/json", google = 200, disabled = false, ip } = {}) {
  let destroyed = 0, listed = "";
  globalThis.fetch = async url => {
    if (url.includes("accounts:lookup")) return Response.json({ users: [{ localId: uid, emailVerified: verified, disabled }] }, { status: google });
    if (url.includes("/destroy")) { destroyed++; return Response.json({ result: destroy }); }
    listed = url;
    return Response.json({ resources: [{ public_id: id(uid) }], next_cursor: url.includes("next_cursor") ? undefined : "abc123" });
  };

  const res = await worker.fetch(new Request("http://w", {
    method: "POST",
    headers: {
      origin,
      authorization: auth,
      "content-type": type,
      ...(ip && { "cf-connecting-ip": ip })
    },
    body: typeof body === "string" ? body : JSON.stringify(body)
  }), env);

  return { status: res.status, data: await res.json(), destroyed, listed };
}

const is = async (status, body, o) => assert.equal((await call(body, o)).status, status);

test("aislamiento", async () => {
  await is(403, { action: "view", ids: [id("bob")] });
  await is(403, { action: "delete", ids: [id("bob")] });
});

test("token, usuario sin verificar y origen", async () => {
  await is(401, { action: "list" }, { auth: "a.b.c" });
  await is(200, { action: "list" }, { verified: false });
  await is(403, { action: "list" }, { origin: "http://mal.es" });
});

test("entrada inválida", async () => {
  await is(400, "{");
  await is(400, "null");
  await is(400, { action: "toString" });
  await is(400, { action: "sign-upload", kind: "x" });
});

test("límites", async () => {
  await is(200, { action: "view", ids: many("ana", 100) });
  await is(400, { action: "view", ids: many("ana", 101) });
  await is(400, { action: "delete", ids: many("ana", 21) });
});

test("borrado de 20 y fallo", async () => {
  assert.equal((await call({ action: "delete", ids: many("ana", 20) })).destroyed, 20);
  await is(502, { action: "delete", ids: [id("ana")] }, { destroy: "error" });
});

test("paginación con cursor", async () => {
  const first = await call({ action: "list" });
  assert.equal(first.data.next, "abc123");

  const second = await call({ action: "list", cursor: first.data.next });
  assert.match(second.listed, /next_cursor=abc123/);
  assert.equal(second.data.next, undefined);

  await is(400, { action: "list", cursor: "a&b" });
});

test("ids generados, incluidos avatares", async () => {
  for (const kind of ["g", "avatar"]) {
    const { data } = await call({ action: "sign-upload", kind });
    await is(200, { action: "view", ids: [data.fields.public_id] });
    await is(200, { action: "delete", ids: [data.fields.public_id] });
  }
});

test("tipo, cuenta desactivada y fallo de Google", async () => {
  await is(415, { action: "list" }, { type: "text/plain" });
  await is(401, { action: "list" }, { disabled: true });
  await is(502, { action: "list" }, { google: 503 });
});

test("freno por IP", async () => {
  for (let i = 0; i < 200; i++) {
    await call({ action: "list" }, { uid: `u${i}`, ip: "1.1.1.1" });
  }
  await is(429, { action: "list" }, { uid: "z", ip: "1.1.1.1" });
});

test("freno por instancia", async () => {
  for (let i = 0; i < 90; i++) {
    await is(200, { action: "list" }, { uid: "eva" });
  }
  await is(429, { action: "list" }, { uid: "eva" });
});
