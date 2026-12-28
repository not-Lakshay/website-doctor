import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const listen = async (t, handler) => {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
};

// A stand-in AI: it reads the diary, answers, then fills in the verdict form.
let answer = "Change C3 broke it.";
async function fakeAI(req, res) {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { messages, response_format } = JSON.parse(body);
  const looked = messages.some((message) => message.role === "tool");
  const call = { id: "a1", type: "function", function: { name: "read_diary", arguments: "{}" } };
  const message = response_format ? { content: '{"cause":"change","change_id":"C3"}' } : looked ? { content: answer } : { content: null, tool_calls: [call] };
  res.end(JSON.stringify({ choices: [{ message }] }));
}

test("a question asked again after a failure still gets its verdict, and an empty answer is an error", async (t) => {
  process.env.AI_KEY = "test";
  process.env.AI_URL = await listen(t, fakeAI);
  const { default: ask } = await import("./api/ask.js");
  const app = await listen(t, ask);
  const steps = async (...chat) => {
    const response = await fetch(app, { method: "POST", headers: { "Content-Type": "application/json", Connection: "close" }, body: JSON.stringify({ story: "p1", undone: [], chat }) });
    return (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
  };
  const question = { role: "user", content: "Why is my site broken?" };

  assert.equal((await steps(question)).at(-1).type, "verdict");
  assert.equal((await steps(question, question)).at(-1).type, "verdict", "the first try got no answer");
  assert.equal((await steps(question, { role: "assistant", content: "C3." }, question)).at(-1).type, "answer", "a follow-up gets none");

  answer = "";
  assert.deepEqual((await steps(question)).map((step) => step.type), ["call", "result", "error"]);
});
