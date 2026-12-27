# Website Doctor

An AI assistant that finds out why a website is broken. You ask in plain English. It checks the site's logs, recent changes and traffic through [MCP](https://modelcontextprotocol.io), then marks the cause on a timeline. It can also undo a bad change, but only after you click a button to approve it.

![A shoe shop's failures, load time, diary and changes on one timeline. Change C3 is marked as the cause, and failures drop to zero after it is undone](docs/screenshot.jpg)

**Score: 17 of 20 simulated incidents diagnosed correctly**, using a free 8B model running on a laptop. See [every answer](results.md), including the wrong ones.

The broken websites are made up. It isn't connected to a real site.

## How it works

```
 public/           app.js + agent.js            server.js             stories.js
 the page    <-->  loop: ask the AI,      <-->  MCP server      <-->  25 made-up
                   run the tool it wants,       with 4 tools          broken sites
                   repeat until it answers
                          |
                    Ollama (qwen3:8b)
```

| Tool | What it does | Needs your OK |
|---|---|---|
| `read_diary` | Reads the site's logs | No |
| `recent_changes` | Lists what the team changed, and when | No |
| `site_numbers` | Shows visitors, failed requests and load time | No |
| `undo_change` | Undoes one change | **Yes** |

The approval is enforced in code, not by asking the AI nicely. Any tool that isn't marked read-only is held until a person says yes.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer and [Ollama](https://ollama.com).

```
ollama pull qwen3:8b
npm install
npm start
```

Open http://localhost:4000, pick a broken site and ask about it. Then try "Undo that change".

| Command | What it does |
|---|---|
| `npm test` | Checks the code. Doesn't need the AI |
| `npm run score` | Runs the 20 test stories and rewrites `results.md` |
| `npm run score practice` | Runs the 5 practice stories |

Set `MODEL` to try another Ollama model, or `THINKING=on` for slower, more careful answers.

## How the score works

- Each story has an answer key: the type of cause and, if a change is to blame, which one. Both must match.
- After answering, the AI picks its verdict from a fixed list, and code compares it with the key.
- The instructions were tuned on 5 separate practice stories, and committed before the first run on the 20 test stories.
- The first run got 19. Four later runs, one of them on the same code as the first, each got 17, so 17 is the number to trust. The model isn't perfectly repeatable.
- Some stories are traps: the newest change is innocent, no change is to blame, or nothing is broken.

## Limits

- The stories are short and clear. Real logs are longer and messier, so expect a lower score there.
- The score marks the verdict, not every word. Some answers are vaguer than the verdict or give a slightly wrong start time.
- It misses the story where messages are sent twice. Nothing had "failed", so it decides nothing is broken.
- It blames the wrong change for a slow job board, and calls a memory leak "ran out" instead of naming the change behind it.
- The app handles one conversation at a time and only runs on your own computer.

## Credits

The typeface is [Figtree](https://github.com/erikdkennedy/figtree), under the [SIL Open Font License](public/OFL.txt).
