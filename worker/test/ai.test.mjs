import { test } from "node:test";
import assert from "node:assert/strict";
import { facts, results, aiRoute } from "../src/ai.js";

test("only known fields reach the model, at most five trainees", () => {
  const f = facts(Array(9).fill({ name: "דנה", email: "a@b.c", idle: 8, weeks: [0, 3, 4, 4, 9], chat: [{ by: "x", d: 1, text: "<b>כואב לי\nהגב</b>" }] }));
  assert.equal(f.length, 5);
  assert.ok(!JSON.stringify(f).includes("דנה") && !JSON.stringify(f).includes("a@b.c"));
  assert.deepEqual(f[0].workoutsPerWeekNewestFirst, [0, 3, 4, 4]);
  assert.equal(f[0].daysSinceFoodLog, undefined);
  assert.ok(!/[<>\n]/.test(f[0].chatNewestLast[0].text));
});
test("an invented number, a link, or a missing answer is dropped", () => {
  const f = facts([{ idle: 8 }, { idle: 2 }, { idle: 3 }, { idle: 4 }]);
  const r = results({ items: [{ id: "1", slip: true, why: "8 ימים בלי אימון", msg: "מה קורה?" }, { id: "2", slip: true, why: "15 ימים בלי אימון", msg: "מה קורה?" }, { id: "3", slip: true, why: "ירידה", msg: "https://x.y" }] }, f);
  assert.deepEqual(r, [{ slip: true, why: "8 ימים בלי אימון", msg: "מה קורה?" }, null, null, null]);
});
test("nobody gets in without signing in", async () => {
  assert.equal((await aiRoute(new Request("https://w/ai/watch", { method: "POST", body: "{}" }), {})).status, 401);
});
