# Website Doctor

An AI assistant that finds out why a website is broken. You ask in plain English, and it checks the site's logs and recent changes through MCP before it answers.

**Early version:** it has two tools, `read_diary` (the logs) and `recent_changes`, and the data is made up.

```
index.html  ->  app.js + agent.js  ->  server.js     ->  site.log, changes.log
chat page       AI (Ollama) loop       MCP server        made-up data
```

## Run it

You need [Node.js](https://nodejs.org) and [Ollama](https://ollama.com).

```
ollama pull qwen3:8b
npm install
npm start
```

Then open http://localhost:4000. Run the tests with `npm test`.
