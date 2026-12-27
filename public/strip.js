// Draws the evidence as one strip, so everything that happened at the same moment lines up.
const LEADS = [
  { key: "failed", name: "Failed requests", unit: "%", least: 10 },
  { key: "visitors", name: "Visitors a minute", unit: "", least: 10 },
  { key: "ms", name: "Load time", unit: " ms", least: 1000 },
];
const TOP = 30, LEAD = 62, ROW = 40, RIGHT = 20;

const svg = (tag, attributes, text) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (text !== undefined) el.textContent = text;
  return el;
};
const clock = (at) => `${String(Math.floor(at / 60) % 24).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;

// Returns every point on the strip in time order, so a pointer or the arrow keys can visit them.
export function drawStrip(plot, evidence, verdict, fresh) {
  const { diary, changes, numbers } = evidence;
  const width = plot.clientWidth;
  const narrow = width < 560;
  const left = narrow ? 30 : 142;
  const lead = narrow ? LEAD + 14 : LEAD;
  const row = narrow ? ROW + 18 : ROW;
  const diaryY = TOP + LEADS.length * lead + row / 2 + (narrow ? 10 : 0);
  const changesY = diaryY + row;
  const height = changesY + row / 2 + 8;
  const root = svg("svg", { width, height, viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });

  const times = [...diary, ...numbers].map((item) => item.at).filter((at) => at !== undefined);
  if (!times.length) times.push(...changes.map((change) => change.at).filter((at) => at !== undefined));
  const start = Math.min(...times);
  const span = Math.max(...times) - start || 1;
  const hasLater = [...diary, ...numbers].some((item) => item.time === "later");
  const right = width - RIGHT - (hasLater ? Math.max(narrow ? 84 : 72, width * 0.1) : 0);
  const inset = left + 14; // room for changes made before the strip begins
  const x = (item) => {
    if (item.time === "later") return width - RIGHT;
    return item.at === undefined || item.at < start ? left : inset + ((item.at - start) / span) * (right - inset);
  };

  const label = (y, text) => root.append(svg("text", { x: 16, y, class: "name" }, text));
  const group = (kind) => {
    const g = svg("g", { class: fresh.has(kind) ? "wipe" : "" });
    root.append(g);
    return g;
  };
  const points = [];

  const culprit = verdict?.cause === "change" && changes.find((change) => change.id === verdict.change_id);
  if (culprit) {
    root.append(svg("line", { x1: x(culprit), x2: x(culprit), y1: TOP - 6, y2: changesY, class: "blame" }));
  }
  if (hasLater) {
    root.append(svg("line", { x1: right + 12, x2: right + 12, y1: 8, y2: height, class: "cut" }));
    root.append(svg("text", { x: width - 8, y: 18, class: "time end" }, "After undo"));
  }

  if (times.length) {
    const count = Math.max(1, Math.min(4, Math.floor((right - inset) / 110)));
    for (let i = 0; i <= count; i++) {
      const at = Math.round(start + (span * i) / count);
      const place = i === 0 ? "" : i === count ? " end" : " middle";
      root.append(svg("text", { x: inset + ((right - inset) * i) / count, y: 18, class: `time${place}` }, clock(at)));
    }
  }

  const traces = group("numbers");
  LEADS.forEach(({ key, name, unit, least }, i) => {
    const base = TOP + (i + 1) * lead - 8;
    traces.append(svg("line", { x1: left, x2: width - RIGHT, y1: base, y2: base, class: "rest" }));
    label(narrow ? base - lead + 20 : base - 18, name);
    if (!numbers.length) return;
    const most = Math.max(least, ...numbers.map((n) => n[key]));
    const y = (n) => base - (n[key] / most) * (LEAD - 26);
    traces.append(svg("polyline", { points: numbers.map((n) => `${x(n)},${y(n)}`).join(" "), class: "trace" }));
    numbers.forEach((n) => traces.append(svg("circle", { cx: x(n), cy: y(n), r: 2.5, class: "sample" })));
    const peak = numbers.reduce((a, b) => (b[key] > a[key] ? b : a));
    if (narrow) {
      root.lastChild.append(svg("tspan", { dx: 8, class: "peak" }, `highest ${peak[key].toLocaleString("en")}${unit}`));
    } else {
      root.append(svg("text", { x: 16, y: base, class: "peak" }, `Highest ${peak[key].toLocaleString("en")}${unit}`));
    }
  });
  numbers.forEach((n) =>
    points.push({ x: x(n), time: n.time, text: `${n.failed}% of requests failed, ${n.visitors.toLocaleString("en")} visitors a minute, pages took ${n.ms.toLocaleString("en")} ms` })
  );

  label(narrow ? diaryY - 20 : diaryY + 5, "Diary");
  const entries = group("diary");
  diary.forEach((entry) => {
    const tall = { ERROR: 11, WARN: 8 }[entry.level] ?? 4;
    entries.append(svg("line", { x1: x(entry), x2: x(entry), y1: diaryY - tall, y2: diaryY + tall, class: `entry ${entry.level}` }));
    points.push({ x: x(entry), time: entry.time, text: `${{ ERROR: "Error: ", WARN: "Warning: " }[entry.level] ?? ""}${entry.text}` });
  });

  label(narrow ? changesY - 20 : changesY + 5, "Changes");
  const marks = group("changes");
  let lastX = -Infinity;
  changes.forEach((change) => {
    const at = Math.max(x(change), lastX + 27); // keep neighbours readable
    lastX = at;
    const state = change === culprit ? "guilty" : verdict ? "cleared" : "";
    const mark = svg("g", { class: `change ${state} ${change.undone ? "undone" : ""}` });
    mark.append(svg("rect", { x: at - 12, y: changesY - 10, width: 24, height: 20, rx: 5 }));
    mark.append(svg("text", { x: at, y: changesY + 4.5 }, change.id));
    marks.append(mark);
    points.push({ x: at, time: change.time, text: `Change ${change.id}: ${change.text}${change.undone ? " (undone)" : ""}` });
  });

  plot.replaceChildren(root);
  plot.style.height = `${height}px`;
  return points.sort((a, b) => a.x - b.x);
}
