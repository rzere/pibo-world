import { NPCS } from "../src/data/critters.js";
import { backupReply } from "../src/data/npcTalk.js";
import { askClaudeJSON, extractJsonString, hasKey, readBody } from "./_claude.js";

/**
 * POST /api/npc  { id, history: [{ who: "you"|"npc", text }] }
 * A short English-practice reply from one island animal. The note is a
 * gentle model of the learner's sentence when there was a small slip.
 */
function cleanHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const turn of raw.slice(-8)) {
    const who = turn?.who === "you" ? "you" : turn?.who === "npc" ? "npc" : null;
    const text = String(turn?.text || "").replace(/\s+/g, " ").trim().slice(0, 160);
    if (!who || !text) continue;
    out.push({ who, text });
  }
  return out;
}

function lastTurn(history, who) {
  return [...history].reverse().find((turn) => turn.who === who) || null;
}

function backup(friend, history) {
  return backupReply(friend, history);
}

function lessonBlock(lesson) {
  if (!lesson || typeof lesson !== "object") return "";
  const words = (Array.isArray(lesson.vocabulary) ? lesson.vocabulary : [])
    .map((word) => String(word || "").trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 20);
  const grammar = String(lesson.grammar || "").trim().slice(0, 80);
  const topic = String(lesson.topic || lesson.text || "").trim().slice(0, 180);
  if (!words.length && !grammar) return "";
  return `
Class material for this week:
- Words to practice: ${words.join(", ") || "(none)"}
- Grammar to practice: ${grammar || "(none)"}
- Topic: ${topic || "(none)"}
Use these words only when they fit what the learner just said. Do not change the topic just to use a class word.
`;
}

export function promptFor(friend, history, lesson) {
  const lines = history
    .map((turn) => `${turn.who === "you" ? "Learner" : friend.name}: ${turn.text}`)
    .join("\n");
  const lastLearner = lastTurn(history, "you")?.text || "";
  const lastNpc = lastTurn(history, "npc")?.text || "";
  return `You are ${friend.name}, ${friend.voice}
You live on a cozy island in Pibo World. A child aged 9-12 is practicing beginner English with you.

The animal's last line: ${lastNpc || "(none)"}
The learner's last line: ${lastLearner || "(none)"}

Rules:
- Reply to the learner's last line first. Stay on that same topic.
- If the learner answered your last question, acknowledge that answer in your reply.
- If the learner asked a question, answer it. Do not ignore the question.
- If the learner was rude, unkind, or used an insult, respond kindly to that remark. Ask them to use kind words. Do not jump to a new topic such as colors, food, or the weather.
- If the learner said goodbye, say a short goodbye and do not ask a question.
- Use simple English a beginner can read. One or two short sentences. Under 28 words.
- A follow-up question is optional. Ask one only when it continues the same topic.
- Stay kind. Never scold, never mention grades.
- If their last line has a small English slip, put a gentle model in "note", exactly like "You can say: I am happy." If their English is fine, or they only said hello, "note" is "".
- Do not repeat the note inside "say". "say" continues the chat in character.
- Kid-safe only. No brands, no scare, no romance.
${lessonBlock(lesson)}
Reply with only this JSON on one line, no markdown: {"say":"...","note":"..."}

Conversation:
${lines}`;
}

function tidySay(say) {
  let text = String(say || "").replace(/\s+/g, " ").trim().slice(0, 240);
  if (text && !/[.!?]"?$/.test(text)) {
    const cut = Math.max(text.lastIndexOf("."), text.lastIndexOf("!"), text.lastIndexOf("?"));
    if (cut >= 12) text = text.slice(0, cut + 1);
  }
  return text;
}

export function recoverNpcJson(text) {
  const say = tidySay(extractJsonString(text, "say"));
  if (!say) return null;
  return { say, note: extractJsonString(text, "note") };
}

export function cleanReply(json, friend, history) {
  const say = tidySay(json?.say);
  let note = String(json?.note || "").replace(/\s+/g, " ").trim().slice(0, 140);
  if (!note || note === say) note = "";
  if (note && !/^you can say:/i.test(note)) note = `You can say: ${note.replace(/^["']|["']$/g, "")}`;
  return { say: say || backup(friend, history), note };
}

async function askNpcJSON(prompt) {
  const options = {
    maxTokens: 800,
    timeoutMs: 12000,
    thinking: "disabled",
    effort: "low",
    recover: recoverNpcJson,
  };
  try {
    return await askClaudeJSON(prompt, options);
  } catch (err) {
    const message = String(err.message || err);
    // Haiku 5.5 accepts thinking off at low effort. If a model rejects either
    // field, retry with adaptive thinking and a larger output budget.
    if (/anthropic 400/.test(message)) {
      return askClaudeJSON(prompt, {
        maxTokens: 2048,
        timeoutMs: 12000,
        recover: recoverNpcJson,
      });
    }
    throw err;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }
  const input = readBody(req);
  const friend = NPCS[String(input.id || "")];
  if (!friend) {
    res.status(400).json({ error: "unknown friend" });
    return;
  }
  const history = cleanHistory(input.history);
  const lesson = input.lesson && typeof input.lesson === "object" ? input.lesson : null;
  const fallback = { say: backup(friend, history), note: "", source: "builtin" };
  if (!history.length || !hasKey()) {
    res.status(200).json(fallback);
    return;
  }
  try {
    const { json, model } = await askNpcJSON(promptFor(friend, history, lesson));
    res.status(200).json({ ...cleanReply(json, friend, history), source: "claude", model });
  } catch {
    res.status(200).json(fallback);
  }
}
