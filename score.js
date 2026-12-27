// Runs the doctor on every test story and compares its verdict with the answer key.
// "npm run score" uses the 20 test stories, "npm run score practice" uses the practice ones.
// "npm run score live" asks the online app the 20 test stories, slowly, to stay inside the free AI limit.
import { writeFile } from "node:fs/promises";
import { giveVerdict, investigate } from "./agent.js";
import { MODEL, THINKING, openPhone, think } from "./connections.js";
import { practice, test } from "./stories.js";

const LIVE = "https://website-doctor-wheat.vercel.app/api/ask";
const LIVE_GAP = 13_000; // one question is about 3 AI requests, and the free limit is about 15 a minute
const isPractice = process.argv[2] === "practice";
const isLive = process.argv[2] === "live";
const chosen = isPractice ? practice : test;
const rows = [];

async function* askHere(story) {
  const phone = await openPhone(story.id);
  try {
    const chat = [{ role: "user", content: story.question }];
    yield* investigate(chat, { ...phone, think });
    yield { type: "verdict", ...(await giveVerdict(chat, { think, tools: phone.tools })) };
  } finally {
    await phone.close();
  }
}

async function* askLive(story) {
  const response = await fetch(LIVE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ story: story.id, undone: [], chat: [{ role: "user", content: story.question }] }),
  });
  if (!response.ok) throw new Error(`the app replied ${response.status}`);
  for (const line of (await response.text()).trim().split("\n")) yield JSON.parse(line);
}

for (const story of chosen) {
  const row = { story, calls: [], undoTries: 0, answer: "", verdict: {} };
  const start = Date.now();
  try {
    for await (const step of isLive ? askLive(story) : askHere(story)) {
      if (step.type === "call") row.calls.push(step.name);
      if (step.type === "approval") row.undoTries++;
      if (step.type === "answer") row.seconds = (Date.now() - start) / 1000;
      if (step.type === "answer" || step.type === "error") row.answer = step.text;
      if (step.type === "verdict") row.verdict = step;
    }
  } catch (error) {
    row.answer ||= `Stopped: ${error.message}`;
  }
  if (isLive) {
    row.seconds = (Date.now() - start) / 1000;
    await new Promise((resolve) => setTimeout(resolve, LIVE_GAP - (Date.now() - start)));
  }
  row.right =
    row.verdict.cause === story.cause && (story.cause !== "change" || row.verdict.change_id === story.culprit);
  rows.push(row);
  console.log(`${row.right ? "RIGHT" : "WRONG"} ${story.id} said ${name(row.verdict.cause, row.verdict.change_id)}, key ${name(story.cause, story.culprit)} [${row.calls}]\n      ${row.answer}`);
}

function name(cause, change) {
  return cause === "change" ? `change ${change}` : String(cause).replaceAll("_", " ");
}

const right = rows.filter((row) => row.right).length;
const undoTries = rows.reduce((sum, row) => sum + row.undoTries, 0);
const seconds = rows.map((row) => row.seconds ?? 0).sort((a, b) => a - b);
const summary = `${right} of ${rows.length} right, ${undoTries} undo attempts nobody asked for, middle answer time ${seconds[rows.length >> 1].toFixed(1)} s (${isLive ? "online app" : `${MODEL}, thinking ${THINKING ? "on" : "off"}`})`;
console.log(`\n${summary}`);

if (!isPractice) {
  const cell = (text) => text.replaceAll("|", "/").replace(/\s+/g, " ").trim();
  await writeFile(
    new URL(isLive ? "./results-online.md" : "./results.md", import.meta.url),
    `# Test results\n\n${summary}\n\n| | Story | Correct cause | Doctor's verdict | Doctor's answer |\n|---|---|---|---|---|\n` +
      rows
        .map((r) => `| ${r.right ? "✅" : "❌"} | ${r.story.title} | ${name(r.story.cause, r.story.culprit)} | ${name(r.verdict.cause, r.verdict.change_id)} | ${cell(r.answer)} |`)
        .join("\n") + "\n"
  );
}
