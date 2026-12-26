import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "website-doctor", version: "0.1.0" });

// Each "contact" the AI can call has a name, a sentence saying what it does, and a function.
server.registerTool(
  "read_diary",
  {
    description:
      "Read the website's diary (its logs), oldest line first. Use this to find out what went wrong on the site.",
    inputSchema: {
      only_errors: z.boolean().default(false).describe("true = show only the lines where something failed"),
    },
  },
  async ({ only_errors }) => {
    // shortcut: reads the whole file, send only recent lines once the diary gets big
    const diary = await readFile(new URL("./site.log", import.meta.url), "utf8");
    const lines = diary.trim().split(/\r?\n/).filter((line) => !only_errors || line.includes(" ERROR "));
    return { content: [{ type: "text", text: lines.join("\n") || "Nothing found in the diary." }] };
  }
);

server.registerTool(
  "recent_changes",
  {
    description:
      "List the recent changes the team made to the website, with times, oldest first. Use this to find out why a problem started: look for a change made just before the first error.",
  },
  async () => {
    const changes = await readFile(new URL("./changes.log", import.meta.url), "utf8");
    return { content: [{ type: "text", text: changes.trim() || "No recent changes." }] };
  }
);

await server.connect(new StdioServerTransport());
