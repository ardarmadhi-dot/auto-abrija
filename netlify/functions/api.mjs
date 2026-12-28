import { getStore } from "@netlify/blobs";

export const config = { path: "/api" };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req) => {
  const store = getStore({ name: "abrija", consistency: "strong" });
  const CODE = process.env.ADMIN_CODE || "abrijarent";

  if (req.method === "GET") {
    const img = new URL(req.url).searchParams.get("img");
    if (img) {
      const buf = await store.get("img/" + img, { type: "arrayBuffer" });
      return buf ? new Response(buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } }) : json({}, 404);
    }
    return json((await store.get("data", { type: "json" })) || { cars: [], settings: null });
  }

  let b;
  try { b = await req.json(); } catch { return json({ error: "Kërkesë e gabuar" }, 400); }
  if (b.code !== CODE) return json({ error: "Kodi është gabim" }, 401);
  if (b.action === "login") return json({ ok: true });
  if (b.action === "upload") {
    const id = crypto.randomUUID();
    const buf = Buffer.from(b.image, "base64");
    await store.set("img/" + id, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    return json({ id });
  }
  if (b.action === "save") {
    const old = (await store.get("data", { type: "json" })) || { cars: [] };
    await store.setJSON("data", b.data);
    const keep = new Set(b.data.cars.map((c) => c.img));
    await Promise.all(old.cars.filter((c) => c.img && !keep.has(c.img)).map((c) => store.delete("img/" + c.img)));
    return json({ ok: true });
  }
  return json({ error: "Veprim i panjohur" }, 400);
};
