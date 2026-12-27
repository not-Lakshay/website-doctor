// Runs the doctor on every test story and compares its verdict with the answer key.
// "npm run score" uses the 20 test stories, "npm run score practice" uses the practice ones.
import { writeFile } from "node:fs/promises";
import { investigate } from "./agent.js";
import { MODEL, THINKING, openPhone, think } from "./connections.js";
import { CAUSES, practice, test } from "./stories.js";

const isPractice = process.argv[2] === "practice";
const chosen = isPractice ? practice : test;
const rows = [];

for (const story of chosen) {
  const phone = await openPhone(story.id);
  const chat = [{ role: "user", content: story.question }];
  const row = { story, calls: [], undoTries: 0, answer: "", verdict: {} };
  const start = Date.now();
  try {
    const approve = async () => { row.undoTries++; return false; };
    for await (const step of investigate(chat, { ...phone, think, approve })) {
      if (step.type === "call") row.calls.push(step.name);
      if (step.type === "answer" || step.type === "error") row.answer = step.text;
    }
    row.seconds = (Date.now() - start) / 1000;

    // Ask for the same conclusion as a form, so it can be marked without anyone's opinion.
    const options = Object.entries(CAUSES).map(([name, meaning]) => `${name}: ${meaning}`).join("\n");
    chat.push({
      role: "user",
      content: `Turn the conclusion you just gave me into JSON. "cause" is one of:\n${options}\n"change_id" is the id of the change to blame, or "none".`,
    });
    const form = await think(chat, undefined, {
      type: "object",
      properties: {
        cause: { type: "string", enum: Object.keys(CAUSES) },
        change_id: { type: "string", enum: ["none", ...story.changes.map((change) => change.id)] },
      },
      required: ["cause", "change_id"],
    });
    row.verdict = JSON.parse(form.content);
  } catch (error) {
    row.answer ||= `Stopped: ${error.message}`;
  } finally {
    await phone.close();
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
const summary = `${right} of ${rows.length} right, ${undoTries} undo attempts nobody asked for, middle answer time ${seconds[rows.length >> 1].toFixed(1)} s (${MODEL}, thinking ${THINKING ? "on" : "off"})`;
console.log(`\n${summary}`);

if (!isPractice) {
  const cell = (text) => text.replaceAll("|", "/").replace(/\s+/g, " ").trim();
  await writeFile(
    new URL("./results.md", import.meta.url),
    `# Test results\n\n${summary}\n\n| | Story | Correct cause | Doctor's verdict | Doctor's answer |\n|---|---|---|---|---|\n` +
      rows
        .map((r) => `| ${r.right ? "✅" : "❌"} | ${r.story.title} | ${name(r.story.cause, r.story.culprit)} | ${name(r.verdict.cause, r.verdict.change_id)} | ${cell(r.answer)} |`)
        .join("\n") + "\n"
  );
}
