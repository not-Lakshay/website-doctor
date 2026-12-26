const MAX_ROUNDS = 5;

const INSTRUCTIONS = `You are Website Doctor. You find out why a website is broken.
Before you answer a question about the site, use your tools to look at what really happened. Never guess what they would say.
Answer in 2 to 4 short sentences of plain English, with no markdown. Mention the times you saw.
Two things happening close together does not prove that one caused the other, so say "probably" when you are not sure.`;

// The loop: ask the brain, make the call it wants, show it the result, repeat until it answers.
export async function* investigate(chat, { think, tools, callTool }) {
  const messages = [{ role: "system", content: INSTRUCTIONS }, ...chat];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const reply = await think(messages, tools);
    messages.push(reply);

    if (!reply.tool_calls?.length) {
      yield { type: "answer", text: reply.content };
      return;
    }

    for (const { function: call } of reply.tool_calls) {
      yield { type: "call", name: call.name };
      let result;
      try {
        result = await callTool(call.name, call.arguments);
      } catch (error) {
        result = `That call failed: ${error.message}`; // the brain sees this and can try something else
      }
      yield { type: "result", text: result };
      messages.push({ role: "tool", tool_name: call.name, content: result });
    }
  }
  yield { type: "error", text: "I kept looking but couldn't reach an answer. Try asking in a different way." };
}
