// Door II: Comet, a Toy Factory chat. Multi-turn, streamed, logged to data/log.jsonl.
// Feature: type /toy <thing> and Comet invents a tiny toy idea for it.
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import type OpenAI from "openai";
import { MODEL, createClient, loadConfig, systemMessage } from "./lib/client.js";
import { LOG_PATH, logTurn } from "./lib/log.js";

const config = loadConfig();
const client = createClient(config);
const messages: OpenAI.ChatCompletionMessageParam[] = [{ role: "system", content: systemMessage(config) }];

console.log(`You are talking to ${config.name} on ${MODEL}.`);
console.log(`Every turn is saved to ${LOG_PATH}. Type /toy <thing> for a toy idea, /exit to stop.\n`);

const rl = createInterface({ input: stdin, output: stdout });
rl.on("SIGINT", () => { rl.close(); process.exit(0); });

while (true) {
  let text: string;
  try { text = (await rl.question("You: ")).trim(); } catch { break; }
  if (!text) continue;
  if (text === "/exit" || text === "/quit") break;
  const prompt = text.startsWith("/toy ")
    ? `Invent one tiny toy idea based on: ${text.slice(5)}. One short sentence.`
    : text;
  messages.push({ role: "user", content: prompt });
  logTurn("user", prompt);
  stdout.write(`${config.name}: `);
  let reply = "";
  let usage: unknown = null;
  try {
    const stream = await client.chat.completions.create({
      model: MODEL, messages, stream: true, max_tokens: 60,
      stream_options: { include_usage: true },
    });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      reply += delta;
      stdout.write(delta);
      if (chunk.usage) usage = chunk.usage;
    }
  } catch (err) {
    console.error(`\n[error] ${(err as Error).message}`);
    messages.pop();
    continue;
  }
  stdout.write("\n");
  console.log(`[usage] ${JSON.stringify(usage)}`);
  messages.push({ role: "assistant", content: reply });
  logTurn("assistant", reply);
}
rl.close();
