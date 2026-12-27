import test from "node:test";
import assert from "node:assert/strict";
import { openPhone } from "./connections.js";
import { stories } from "./stories.js";
import { addEvidence, nothing } from "./public/evidence.js";

test("the page can place everything the contacts say", async (t) => {
  const phone = await openPhone("p1");
  t.after(() => phone.close());
  let evidence = nothing;
  for (const name of ["read_diary", "recent_changes", "site_numbers"]) {
    evidence = addEvidence(evidence, name, await phone.callTool(name, {}));
  }
  const { diary, changes, numbers } = stories[0];
  assert.deepEqual([evidence.diary.length, evidence.changes.length, evidence.numbers.length], [diary.length, changes.length, numbers.length]);
  assert.equal(evidence.changes[2].at, 14 * 60 + 3);

  evidence = addEvidence(evidence, "read_diary", await phone.callTool("read_diary", { only_errors: true }));
  assert.equal(evidence.diary.length, diary.length);

  evidence = addEvidence(evidence, "undo_change", await phone.callTool("undo_change", { id: "C3" }));
  assert.equal(evidence.changes[2].undone, true);
  assert.deepEqual([evidence.numbers.at(-1).time, evidence.numbers.at(-1).failed], ["later", 0]);
});

test("times after midnight come after times before it", () => {
  const { diary } = addEvidence(nothing, "read_diary", "23:40 OK    Fine\n00:03 ERROR Broken");
  assert.ok(diary[1].at > diary[0].at);
});

test("a diary that starts after midnight lands on the same day as the numbers", () => {
  const diary = addEvidence(nothing, "read_diary", "00:03 ERROR Broken");
  const both = addEvidence(diary, "site_numbers", "23:30  9 visitors a minute, 0% of requests failed, pages took 200 ms\n00:10  8 visitors a minute, 88% of requests failed, pages took 40 ms");
  assert.ok(both.diary[0].at > both.numbers[0].at && both.diary[0].at < both.numbers[1].at);
});
