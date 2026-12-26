import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "website-doctor", version: "0.1.0" });

// One "contact" the AI can call: a name, a sentence saying what it does, and a function.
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

await server.connect(new StdioServerTransport());
