// Door II: Comet, a Toy Factory chat. Multi-turn, logged to data/log.jsonl.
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
console.log(`Every turn is saved to ${LOG_PATH}. Type /toy <thing> for a toy idea, /exit to stop.`);
const rl = createInterface({ input: stdin, output: stdout });
for await (const line of rl) {
  const text = line.trim();
  if (!text) continue;
  if (text === "/exit" || text === "/quit") break;
  const prompt = text.startsWith("/toy ")
    ? `Invent one tiny toy idea based on: ${text.slice(5)}. One short sentence.`
    : text;
  console.log(`You: ${text}`);
  messages.push({ role: "user", content: prompt });
  logTurn("user", prompt);
  try {
    const res = await client.chat.completions.create({ model: MODEL, messages, max_tokens: 120 });
    const reply = res.choices[0]?.message?.content ?? "";
    console.log(`${config.name}: ${reply}`);
    console.log(`[usage] ${JSON.stringify(res.usage ?? null)}`);
    messages.push({ role: "assistant", content: reply });
    logTurn("assistant", reply);
  } catch (err) {
    console.error(`[error] ${(err as Error).message}`);
    messages.pop();
  }
}
rl.close();
