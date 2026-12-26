import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { z } from "zod";
import { investigate } from "./agent.js";

const PORT = 4000;
const MODEL = "qwen3:8b";

// The phone line: start server.js and get its list of contacts.
const phone = new Client({ name: "website-doctor-chat", version: "0.1.0" });
await phone.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("./server.js", import.meta.url))],
  })
);
const tools = (await phone.listTools()).tools.map(({ name, description, inputSchema }) => ({
  type: "function",
  function: { name, description, parameters: inputSchema },
}));

async function callTool(name, args) {
  const { content } = await phone.callTool({ name, arguments: args });
  return content.map((part) => part.text).join("\n");
}

// The brain: an AI model running on this laptop through Ollama.
async function think(messages, tools) {
  let response;
  try {
    response = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      body: JSON.stringify({ model: MODEL, messages, tools, stream: false, think: false, options: { temperature: 0 } }),
    });
  } catch {
    throw new Error("I can't reach the AI. Open Ollama and try again.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(`The AI had a problem: ${data.error}`);
  return data.message;
}

const Chat = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
  .min(1)
  .max(40);

async function readJson(req) {
  let body = "";
  for await (const chunk of req.setEncoding("utf8")) {
    body += chunk;
    if (body.length > 400_000) throw new Error("Too long");
  }
  return JSON.parse(body);
}

const app = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(await readFile(new URL("./index.html", import.meta.url)));
  }
  // Requiring JSON stops other websites open in the browser from using this address.
  if (req.method !== "POST" || req.url !== "/ask" || req.headers["content-type"] !== "application/json") {
    return res.writeHead(404).end();
  }

  let chat;
  try {
    chat = Chat.parse(await readJson(req));
  } catch {
    return res.writeHead(400).end();
  }

  // Send each step as its own line, so the page can show it as it happens.
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  const send = (step) => res.write(JSON.stringify(step) + "\n");
  try {
    for await (const step of investigate(chat, { think, tools, callTool })) send(step);
  } catch (error) {
    send({ type: "error", text: error.message });
  }
  res.end();
});

app.listen(PORT, "127.0.0.1", () => console.log(`Website Doctor is open at http://localhost:${PORT}`));
