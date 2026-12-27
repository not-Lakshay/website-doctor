import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "./server.js";

// With AI_KEY set, the brain is an online AI that speaks the OpenAI format. Without it, it's Ollama on this computer.
const { AI_KEY, AI_URL = "https://generativelanguage.googleapis.com/v1beta/openai", AI_EFFORT = "low" } = process.env;
export const MODEL = process.env.MODEL || (AI_KEY ? "gemini-3.5-flash-lite" : "qwen3:8b");
export const THINKING = process.env.THINKING === "on";

// The phone line: connects to the MCP server for one story and gets its list of contacts.
export async function openPhone(storyId, undone) {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createServer(storyId, undone).connect(theirs);
  const client = new Client({ name: "website-doctor-chat", version: "1.0.0" });
  await client.connect(ours);
  const contacts = (await client.listTools()).tools;
  const lookOnly = new Set(contacts.filter((tool) => tool.annotations?.readOnlyHint).map((tool) => tool.name));

  return {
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

export const think = AI_KEY ? askOnline : askOllama;

async function askOllama(messages, tools, format) {
  if (process.env.VERCEL) throw new Friendly("The doctor isn't connected to an AI yet.");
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
    throw new Friendly("I can't reach the AI. Open Ollama and try again.");
  }
  const data = await response.json();
  if (!response.ok) throw new Friendly(`The AI had a problem: ${data.error}`);
  return data.message;
}

const RETRY_WAITS = [1000, 3000]; // free AI services are often busy for a moment

async function askOnline(messages, tools, format) {
  const request = () => fetch(`${AI_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${AI_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: MODEL, tools, temperature: 0, max_tokens: 2000, reasoning_effort: AI_EFFORT,
      messages: messages.map(({ tool_name, tool_calls, ...message }) => ({
        ...message,
        tool_calls: tool_calls?.map((call) => ({ ...call, function: { ...call.function, arguments: JSON.stringify(call.function.arguments) } })),
      })),
      response_format: format && { type: "json_schema", json_schema: { name: "verdict", strict: true, schema: { ...format, additionalProperties: false } } },
    }),
  });
  let response = await request();
  for (const wait of RETRY_WAITS) {
    if (response.status < 500) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    response = await request();
  }
  if (response.status === 503) throw new Friendly("The AI is very busy right now. Try again in a minute.");
  if (response.status === 429) throw new Friendly("The doctor has used up its free AI limit for now. Try again in a minute, or tomorrow.");
  if (!response.ok) throw new Error(`AI replied ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const { content, tool_calls } = (await response.json()).choices[0].message;
  return {
    role: "assistant",
    content: content ?? "",
    // Keep every extra field: Gemini needs its own notes back with the next message.
    tool_calls: tool_calls?.map((call) => ({ ...call, function: { ...call.function, arguments: JSON.parse(call.function.arguments || "{}") } })),
  };
}

// An error whose words are safe to show to a visitor.
export class Friendly extends Error {}
