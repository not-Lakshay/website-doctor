import test from "node:test";
import assert from "node:assert/strict";
import { investigate } from "./agent.js";

const wantsDiary = { role: "assistant", content: "", tool_calls: [{ function: { name: "read_diary", arguments: {} } }] };
const question = [{ role: "user", content: "Why is my site broken?" }];

async function run(think, callTool) {
  const steps = [];
  for await (const step of investigate(question, { think, tools: [], callTool })) steps.push(step);
  return steps;
}

test("makes the call, shows the brain the result, then answers", async () => {
  const think = async (messages) => {
    const last = messages.at(-1);
    return last.role === "tool" ? { role: "assistant", content: `Saw: ${last.content}` } : wantsDiary;
  };
  const steps = await run(think, async () => "payment failed");
  assert.deepEqual(steps.map((s) => s.type), ["call", "result", "answer"]);
  assert.equal(steps[2].text, "Saw: payment failed");
});

test("a failed call is reported to the brain, and endless calling stops", async () => {
  const steps = await run(async () => wantsDiary, async () => { throw new Error("no diary"); });
  assert.match(steps[1].text, /no diary/);
  assert.equal(steps.filter((s) => s.type === "call").length, 5);
  assert.equal(steps.at(-1).type, "error");
});
