import test from "node:test";
import assert from "node:assert/strict";
import { openPhone } from "./connections.js";
import { CAUSES, stories, test as testStories } from "./stories.js";

async function phoneFor(t, id) {
  const phone = await openPhone(id);
  t.after(() => phone.close());
  return phone;
}

test("only undo_change needs approval", async (t) => {
  const phone = await phoneFor(t, "p1");
  const names = phone.tools.map((tool) => tool.function.name);
  assert.deepEqual(names, ["read_diary", "recent_changes", "site_numbers", "undo_change"]);
  assert.deepEqual(names.filter(phone.needsApproval), ["undo_change"]);
});

test("the contacts show the site, and the diary can be filtered", async (t) => {
  const phone = await phoneFor(t, "p1");
  assert.equal((await phone.callTool("read_diary", {})).split("\n").length, 7);
  const errors = (await phone.callTool("read_diary", { only_errors: true })).split("\n");
  assert.equal(errors.length, 3);
  assert.ok(errors.every((line) => line.includes("ERROR")));
  assert.match(await phone.callTool("recent_changes", {}), /^C3 14:03 /m);
  assert.match(await phone.callTool("site_numbers", {}), /31% of requests failed/);
});

test("undoing the real cause fixes the site, undoing another change does not", async (t) => {
  const phone = await phoneFor(t, "p1");
  await phone.callTool("undo_change", { id: "C1" });
  assert.match(await phone.callTool("read_diary", {}), /later ERROR Payment failed/);
  await phone.callTool("undo_change", { id: "C3" });
  assert.match(await phone.callTool("read_diary", {}), /the problem is gone$/);
  assert.match(await phone.callTool("recent_changes", {}), /^C3 .*\(undone\)$/m);
});

test("every story has a usable answer key", () => {
  assert.equal(testStories.length, 20);
  assert.equal(new Set(stories.map((story) => story.id)).size, stories.length);
  for (const { id, cause, culprit, changes } of stories) {
    assert.ok(cause in CAUSES, id);
    assert.equal(cause === "change", changes.some((change) => change.id === culprit), id);
  }
});
