import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Two files describe the same worker: the root one is what the app uses, the other is the copy deployed by GitHub Actions.
test("both wrangler.toml files describe the same worker", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#") && !l.startsWith("main =")).join("\n");
  assert.equal(read("../../wrangler.toml"), read("../wrangler.toml"));
});
