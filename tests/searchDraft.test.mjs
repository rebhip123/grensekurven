import test from "node:test";
import assert from "node:assert/strict";
import { cancelSearchQuery, scheduleSearchQuery, shouldRestoreSearchDraft } from "../src/lib/searchDraft.js";

function fakeClock() {
  let id = 0;
  const pending = new Map();
  return {
    pending,
    setTimeout(fn, delay) { assert.equal(delay, 300); pending.set(++id, fn); return id; },
    clearTimeout(key) { pending.delete(key); },
    flush() { for (const [key, fn] of pending) { pending.delete(key); fn(); } },
  };
}
test("rapid typing commits the complete query only once", () => {
  const clock = fakeClock(), timer = { current: null }, seen = [];
  for (const text of ["C", "Co", "Col", "Cola"]) scheduleSearchQuery(timer, text, value => seen.push(value), clock);
  assert.equal(clock.pending.size, 1);
  assert.deepEqual(seen, []);
  clock.flush();
  assert.deepEqual(seen, ["Cola"]);
  assert.equal(timer.current, null);
});
test("filter changes, submit and navigation can cancel a pending query", () => {
  const clock = fakeClock(), timer = { current: null }, seen = [];
  scheduleSearchQuery(timer, "Cola", value => seen.push(value), clock);
  cancelSearchQuery(timer, clock);
  clock.flush();
  assert.deepEqual(seen, []);
});
test("own navigation acknowledgments do not replace newer keyboard input; Back and external links do", () => {
  assert.equal(shouldRestoreSearchDraft("REPLACE", "own", "own"), false);
  assert.equal(shouldRestoreSearchDraft("PUSH", "own", "own"), false);
  assert.equal(shouldRestoreSearchDraft("POP", "own", "own"), true);
  assert.equal(shouldRestoreSearchDraft("REPLACE", undefined, "own"), true);
});
