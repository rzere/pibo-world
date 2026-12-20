/**
 * Island animal chat: replies follow the learner, truncated model JSON is
 * recovered, and backup lines stay on topic when the model is unavailable.
 * Run: node scripts/check-npc.mjs
 */
import assert from "node:assert/strict";
import { NPCS } from "../src/data/critters.js";
import { backupReply } from "../src/data/npcTalk.js";
import { extractJsonString, parseJsonObject, textFromContent } from "../api/_claude.js";
import handler, { cleanReply, promptFor, recoverNpcJson } from "../api/npc.js";

const dog = NPCS.dog;
const fox = NPCS.fox;
const unicorn = NPCS.unicorn;
const cat = NPCS.cat;

function history(npc, you, extra = []) {
  return [{ who: "npc", text: npc }, { who: "you", text: you }, ...extra];
}

function canned(friend) {
  return new Set(friend.lines || []);
}

function assertOnTopic(say, friend, banned = []) {
  assert.ok(say, "reply is empty");
  assert.equal(canned(friend).has(say), false, `cycled a preset line: ${say}`);
  for (const phrase of banned) {
    assert.equal(say.toLowerCase().includes(phrase), false, `unrelated phrase "${phrase}" in: ${say}`);
  }
}

// --- backup replies ---
{
  const say = backupReply(dog, history(dog.hello, "you idiot"));
  assert.match(say, /kind words/i);
  assertOnTopic(say, dog, ["color", "ball", "run"]);
}
{
  const say = backupReply(fox, history(fox.hello, "I am sad"));
  assert.match(say, /sad/i);
  assertOnTopic(say, fox, ["quiet", "loud", "color"]);
}
{
  const say = backupReply(dog, [
    { who: "npc", text: dog.hello },
    { who: "you", text: "I am fine" },
    { who: "npc", text: "What color do you like?" },
    { who: "you", text: "blue" },
  ]);
  assert.match(say, /blue/i);
  assertOnTopic(say, dog, ["happy to see you", "are you happy"]);
}
{
  const say = backupReply(cat, history(cat.hello, "I like pizza"));
  assert.match(say, /pizza/i);
  assertOnTopic(say, cat, ["what color", "favorite color"]);
}
{
  const say = backupReply(unicorn, history(unicorn.hello, "What is your name?"));
  assert.match(say, /unicorn/i);
  assertOnTopic(say, unicorn, ["stars come out", "favorite color"]);
}
{
  const say = backupReply(dog, history(dog.hello, "goodbye"));
  assert.match(say, /bye/i);
  assert.equal(/\?/.test(say), false);
}
{
  const say = backupReply(NPCS.frog, history(NPCS.frog.hello, "asdfgh"));
  assert.match(say, /say that again|did not understand/i);
  assertOnTopic(say, NPCS.frog, ["pond", "swim"]);
}
{
  const say = backupReply(cat, history(cat.hello, "Where do you live?"));
  assert.match(say, /live|island|home/i);
  assert.doesNotMatch(say, /naps yarn/);
  assert.doesNotMatch(say, /What do you like\?/);
}
{
  const say = backupReply(NPCS.panda, history("What do you like to eat?", "bananas"));
  assert.match(say, /Bananas sound nice/);
  assert.doesNotMatch(say, /Bananas sounds/);
}
{
  const say = backupReply(dog, history(dog.hello, "My name is Lina"));
  assert.match(say, /Lina/);
  assert.doesNotMatch(say, /^Thank you for telling me\. I like talking with you\.$/);
}
{
  const say = backupReply(fox, history(fox.hello, "I have a dog"));
  assert.match(say, /dog/i);
  assert.doesNotMatch(say, /^Thank you for telling me\. I like talking with you\.$/);
}
{
  const say = backupReply(unicorn, history(unicorn.hello, "It is raining"));
  assert.match(say, /rain/i);
  assert.doesNotMatch(say, /^Thank you for telling me\. I like talking with you\.$/);
}
{
  const say = backupReply(dog, history("How are you?", "no"));
  assert.match(say, /feel|happy|sad|okay|ok/i);
  assert.doesNotMatch(say, /^Thank you for telling me\. I like talking with you\.$/);
}
{
  const say = backupReply(cat, history("Are you happy?", "I am 10 years old"));
  assert.match(say, /\b10\b/);
  assert.doesNotMatch(say, /^Thank you for telling me\. I like talking with you\.$/);
}

// --- prompt stays on the learner's last line ---
{
  const prompt = promptFor(dog, history(dog.hello, "you idiot"), null);
  assert.match(prompt, /you idiot/);
  assert.match(prompt, /How are you\?/);
  assert.match(prompt, /acknowledge that answer/i);
  assert.match(prompt, /use kind words/i);
  assert.match(prompt, /continues the same topic/i);
  assert.doesNotMatch(prompt, /Ask one easy question so they can answer/);
}

// --- truncated JSON recovery ---
assert.equal(parseJsonObject('{"say":"Blue is nice.","note":""}').say, "Blue is nice.");
assert.equal(parseJsonObject('{"say":"My name is Unicorn, and I live on a cozy island with stars and rainbows. What'), null);
assert.equal(
  recoverNpcJson('{"say":"My name is Unicorn, and I live on a cozy island with stars and rainbows. What').say,
  "My name is Unicorn, and I live on a cozy island with stars and rainbows.",
);
assert.equal(recoverNpcJson('{"say":"Hmm, that looks like a silly jumble').say, "Hmm, that looks like a silly jumble");
assert.equal(extractJsonString('{"say":"Blue is a lovely color!","note":""}', "say"), "Blue is a lovely color!");
assert.equal(textFromContent([
  { type: "thinking", thinking: "" },
  { type: "text", text: '{"say":"Hello.","note":""}' },
]), '{"say":"Hello.","note":""}');
assert.equal(recoverNpcJson("not json at all"), null);

{
  const reply = cleanReply({ say: "", note: "" }, dog, history(dog.hello, "you idiot"));
  assert.match(reply.say, /kind words/i);
}

function res() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; },
  };
}

async function call(body) {
  const response = res();
  await handler({ method: "POST", body }, response);
  return response;
}

const realFetch = globalThis.fetch;
const realKey = process.env.ANTHROPIC_API_KEY;
const realModel = process.env.ANTHROPIC_MODEL;

function mockClaude(payload) {
  globalThis.fetch = async (url, options) => {
    mockClaude.last = { url: String(url), body: JSON.parse(options.body) };
    return {
      ok: true,
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    };
  };
}

try {
  delete process.env.ANTHROPIC_API_KEY;
  {
    const response = await call({ id: "dog", history: history(dog.hello, "you idiot") });
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.source, "builtin");
    assert.equal("reason" in response.body, false);
    assert.match(response.body.say, /kind words/i);
    assertOnTopic(response.body.say, dog, ["color", "ball"]);
  }

  process.env.ANTHROPIC_API_KEY = "test-key";
  process.env.ANTHROPIC_MODEL = "claude-haiku-5-5";

  mockClaude({
    stop_reason: "end_turn",
    content: [{ type: "text", text: '{"say":"I am sorry you are sad. I hope you feel better soon.","note":""}' }],
  });
  {
    const response = await call({ id: "fox", history: history(fox.hello, "I am sad") });
    assert.equal(response.body.source, "claude");
    assert.match(response.body.say, /sad/i);
    assert.equal(mockClaude.last.body.max_tokens >= 800, true);
    assert.equal(mockClaude.last.body.thinking.type, "disabled");
    assert.equal(mockClaude.last.body.output_config.effort, "low");
    assert.match(mockClaude.last.body.messages[0].content, /I am sad/);
  }

  {
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      calls += 1;
      mockClaude.last = { url: String(url), body };
      if (body.thinking?.type === "disabled") {
        return {
          ok: false,
          status: 400,
          json: async () => ({ error: { message: "thinking.type.disabled is not supported" } }),
          text: async () => '{"error":{"message":"thinking.type.disabled is not supported"}}',
        };
      }
      return {
        ok: true,
        json: async () => ({
          stop_reason: "end_turn",
          content: [{ type: "text", text: '{"say":"Hello, Lina! I am Dog. I am happy to meet you.","note":""}' }],
        }),
        text: async () => "",
      };
    };
    const response = await call({ id: "dog", history: history(dog.hello, "My name is Lina") });
    assert.equal(calls, 2);
    assert.equal(response.body.source, "claude");
    assert.match(response.body.say, /Lina/);
    assert.equal(mockClaude.last.body.thinking, undefined);
    assert.equal(mockClaude.last.body.max_tokens >= 2048, true);
  }

  mockClaude({
    stop_reason: "max_tokens",
    content: [{ type: "thinking", thinking: "" }],
  });
  {
    const response = await call({ id: "dog", history: history(dog.hello, "you idiot") });
    assert.equal(response.body.source, "builtin");
    assert.equal("reason" in response.body, false);
    assert.match(response.body.say, /kind words/i);
    assertOnTopic(response.body.say, dog, ["what color do you like", "red ball"]);
  }

  mockClaude({
    stop_reason: "max_tokens",
    content: [{ type: "text", text: '{"say":"Blue is a lovely color. The sea near our island is blue too.' }],
  });
  {
    const response = await call({
      id: "dog",
      history: [
        { who: "npc", text: dog.hello },
        { who: "you", text: "I am fine" },
        { who: "npc", text: "What color do you like?" },
        { who: "you", text: "blue" },
      ],
    });
    assert.equal(response.body.source, "claude");
    assert.match(response.body.say, /Blue is a lovely color/i);
    assert.equal("reason" in response.body, false);
  }

  mockClaude({
    stop_reason: "max_tokens",
    content: [{ type: "text", text: "???" }],
  });
  {
    const response = await call({ id: "unicorn", history: history(unicorn.hello, "What is your name?") });
    assert.equal(response.body.source, "builtin");
    assert.match(response.body.say, /Unicorn/);
    assert.equal("reason" in response.body, false);
  }

  mockClaude({
    stop_reason: "end_turn",
    content: [{ type: "text", text: '{"say":"Pizza sounds yummy. Do you like cheese on pizza?","note":""}' }],
  });
  {
    const response = await call({ id: "cat", history: history(cat.hello, "I like pizza") });
    assert.equal(response.body.source, "claude");
    assert.match(response.body.say, /pizza/i);
  }

  mockClaude({
    stop_reason: "end_turn",
    content: [{ type: "text", text: '{"say":"Bye! Come talk to Dog again.","note":""}' }],
  });
  {
    const response = await call({ id: "dog", history: history(dog.hello, "goodbye") });
    assert.match(response.body.say, /bye/i);
  }
} finally {
  globalThis.fetch = realFetch;
  if (realKey == null) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = realKey;
  if (realModel == null) delete process.env.ANTHROPIC_MODEL;
  else process.env.ANTHROPIC_MODEL = realModel;
}

console.log("npc chat checks passed");
