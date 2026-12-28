import { CAUSES } from "./stories.js";

const MAX_ROUNDS = 8;

const INSTRUCTIONS = `You are Website Doctor. You find out why a website is broken.
Before you answer a question about the site, use your tools to look at what really happened. Never guess what they would say, and never tell the user to check something you can check yourself.
To find a cause, always call read_diary, recent_changes and site_numbers together first, and read the whole diary, not only the errors. A change is only to blame if it explains the errors. The newest change is often innocent, and sometimes no change is to blame or nothing is broken at all.
Answer in 2 to 4 short sentences of plain English, with no markdown. Mention the times you saw, and name the change if one is to blame.
Say "probably" when the evidence does not prove it.`;

// The loop: ask the brain, make the calls it wants, show it the results, repeat until it answers.
// Every new message is added to chat. A risky call is never made here: it ends the loop and goes to a person.
export async function* investigate(chat, { think, tools, callTool, needsApproval }) {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const reply = await think([{ role: "system", content: INSTRUCTIONS }, ...chat], tools);
    chat.push(reply);

    if (!reply.tool_calls?.length) {
      yield reply.content?.trim()
        ? { type: "answer", text: reply.content }
        : { type: "error", text: "The AI sent back an empty answer. Ask again." };
      return;
    }

    for (const { id, function: call } of reply.tool_calls) {
      yield { type: "call", name: call.name };
      if (needsApproval(call.name)) {
        yield { type: "approval", name: call.name, args: call.arguments };
        return;
      }
      let result;
      try {
        result = await callTool(call.name, call.arguments);
      } catch (error) {
        result = `That call failed: ${error.message}`; // the brain sees this and can try something else
      }
      yield { type: "result", text: result };
      chat.push({ role: "tool", tool_name: call.name, tool_call_id: id, content: result });
    }
  }
  yield { type: "error", text: "I kept looking but couldn't reach an answer. Try asking in a different way." };
}

// Ask for the same conclusion as a form, so code can mark it or draw it without reading the prose.
export async function giveVerdict(chat, { think, tools }) {
  const changeIds = tools.find((tool) => tool.function.name === "undo_change").function.parameters.properties.id.enum;
  const options = Object.entries(CAUSES).map(([name, meaning]) => `${name}: ${meaning}`).join("\n");
  const content = `Turn the conclusion you just gave me into JSON. "cause" is one of:\n${options}\n"change_id" is the id of the change to blame, or "none".`;
  const form = await think([...chat, { role: "user", content }], undefined, {
    type: "object",
    properties: {
      cause: { type: "string", enum: Object.keys(CAUSES) },
      change_id: { type: "string", enum: ["none", ...changeIds] },
    },
    required: ["cause", "change_id"],
  });
  return JSON.parse(form.content);
}
