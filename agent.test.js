import test from "node:test";
import assert from "node:assert/strict";
import { investigate } from "./agent.js";

const wants = (name) => ({ role: "assistant", content: "", tool_calls: [{ function: { name, arguments: {} } }] });
const repeatLast = async (messages) => {
  const last = messages.at(-1);
  return last.role === "tool" ? { role: "assistant", content: `Saw: ${last.content}` } : wants("some_tool");
};

async function run(overrides) {
  const steps = [];
  const chat = [{ role: "user", content: "Why is my site broken?" }];
  const parts = { think: repeatLast, tools: [], callTool: async () => "done", needsApproval: () => false, ...overrides };
  for await (const step of investigate(chat, parts)) steps.push(step);
  return steps;
}

test("makes the call, shows the brain the result, then answers", async () => {
  const steps = await run({ callTool: async () => "payment failed" });
  assert.deepEqual(steps.map((s) => s.type), ["call", "result", "answer"]);
  assert.equal(steps[2].text, "Saw: payment failed");
});

test("a failed call is reported to the brain, and endless calling stops", async () => {
  const steps = await run({ think: async () => wants("x"), callTool: async () => { throw new Error("no diary"); } });
  assert.match(steps[1].text, /no diary/);
  assert.equal(steps.filter((s) => s.type === "call").length, 8);
  assert.equal(steps.at(-1).type, "error");
});

test("a risky call only happens after a yes", async () => {
  for (const approved of [false, true]) {
    let calls = 0;
    await run({ needsApproval: () => true, approve: async () => approved, callTool: async () => { calls++; return "ok"; } });
    assert.equal(calls, approved ? 1 : 0);
  }
});
