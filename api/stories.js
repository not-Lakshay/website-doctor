import { stories } from "../stories.js";

export default function listStories(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(stories.map(({ id, title, question }) => ({ id, title, question }))));
}
