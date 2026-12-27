// Run with node --test scripts/applause.test.mjs (Node 22.18+).
import test from "node:test";
import assert from "node:assert/strict";
import { addHearts, DAILY_HEARTS, HEART_BATCH } from "../lib/applause.ts";

test("a retried batch is counted once even after another reader votes", () => {
  const a = addHearts(undefined, "a", "1", 3, 1);
  const b = addHearts(a, "b", "1", 5, 1);
  assert.equal(b.total, 8);
  assert.equal(addHearts(b, "a", "1", 3, 1), b);
  assert.equal(a.total, 3);
});

test("the 51st tap and later batches still count", () => {
  let tally = addHearts(undefined, "a", "1", 50, 1);
  tally = addHearts(tally, "a", "2", 1, 1);
  assert.equal(tally.total, 51);
  for (let i = 0; i < 100; i++)
    tally = addHearts(tally, "a", String(i + 3), HEART_BATCH, 1);
  assert.equal(tally.total, 51 + 100 * HEART_BATCH);
});

test("the per-tag allowance resets each day, but the total persists", () => {
  let tally = addHearts(undefined, "a", "1", DAILY_HEARTS - 5, 1);
  tally = addHearts(tally, "a", "2", 15, 1);
  assert.equal(tally.total, DAILY_HEARTS);
  assert.equal(addHearts(tally, "a", "3", 10, 1), tally);
  tally = addHearts(tally, "b", "4", 10, 1);
  assert.equal(tally.total, DAILY_HEARTS + 10);
  tally = addHearts(tally, "c", "5", 2, 2);
  assert.equal(tally.total, DAILY_HEARTS + 12);
  assert.deepEqual(tally.recent, [{ tag: "c", count: 2, batches: ["5"] }]);
});

test("stored history stays bounded without capping the public total", () => {
  let tally;
  for (let i = 0; i < 170; i++) {
    for (let b = 0; b < 10; b++)
      tally = addHearts(tally, String(i), String(b), 1, 1);
  }
  assert.equal(tally.total, 1700);
  assert.equal(tally.recent.length, 128);
  assert.equal(tally.recent[0].batches.length, 8);
});
