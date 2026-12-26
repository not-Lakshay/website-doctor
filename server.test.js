import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("an AI app can find and call read_diary", async (t) => {
  const client = new Client({ name: "test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./server.js", import.meta.url))],
    })
  );

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["read_diary"]);

  const read = async (args) =>
    (await client.callTool({ name: "read_diary", arguments: args })).content[0].text.split("\n");
  assert.equal((await read({})).length, 8);
  const errors = await read({ only_errors: true });
  assert.equal(errors.length, 3);
  assert.ok(errors.every((line) => line.includes("ERROR")));
});
