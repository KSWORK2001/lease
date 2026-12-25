import test from "node:test";
import assert from "node:assert/strict";
import { clean, POST } from "../api/data.js";

test("keeps one rounded reading per day, oldest first", () => {
  assert.deepEqual(clean({ readings: [{ date: "2026-12-24", odo: "15900.4", x: 1 }, { date: "2026-12-12", odo: 15480 }, { date: "2026-12-24", odo: 16000 }] }),
    { readings: [{ date: "2026-12-12", odo: 15480 }, { date: "2026-12-24", odo: 16000 }] });
  assert.deepEqual(clean({ readings: [] }), { readings: [] });
});

test("rejects bad data", () => {
  for (const readings of ["x", undefined, [null], [{ date: "2026-13-01", odo: 5 }], [{ date: "2026-12-01", odo: 0 }], [{ date: "2026-12-01", odo: "abc" }]])
    assert.throws(() => clean({ readings }));
});

test("saving needs the right password", async () => {
  const post = (pw) => POST(new Request("http://x/api/data", { method: "POST", headers: { "x-password": pw }, body: '{"readings":[]}' }));
  delete process.env.EDIT_PASSWORD;
  assert.equal((await post("a")).status, 503);
  process.env.EDIT_PASSWORD = "right";
  assert.equal((await post("wrong")).status, 401);
});
