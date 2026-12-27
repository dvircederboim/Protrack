import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import { verifyUser } from "../src/guard.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const req = (kid = "k1") => {
  const n = Math.floor(Date.now() / 1000), h = enc({ alg: "RS256", kid }) + "." + enc({ sub: "u1", aud: "workout-b5dfd", iss: "https://securetoken.google.com/workout-b5dfd", iat: n - 5, exp: n + 900 });
  return new Request("https://w/", { headers: { Authorization: "Bearer " + h + "." + createSign("RSA-SHA256").update(h).sign(privateKey).toString("base64url") } });
};
let fetches = 0;
globalThis.fetch = async () => { fetches++; await new Promise((r) => setTimeout(r, 30)); return new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] })); };

test("requests that arrive together on a cold start are all accepted, with one download of Google's keys", async () => {
  assert.deepEqual(await Promise.all([verifyUser(req()), verifyUser(req()), verifyUser(req())]), ["u1", "u1", "u1"]);
  assert.equal(fetches, 1);
});
test("an unknown key id is refused without downloading again and again", async () => {
  for (let i = 0; i < 5; i++) assert.equal(await verifyUser(req("nope")), null);
  assert.equal(fetches, 1);
});
