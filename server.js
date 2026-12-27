import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { stories } from "./stories.js";

// Builds the MCP server for one broken site. "earlier" lists changes this visitor has already undone.
export function createServer(storyId, earlier = []) {
  const story = stories.find((item) => item.id === storyId);
  if (!story) throw new Error(`There is no story called ${storyId}`);
  const site = { ...story, diary: [...story.diary], numbers: [...story.numbers] };
  const undone = new Set();

  const server = new McpServer({ name: "website-doctor", version: "1.0.0" });
  const reply = (text) => ({ content: [{ type: "text", text }] });
  const describe = (n) =>
    `${n.time}  ${n.visitors} visitors a minute, ${n.failed}% of requests failed, pages took ${n.ms} ms`;
  const lookOnly = { readOnlyHint: true };

  server.registerTool(
    "read_diary",
    {
      description:
        "Read the website's diary (its logs), oldest line first. Use this to find out what went wrong on the site.",
      inputSchema: {
        only_errors: z.boolean().default(false).describe("true = show only the lines where something failed"),
      },
      annotations: lookOnly,
    },
    ({ only_errors }) => {
      const lines = site.diary.filter((line) => !only_errors || line.includes(" ERROR "));
      return reply(lines.join("\n") || "No errors in the diary.");
    }
  );

  server.registerTool(
    "recent_changes",
    {
      description:
        "List the recent changes the team made to the website, with their ids and times, oldest first. Use this to check whether a change could have started the problem.",
      annotations: lookOnly,
    },
    () => reply(site.changes.map(({ id, text }) => `${id} ${text}${undone.has(id) ? " (undone)" : ""}`).join("\n"))
  );

  server.registerTool(
    "site_numbers",
    {
      description:
        "Show how busy and healthy the website was over time: visitors, failed requests and load time. Use this to check for a rush of visitors or slowness, or whether anything is failing at all.",
      annotations: lookOnly,
    },
    () => reply(site.numbers.map(describe).join("\n"))
  );

  server.registerTool(
    "undo_change",
    {
      description:
        "Undo one change on the live website. Only use this when the user asks you to fix or undo something. Afterwards, read the diary again to see if it helped.",
      inputSchema: { id: z.enum(site.changes.map((change) => change.id)).describe("The change's id, such as C1") },
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    ({ id }) => reply(undo(id))
  );

  function undo(id) {
    if (undone.has(id)) return `${id} was already undone.`;
    undone.add(id);

    // Pretend to be the site after the undo: it only recovers if this change was the real cause.
    const before = site.diary.length;
    const fixed = id === site.culprit;
    const lastProblem = site.diary.findLast((line) => / (ERROR|WARN) /.test(line));
    site.diary.push(`later INFO  Undid ${id}`);
    if (fixed) {
      site.diary.push("later OK    Checked the site again: the problem is gone");
      site.numbers.push({ ...site.numbers[0], time: "later" });
    } else if (site.cause !== "nothing_broken" && !undone.has(site.culprit)) {
      site.diary.push(`later ${lastProblem.slice(6)}`);
    }
    // Send back what happened next, so the AI can't claim it worked without looking.
    const news = `New diary lines since the undo:\n${site.diary.slice(before).join("\n")}`;
    return fixed ? `${news}\nSite numbers since the undo:\n${describe(site.numbers.at(-1))}` : news;
  }

  earlier.forEach(undo);
  return server;
}

// "node server.js p1" runs it on its own, so any MCP app can connect to it.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await createServer(process.argv[2] ?? "p1").connect(new StdioServerTransport());
}
