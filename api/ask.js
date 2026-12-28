import { z } from "zod";
import { giveVerdict, investigate } from "../agent.js";
import { Friendly, openPhone, think } from "../connections.js";
import { stories } from "../stories.js";

const changeId = z.string().regex(/^C\d$/);
const Question = z.object({
  story: z.enum(stories.map((story) => story.id)),
  undone: z.array(changeId).max(9),
  chat: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).min(1).max(20),
  decision: z.object({ id: changeId, approved: z.boolean() }).optional(),
});

// shortcut: counts per running copy of the app, use Vercel's firewall rules if someone abuses it
const LIMIT = 12;
const visits = new Map();
function tooMany(visitor) {
  const minute = Math.floor(Date.now() / 60_000);
  if (visits.minute !== minute) {
    visits.clear();
    visits.minute = minute;
  }
  visits.set(visitor, (visits.get(visitor) ?? 0) + 1);
  return visits.get(visitor) > LIMIT;
}

async function readJson(req) {
  if (req.body !== undefined) return req.body; // Vercel has already read it
  let body = "";
  for await (const chunk of req.setEncoding("utf8")) {
    body += chunk;
    if (body.length > 100_000) throw new Error("Too long");
  }
  return JSON.parse(body);
}

export default async function ask(req, res) {
  // Requiring JSON stops other websites open in the browser from using this app.
  if (req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/json")) {
    return res.writeHead(404).end();
  }
  let question;
  try {
    question = Question.parse(await readJson(req));
  } catch {
    return res.writeHead(400).end();
  }

  // Send each step as its own line, so the page can show it as it happens.
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (step) => res.write(JSON.stringify(step) + "\n");
  let phone;
  try {
    if (tooMany(req.headers["x-real-ip"] ?? req.socket.remoteAddress)) {
      throw new Friendly("That's a lot of questions. Wait a minute, then ask again.");
    }
    const { story, undone, chat, decision } = question;
    const isFirst = !decision && !chat.some((message) => message.role === "assistant"); // asking again after a failure is still the first
    phone = await openPhone(story, undone);
    const { tools, callTool } = phone;

    // The only place a change is undone: a person has just clicked a button.
    if (decision) {
      const result = decision.approved ? await callTool("undo_change", { id: decision.id }) : "Not done. You said no.";
      send({ type: "result", text: result });
      chat.push({
        role: "user",
        content: decision.approved
          ? `I approved undoing ${decision.id}, and it is done. This happened next:\n${result}\nTell me whether it helped.`
          : `I said no to undoing ${decision.id}, so nothing was changed. Reply in one sentence and do not try it again.`,
      });
    }

    const looked = new Set();
    for await (const step of investigate(chat, { ...phone, think })) {
      if (res.destroyed) return;
      if (step.type === "approval") {
        const { id } = step.args;
        const change = (await callTool("recent_changes", {})).split("\n").find((line) => line.startsWith(`${id} `));
        send(change ? { type: "approval", id, text: change } : { type: "error", text: "I couldn't tell which change to undo. Name it, such as C1." });
        continue;
      }
      send(step);
      if (step.type === "call") looked.add(step.name);
      // The first diagnosis also gets a verdict, which the page marks on the strip.
      if (step.type === "answer" && isFirst && (looked.has("read_diary") || looked.has("site_numbers"))) {
        // The answer is already on the page, so a missing verdict is no reason to show an error.
        const verdict = await giveVerdict(chat, { think, tools }).catch((error) => console.error(error));
        if (verdict) send({ type: "verdict", ...verdict });
      }
    }
  } catch (error) {
    if (!(error instanceof Friendly)) console.error(error);
    send({ type: "error", text: error instanceof Friendly ? error.message : "The doctor had a problem. Try asking again." });
  } finally {
    await phone?.close();
    res.end();
  }
}
