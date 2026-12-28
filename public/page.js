import { addEvidence, nothing } from "./evidence.js";
import { drawStrip } from "./strip.js";

const $ = (selector) => document.querySelector(selector);
const plot = $("#plot"), reading = $("#reading"), thread = $("#thread"), form = $("#ask"), picker = $("#picker");
const send = form.querySelector("button");

const LOOKING = {
  read_diary: "Read the diary",
  recent_changes: "Checked recent changes",
  site_numbers: "Checked the site's numbers",
  undo_change: "Asked to undo a change",
};
const HEADLINES = {
  too_many_visitors: "Too many visitors at once",
  outside_service: "Another company's service failed",
  ran_out: "The site ran out of something it needs",
  expired: "Something expired",
  nothing_broken: "Nothing is broken",
};

let stories = [];
let story, history, undone, evidence, verdict, points, selected, busy = false;

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function add(el) {
  thread.append(el);
  follow(el);
  return el;
}

// On tall screens the strip stays put. Elsewhere, stop following the chat once an undo changes the strip.
const pinned = matchMedia("(min-width: 861px) and (min-height: 760px)");
let watchingStrip = false;
function follow(el) {
  if (pinned.matches || !watchingStrip) el.scrollIntoView({ block: "nearest" });
}

// The strip

function draw(fresh = new Set()) {
  points = drawStrip(plot, evidence, verdict, fresh);
  select(null);
}

function select(index) {
  selected = index;
  plot.querySelector(".cursor")?.remove();
  if (index === null) {
    reading.textContent = points.length
      ? matchMedia("(pointer: coarse)").matches ? "Tap the strip to read any moment." : "Point at the strip, or use the arrow keys, to read any moment."
      : "The strip fills in as the doctor reads the site.";
    return;
  }
  const { x, time, text } = points[index];
  const cursor = document.createElementNS("http://www.w3.org/2000/svg", "line");
  for (const [name, value] of Object.entries({ x1: x, x2: x, y1: 24, y2: plot.clientHeight, class: "cursor" })) cursor.setAttribute(name, value);
  plot.firstChild.append(cursor);
  reading.replaceChildren(element("b", "", time === "later" ? "After undo" : time), ` ${text}`);
}

function selectNearest(event) {
  if (!points.length) return;
  const x = event.clientX - plot.getBoundingClientRect().left;
  let best = 0;
  points.forEach((point, i) => { if (Math.abs(point.x - x) < Math.abs(points[best].x - x)) best = i; });
  if (best !== selected) select(best);
}
plot.addEventListener("pointermove", selectNearest);
plot.addEventListener("pointerdown", selectNearest);
plot.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
plot.addEventListener("blur", () => select(null));
plot.addEventListener("keydown", (event) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (event.key === "Escape") return select(null);
  if (!step || !points.length) return;
  event.preventDefault();
  const from = selected ?? (step > 0 ? -1 : points.length);
  select(Math.max(0, Math.min(points.length - 1, from + step)));
});
new ResizeObserver(() => story && draw()).observe(plot.parentElement);

// Choosing a website

function open(id) {
  if (busy) return;
  story = stories.find((s) => s.id === id);
  history = [];
  undone = [];
  evidence = nothing;
  verdict = null;
  const [name] = story.title.split(": ");
  $("#site").textContent = name;
  $("#symptom").textContent = `The owner asks: “${story.question}”`;
  document.title = `${name} · Website Doctor`;
  picker.value = id;
  document.querySelectorAll("#sites button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === id)));
  thread.replaceChildren();
  form.question.value = story.question;
  draw();
}

function setBusy(on) {
  busy = on;
  document.body.toggleAttribute("data-busy", on);
  send.disabled = picker.disabled = on;
  document.querySelectorAll("#sites button").forEach((b) => (b.disabled = on));
}

// The conversation

function showCall(name) {
  const details = element("details", "look");
  details.append(element("summary", "", LOOKING[name] ?? name), element("pre"));
  add(details).dataset.name = name;
}

function showResult(text) {
  const last = [...thread.querySelectorAll(".look")].at(-1);
  last.querySelector("pre").textContent = text;
  const { name } = last.dataset;
  const id = name === "undo_change" && text.match(/Undid (C\d+)/)?.[1];
  if (id) undone.push(id); // noted at once, so losing the connection after this can't bring the change back
  const before = evidence;
  evidence = addEvidence(evidence, name, text);
  const fresh = Object.keys(evidence).filter((kind) => evidence[kind] !== before[kind]);
  if (!fresh.length) return;
  draw(new Set(name === "undo_change" ? [] : fresh));
  if (name === "undo_change" && !pinned.matches) {
    watchingStrip = true;
    plot.scrollIntoView({ block: "center" });
  }
}

function showVerdict(step) {
  verdict = step;
  draw();
  const change = step.cause === "change" && evidence.changes.find((c) => c.id === step.change_id);
  const answer = [...thread.querySelectorAll(".answer")].at(-1);
  answer.prepend(element("h2", change ? "guilty" : "", change ? `Change ${change.id} probably caused it` : HEADLINES[step.cause] ?? "A change probably caused it"));
  if (change) {
    const undo = element("button", "quiet", `Undo ${change.id}`);
    undo.type = "button";
    undo.addEventListener("click", () => { if (!busy) { undo.remove(); ask(`Please undo change ${change.id}.`); } });
    answer.append(undo);
  }
  follow(answer);
}

function showApproval({ id, text }) {
  const box = element("div", "approval");
  const buttons = element("div", "choices");
  const choice = (label, className, approved) => {
    const button = element("button", className, label);
    button.type = "button";
    button.addEventListener("click", () => {
      box.replaceWith(element("p", "note", `You ${approved ? "approved undoing" : "kept"} ${text}`));
      hear({ decision: { id, approved } });
    });
    return button;
  };
  buttons.append(choice("Undo it", "", true), choice("Keep it", "quiet", false));
  box.append(element("h2", "", "Undo this change on the live site?"), element("p", "", text), buttons);
  add(box);
}

// The AI sometimes uses its tools' names in a sentence.
const plain = (text) => text.replace(/\b(site_numbers|recent_changes|read_diary|undo_change)\b/g, (name) => name.replace("read_", "").replace("_", " "));

function show(step) {
  if (step.type === "call") showCall(step.name);
  else if (step.type === "result") showResult(step.text);
  else if (step.type === "approval") showApproval(step);
  else if (step.type === "verdict") showVerdict(step);
  else if (step.type === "answer") {
    const answer = element("div", "answer");
    answer.append(element("p", "", plain(step.text)));
    add(answer);
    history.push({ role: "assistant", content: step.text.slice(0, 4000) }); // the most api/ask.js accepts
  } else add(element("p", "problem", step.text));
}

function ask(question) {
  thread.querySelector(".approval")?.remove(); // asking something else leaves the change alone
  form.question.value = "";
  add(element("p", "you", question));
  history.push({ role: "user", content: question });
  return hear({});
}

// Sends the conversation and shows each step as it arrives.
async function hear(extra) {
  setBusy(true);
  watchingStrip = false;
  const status = add(element("p", "status", "Looking into it…"));
  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ story: story.id, undone, chat: history.slice(-19), ...extra }),
    });
    if (!response.ok) throw new Error();
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let waiting = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (waiting + value).split("\n");
      waiting = lines.pop();
      for (const line of lines) show(JSON.parse(line));
      thread.append(status);
    }
  } catch {
    show({ type: "error", text: "The connection was lost. Check your internet, then ask again." });
  }
  status.remove();
  setBusy(false);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = form.question.value.trim();
  if (question && !busy) ask(question);
});
picker.addEventListener("change", () => open(picker.value));

try {
  stories = await (await fetch("/api/stories")).json();
  for (const { id, title } of stories) {
    const [name, symptom] = title.split(": ");
    const button = element("button");
    button.type = "button";
    button.dataset.id = id;
    button.append(element("span", "", name), element("small", "", symptom));
    button.addEventListener("click", () => open(id));
    const item = element("li");
    item.append(button);
    $("#sites").append(item);
    picker.append(new Option(title, id));
  }
  open(stories[0].id);
} catch {
  $("#site").textContent = "The app isn't answering";
  $("#symptom").textContent = "Check your connection, then reload this page.";
}
