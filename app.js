// Runs the app on this computer. Online, Vercel serves public/ and api/ by itself.
import http from "node:http";
import { readFile } from "node:fs/promises";
import ask from "./api/ask.js";
import listStories from "./api/stories.js";

const PORT = 4000;
const FILES = {
  "/": ["index.html", "text/html"],
  "/style.css": ["style.css", "text/css"],
  "/font.css": ["font.css", "text/css"],
  "/page.js": ["page.js", "text/javascript"],
  "/strip.js": ["strip.js", "text/javascript"],
  "/evidence.js": ["evidence.js", "text/javascript"],
};

const app = http.createServer(async (req, res) => {
  if (req.url === "/api/ask") return ask(req, res);
  if (req.url === "/api/stories") return listStories(req, res);
  if (req.method !== "GET" || !Object.hasOwn(FILES, req.url)) return res.writeHead(404).end();
  const [file, type] = FILES[req.url];
  res.setHeader("Content-Type", `${type}; charset=utf-8`);
  res.end(await readFile(new URL(`./public/${file}`, import.meta.url)));
});

app.listen(PORT, "127.0.0.1", () => console.log(`Website Doctor is open at http://localhost:${PORT}`));
