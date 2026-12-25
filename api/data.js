// Shared logbook for every device. Anyone can read; saving needs EDIT_PASSWORD.
import { get, put } from "@vercel/blob";
import { createHash, timingSafeEqual } from "node:crypto";

const PATH = "lease.json";
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// one reading per day, oldest first; only the date and odometer are stored, the page works out the rest
export function clean(body) {
  const v = body && body.readings;
  if (!Array.isArray(v) || v.length > 1000) throw new Error("bad list");
  const m = new Map();
  for (const r of v) {
    const n = Number(r && r.odo);
    if (!DATE.test(r && r.date) || !Number.isFinite(n) || n <= 0 || n > 1e6) throw new Error("bad entry");
    m.set(r.date, { date: r.date, odo: Math.round(n) });
  }
  return { readings: [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) };
}

const hash = (s) => createHash("sha256").update(String(s)).digest();
const json = (o, status = 200) =>
  Response.json(o, { status, headers: { "cache-control": "no-store" } });

export async function GET() {
  const r = await get(PATH, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) return json(null);
  return json(JSON.parse(await new Response(r.stream).text()));
}

export async function POST(req) {
  const pw = process.env.EDIT_PASSWORD;
  if (!pw) return json({ error: "EDIT_PASSWORD is not set on Vercel" }, 503);
  if (!timingSafeEqual(hash(req.headers.get("x-password") || ""), hash(pw)))
    return json({ error: "wrong password" }, 401);
  let data;
  try { data = clean(await req.json()); } catch { return json({ error: "invalid data" }, 400); }
  await put(PATH, JSON.stringify(data), {
    access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json",
  });
  return json(data);
}
