# Website Doctor

An AI assistant that finds out why a website is broken. You ask in plain English. It checks the site's logs, recent changes and traffic through [MCP](https://modelcontextprotocol.io), then marks the cause on a timeline. It can also undo a bad change, but only after you click a button to approve it.

![A shoe shop's failures, load time, diary and changes on one timeline. Change C3 is marked as the cause, and failures drop to zero after it is undone](docs/screenshot.jpg)

**Try it: [website-doctor-wheat.vercel.app](https://website-doctor-wheat.vercel.app)**

**Score on 20 simulated incidents:**

| Version | Model | Correct cause |
|---|---|---|
| Online | Gemini 3.5 Flash-Lite | [20 of 20](results-online.md) |
| On a laptop | Qwen3 8B, through Ollama | [17 of 20](results.md) |

The broken websites are made up. It isn't connected to a real site.

## How it works

```
 public/           api/ask.js, agent.js          server.js             stories.js
 the page    <-->  loop: ask the AI,      <-->  MCP server      <-->  25 made-up
                   run the tool it wants,       with 4 tools          broken sites
                   repeat until it answers
                          |
         Ollama (qwen3:8b) or an online AI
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
| `npm run score live` | Asks the online app the 20 test stories and rewrites `results-online.md`. Takes about 5 minutes |

Set `MODEL` to try another Ollama model, or `THINKING=on` for slower, more careful answers.

## Put it online

The app runs on [Vercel](https://vercel.com), and pushes to `main` go live. It uses any AI service that speaks the OpenAI format, set with environment variables:

| Variable | What it is |
|---|---|
| `AI_KEY` | Your key. Without it, the app looks for Ollama on your computer |
| `AI_URL` | The service's address. Google Gemini if you leave it out |
| `MODEL` | The model's name. `gemini-3.5-flash-lite` if you leave it out |
| `AI_EFFORT` | How hard the model thinks. `low` if you leave it out |

Each visitor can ask 12 questions a minute.

## How the score works

- Each story has an answer key: the type of cause and, if a change is to blame, which one. Both must match.
- After answering, the AI picks its verdict from a fixed list, and code compares it with the key.
- The instructions were tuned on 5 separate practice stories, and committed before the first run on the 20 test stories.
- Laptop: the first run got 19, and every later run got 17, so 17 is the number to trust.
- Online: the first run got 18, because the AI service was briefly overloaded during two stories and the app gave up. It now retries. The next run got 20. That is one full run, so expect it to vary.
- Some stories are traps: the newest change is innocent, no change is to blame, or nothing is broken.

## Limits

- The stories are short and clear. Real logs are longer and messier, so expect a lower score there.
- The score marks the verdict, not every word. Some answers are vaguer than the verdict or give a slightly wrong start time.
- The laptop model misses the story where messages are sent twice. Nothing had "failed", so it decides nothing is broken.
- The laptop model also blames the wrong change for a slow job board, and calls a memory leak "ran out" instead of naming the change behind it.
- The question limit is counted separately by each running copy of the online app, so it slows abuse down but does not fully stop it.

## Credits

The typeface is [Figtree](https://github.com/erikdkennedy/figtree), under the [SIL Open Font License](public/OFL.txt).
