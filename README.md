# Website Doctor

An AI assistant that finds out why a website is broken. You ask in plain English, and it reads the site's logs through MCP before it answers.

**Early version:** it has one tool, `read_diary`, and the logs are made up.

```
index.html  ->  app.js + agent.js  ->  server.js     ->  site.log
chat page       AI (Ollama) loop       MCP server        made-up logs
```

## Run it

You need [Node.js](https://nodejs.org) and [Ollama](https://ollama.com).

```
ollama pull qwen3:8b
npm install
npm start
```

Then open http://localhost:4000. Run the tests with `npm test`.
