import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

test("a busy online AI is asked again, and its tool calls are understood", async (t) => {
  let requests = 0;
  const ai = http.createServer((req, res) => {
    if (++requests === 1) return res.writeHead(503).end("busy");
    const call = { id: "a1", type: "function", extra_content: { note: "keep me" }, function: { name: "read_diary", arguments: '{"only_errors":true}' } };
    res.end(JSON.stringify({ choices: [{ message: { content: null, tool_calls: [call] } }] }));
  });
  await new Promise((resolve) => ai.listen(0, "127.0.0.1", resolve));
  t.after(() => ai.close());
  process.env.AI_KEY = "test";
  process.env.AI_URL = `http://127.0.0.1:${ai.address().port}`;

  const { think } = await import("./connections.js");
  const reply = await think([{ role: "user", content: "Why is my site broken?" }], []);
  assert.equal(requests, 2);
  assert.equal(reply.content, "");
  assert.deepEqual(reply.tool_calls[0].function.arguments, { only_errors: true });
  assert.equal(reply.tool_calls[0].extra_content.note, "keep me");
});
