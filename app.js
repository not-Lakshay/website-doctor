import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { giveVerdict, investigate } from "./agent.js";
import { openPhone, think } from "./connections.js";
import { stories } from "./stories.js";

const PORT = 4000;
const FILES = {
  "/": ["index.html", "text/html"],
  "/style.css": ["style.css", "text/css"],
  "/font.css": ["font.css", "text/css"],
  "/page.js": ["page.js", "text/javascript"],
  "/strip.js": ["strip.js", "text/javascript"],
  "/evidence.js": ["evidence.js", "text/javascript"],
};

const Question = z.object({
  story: z.enum(stories.map((story) => story.id)),
  chat: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .min(1)
    .max(40),
});
const Decision = z.object({ id: z.string(), approved: z.boolean() });

// shortcut: one conversation at a time, keep one phone per visitor before putting this online
let phone;
async function phoneFor({ story, chat }) {
  if (!phone || phone.storyId !== story || chat.length === 1) {
    await phone?.close();
    phone = undefined;
    phone = await openPhone(story);
  }
  return phone;
}

const waiting = new Map(); // approval id -> function that takes the person's yes or no

async function readJson(req, shape) {
  // Requiring JSON stops other websites open in the browser from using this app.
  if (req.headers["content-type"] !== "application/json") throw new Error("Not JSON");
  let body = "";
  for await (const chunk of req.setEncoding("utf8")) {
    body += chunk;
    if (body.length > 400_000) throw new Error("Too long");
  }
  return shape.parse(JSON.parse(body));
}

async function answer({ story, chat }, res) {
  // Send each step as its own line, so the page can show it as it happens.
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  const isFirst = chat.length === 1;
  const looked = new Set();
  const send = (step) => res.write(JSON.stringify(step) + "\n");
  try {
    const { tools, needsApproval, callTool } = await phoneFor({ story, chat });

    const approve = async (name, args) => {
      const changes = (await callTool("recent_changes", {})).split("\n");
      const change = changes.find((line) => line.startsWith(`${args.id} `));
      const id = randomUUID();
      const decision = new Promise((resolve) => waiting.set(id, resolve));
      const giveUp = () => waiting.get(id)?.(false); // the page was closed
      res.once("close", giveUp);
      if (res.destroyed) giveUp();
      send({ type: "approval", id, text: change ?? `${name} ${JSON.stringify(args)}` });
      const approved = await decision;
      waiting.delete(id);
      res.off("close", giveUp);
      return approved;
    };

    for await (const step of investigate(chat, { think, tools, callTool, needsApproval, approve })) {
      if (res.destroyed) return;
      send(step);
      if (step.type === "call") looked.add(step.name);
      // The first diagnosis also gets a verdict, which the page marks on the strip.
      if (step.type === "answer" && isFirst && (looked.has("read_diary") || looked.has("site_numbers"))) {
        send({ type: "verdict", ...(await giveVerdict(chat, { think, tools })) });
      }
    }
  } catch (error) {
    send({ type: "error", text: error.message });
  }
  res.end();
}

const app = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && Object.hasOwn(FILES, req.url)) {
      const [file, type] = FILES[req.url];
      const body = await readFile(new URL(`./public/${file}`, import.meta.url));
      return res.setHeader("Content-Type", `${type}; charset=utf-8`).end(body);
    }
    switch (`${req.method} ${req.url}`) {
      case "GET /stories":
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify(stories.map(({ id, title, question }) => ({ id, title, question }))));
      case "POST /ask":
        return await answer(await readJson(req, Question), res);
      case "POST /approve": {
        const { id, approved } = await readJson(req, Decision);
        const decide = waiting.get(id);
        decide?.(approved);
        return res.writeHead(decide ? 204 : 404).end();
      }
      default:
        return res.writeHead(404).end();
    }
  } catch {
    res.writeHead(400).end();
  }
});

app.listen(PORT, "127.0.0.1", () => console.log(`Website Doctor is open at http://localhost:${PORT}`));
