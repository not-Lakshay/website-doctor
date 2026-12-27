// Turns what the contacts said into things that can be placed on a timeline.
const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

// Times run forward, so a clock that jumps back has passed midnight. "later" has no clock.
function addTimes(items) {
  let day = 0;
  let last = -1;
  for (const item of items) {
    if (!/^\d\d:\d\d$/.test(item.time)) continue;
    if (minutes(item.time) + day < last) day += 1440;
    item.at = last = minutes(item.time) + day;
  }
  return items;
}

const readers = {
  diary: [/^(\S+)\s+(OK|INFO|WARN|ERROR)\s+(.*)$/, ([, time, level, text]) => ({ time, level, text })],
  changes: [
    /^(C\d+) (Yesterday )?(\d\d:\d\d) (.*)$/,
    ([, id, before, time, text]) => ({
      id, time: before ? `Yesterday ${time}` : time, text: text.replace(/ \(undone\)$/, ""), undone: text.endsWith(" (undone)"),
    }),
  ],
  numbers: [
    /^(\S+)\s+(\d+) visitors a minute, ([\d.]+)% of requests failed, pages took (\d+) ms$/,
    ([, time, visitors, failed, ms]) => ({ time, visitors: +visitors, failed: +failed, ms: +ms }),
  ],
};
const read = (kind, text) => {
  const [pattern, shape] = readers[kind];
  return text.split("\n").map((line) => line.match(pattern)).filter(Boolean).map(shape);
};

// Each list only knows clock times, so one that starts after midnight can land a day too early or late.
// They describe the same few hours: move the others to the day that ends nearest the site's numbers.
function sameDay({ diary, changes, numbers }) {
  const end = (items) => items.findLast((item) => item.at !== undefined)?.at;
  const target = end(numbers) ?? end(diary);
  const move = (items) => {
    const days = Math.round((target - end(items)) / 1440);
    return days ? items.map((item) => (item.at === undefined ? item : { ...item, at: item.at + days * 1440 })) : items;
  };
  return { diary: move(diary), changes: move(changes), numbers };
}

export const nothing = { diary: [], changes: [], numbers: [] };

export function addEvidence(evidence, contact, text) {
  if (contact === "undo_change") {
    const undone = text.match(/Undid (C\d+)/)?.[1];
    return {
      diary: [...evidence.diary, ...read("diary", text)],
      numbers: [...evidence.numbers, ...read("numbers", text)],
      changes: evidence.changes.map((change) => (change.id === undone ? { ...change, undone: true } : change)),
    };
  }
  const kind = { read_diary: "diary", recent_changes: "changes", site_numbers: "numbers" }[contact];
  if (!kind) return evidence;
  const items = addTimes(read(kind, text));
  // Reading only the errors must not hide lines that are already on the strip.
  return items.length < evidence[kind].length ? evidence : sameDay({ ...evidence, [kind]: items });
}
