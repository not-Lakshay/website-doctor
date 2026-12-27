import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export const MODEL = process.env.MODEL ?? "qwen3:8b";
export const THINKING = process.env.THINKING === "on";

// The phone line: starts server.js for one story and gets its list of contacts.
export async function openPhone(storyId) {
  const client = new Client({ name: "website-doctor-chat", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./server.js", import.meta.url)), storyId],
    })
  );
  const contacts = (await client.listTools()).tools;
  const lookOnly = new Set(contacts.filter((tool) => tool.annotations?.readOnlyHint).map((tool) => tool.name));

  return {
    storyId,
    tools: contacts.map(({ name, description, inputSchema }) => ({
      type: "function",
      function: { name, description, parameters: inputSchema },
    })),
    // Anything not marked as look-only needs a person's OK.
    needsApproval: (name) => !lookOnly.has(name),
    async callTool(name, args) {
      const { content } = await client.callTool({ name, arguments: args });
      return content.map((part) => part.text).join("\n");
    },
    close: () => client.close(),
  };
}

// The brain: an AI model running on this laptop through Ollama.
export async function think(messages, tools, format) {
  let response;
  try {
    response = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      body: JSON.stringify({
        model: MODEL, messages, tools, format, stream: false, think: THINKING,
        options: { temperature: 0, seed: 1, num_ctx: 8192 },
      }),
    });
  } catch {
    throw new Error("I can't reach the AI. Open Ollama and try again.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(`The AI had a problem: ${data.error}`);
  return data.message;
}
