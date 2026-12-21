/**
 * Teacher accounts, class material, and mistake rules.
 * Run: node scripts/check-class.mjs
 */
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { packFromLesson } from "../src/class/lessonPack.js";
import { createIdeaGenerator, honorsLesson } from "../src/systems/ideaGen.js";
import { makeStory } from "../src/systems/storyGen.js";
import { ruleMistakes } from "../api/_mistakes.js";
import { createHmac, randomBytes } from "node:crypto";
import {
  applyContext,
  applyEvent,
  blankState,
  fillActive,
  teacherTitle,
} from "../src/systems/quests.js";

const dir = await mkdtemp(path.join(tmpdir(), "pibo-class-"));
process.env.PIBO_STORE_PATH = path.join(dir, "store.json");
process.env.PIBO_SESSION_SECRET = randomBytes(32).toString("hex");

const { demoSeed } = await import("../api/_seed.js");
const { verifyPassword } = await import("../api/_auth.js");
const { clientSession } = await import("../api/auth.js");
const { readStore, update } = await import("../api/_store.js");
const seed = demoSeed();
seed.teachers = seed.teachers.filter((teacher) => teacher.username !== "pariateacher");
await writeFile(process.env.PIBO_STORE_PATH, JSON.stringify(seed));
const auth = (await import("../api/auth.js")).default;
const klass = (await import("../api/class.js")).default;
const teacherPassword = String(process.env.PIBO_TEACHER_PASSWORD || "");
assert.ok(teacherPassword, "Set PIBO_TEACHER_PASSWORD to run the teacher sign-in check.");

function res() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; },
  };
}

function cookie(response) {
  const raw = response.headers["set-cookie"] || "";
  const match = raw.match(/pibo_session=[^;]+/);
  return match ? match[0] : "";
}

async function call(handler, method, body, cookieHeader = "", url = "/api/class") {
  const response = res();
  await handler({
    method,
    body,
    url,
    headers: { cookie: cookieHeader },
    query: Object.fromEntries(new URL(url, "http://localhost").searchParams),
  }, response);
  return response;
}

const food = {
  id: "unit-food",
  title: "Food I like",
  topic: "Food",
  vocabulary: ["apples", "bananas", "soup"],
  grammar: ["I like", "I don't like"],
  text: "At a picnic, tell a friend what you like.",
};
const garden = {
  id: "unit-garden",
  title: "In the garden",
  topic: "Garden",
  vocabulary: ["flowers", "trees", "birds"],
  grammar: ["There is", "There are"],
  text: "Say what you see.",
};

for (const lesson of [food, garden]) {
  const pack = packFromLesson(lesson, { level: "A1" });
  assert.ok(pack, lesson.id);
  const gen = createIdeaGenerator({ lesson: pack, rng: () => 0.2 });
  for (let i = 0; i < 12; i++) {
    const idea = await gen.rerollAll();
    assert.equal(honorsLesson(pack, idea.slots, idea), true, `${lesson.id} ${idea.sentence}`);
    assert.ok(idea.sentence.toLowerCase().includes(idea.slots.object.label.toLowerCase()));
  }
  const story = await makeStory({
    words: lesson.vocabulary.slice(0, 4),
    level: "easy",
    theme: "a picnic",
    lesson: pack,
  });
  for (const word of lesson.vocabulary.slice(0, 4)) {
    assert.ok(story.text.toLowerCase().includes(word.toLowerCase()), story.text);
  }
}

const rules = ruleMistakes("I likes apples.", { vocabulary: food.vocabulary, grammar: food.grammar });
assert.ok(rules.some((item) => item.kind === "grammar" && /i likes/i.test(item.pattern)));
const spelled = ruleMistakes("I like appel.", { vocabulary: food.vocabulary, grammar: food.grammar });
assert.ok(spelled.some((item) => item.kind === "spelling"));
const wrong = ruleMistakes("I like soda.", { vocabulary: food.vocabulary, grammar: food.grammar });
assert.ok(wrong.some((item) => item.kind === "word" && item.pattern === "soda"));
const fine = ruleMistakes("I like apples.", { vocabulary: food.vocabulary, grammar: food.grammar });
assert.equal(fine.length, 0);

const demoTeacher = seed.teachers.find((teacher) => teacher.username === "demo");
assert.ok(demoTeacher);
assert.equal(verifyPassword("demo-class", demoTeacher.passSalt, demoTeacher.passHash), true);
assert.equal(seed.students.length, 4);
assert.ok(seed.students.every((student) => student.demo));
assert.ok((seed.students.find((student) => student.id === "s_lina").mistakes || []).length >= 2);

const restored = await readStore();
const owner = restored.teachers.find((teacher) => teacher.username === "pariateacher");
assert.ok(owner, "owner teacher is restored when stored account data is missing");
assert.equal(verifyPassword(teacherPassword, owner.passSalt, owner.passHash), true);
assert.equal(owner.passHash === teacherPassword, false);
assert.equal(owner.password, undefined);

const bad = await call(auth, "POST", { action: "teacher-signin", username: "pariateacher", password: "nope" }, "", "/api/auth");
assert.equal(bad.statusCode, 401);

const demoSignin = await call(auth, "POST", { action: "teacher-signin", username: "demo", password: "demo-class" }, "", "/api/auth");
assert.equal(demoSignin.statusCode, 401);

const signup = await call(auth, "POST", {
  action: "teacher-signup",
  username: "newteacher",
  password: "island-1",
  name: "Ms. New",
}, "", "/api/auth");
assert.equal(signup.statusCode, 403);

const studentSigned = await call(auth, "POST", { action: "student-signin", username: "lina", password: "demo-class" }, "", "/api/auth");
assert.equal(studentSigned.statusCode, 200, studentSigned.body?.error);
assert.equal(studentSigned.body.role, "student");
assert.equal(studentSigned.body.world?.code, "mint-garden");

const signed = await call(auth, "POST", { action: "teacher-signin", username: "pariateacher", password: teacherPassword }, "", "/api/auth");
assert.equal(signed.statusCode, 200, signed.body?.error);
assert.equal(signed.body.role, "teacher");
assert.equal(signed.body.username, "pariateacher");
const teacherCookie = cookie(signed);
assert.ok(teacherCookie);

await update((data) => {
  data.sessions.push({
    token: "demo-teacher-session",
    role: "teacher",
    accountId: demoTeacher.id,
    expiresAt: Date.now() + 60_000,
  });
});
const stale = await readStore();
assert.equal(clientSession(stale, { role: "teacher", accountId: demoTeacher.id }).role, null);
const staleList = await call(klass, "POST", { action: "list" }, "pibo_session=demo-teacher-session");
assert.equal(staleList.statusCode, 401);

await update((data) => {
  data.sessions = [];
});
const splitList = await call(klass, "POST", { action: "list" }, teacherCookie);
assert.equal(splitList.statusCode, 200, "class list must accept the teacher cookie even when this instance has no stored sessions");
assert.ok(splitList.body.worlds.some((world) => world.code === "mint-garden" && world.demo));
const splitPulse = await call(klass, "POST", { action: "pulse", seconds: 1 }, cookie(studentSigned));
assert.equal(splitPulse.statusCode, 200, "student pulse must accept the student cookie even when this instance has no stored sessions");
const tampered = `${teacherCookie.slice(0, -2)}aa`;
const tamperedList = await call(klass, "POST", { action: "list" }, tampered);
assert.equal(tamperedList.statusCode, 401);

function forgedTeacherCookie(secret) {
  const body = Buffer.from(JSON.stringify({
    r: "teacher",
    a: "t_paria",
    e: Date.now() + 60_000,
    n: "forged",
  })).toString("base64url");
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return `pibo_session=${body}.${mac}`;
}

for (const knownFallback of [
  "pibo-local-session",
  "pibo-session:pibo-world.vercel.app",
  "pibo-session:www.pibo.world",
]) {
  const forged = await call(klass, "POST", { action: "list" }, forgedTeacherCookie(knownFallback));
  assert.equal(forged.statusCode, 401, `forged cookie signed with ${knownFallback} must be rejected`);
}

const previousSecret = process.env.PIBO_SESSION_SECRET;
const previousVercel = process.env.VERCEL;
const previousAnthropic = process.env.ANTHROPIC_API_KEY;
process.env.VERCEL = "1";
delete process.env.PIBO_SESSION_SECRET;
delete process.env.ANTHROPIC_API_KEY;
const missingSecret = await call(klass, "POST", { action: "list" }, teacherCookie);
assert.equal(missingSecret.statusCode, 401, "without a private secret, Vercel must not accept a session cookie");
const missingSignin = await call(auth, "POST", { action: "teacher-signin", username: "pariateacher", password: teacherPassword }, "", "/api/auth");
assert.equal(missingSignin.statusCode, 500, "without a private secret, Vercel must not issue a session cookie");

process.env.ANTHROPIC_API_KEY = "test-anthropic-key-for-session-derivation";
const derivedTeacher = await call(auth, "POST", { action: "teacher-signin", username: "pariateacher", password: teacherPassword }, "", "/api/auth");
assert.equal(derivedTeacher.statusCode, 200, derivedTeacher.body?.error);
assert.equal(derivedTeacher.body.role, "teacher");
assert.equal(derivedTeacher.body.username, "pariateacher");
const derivedTeacherCookie = cookie(derivedTeacher);
assert.ok(derivedTeacherCookie);
assert.equal(JSON.stringify(derivedTeacher.body).includes(process.env.ANTHROPIC_API_KEY), false);
assert.equal(String(derivedTeacher.headers["set-cookie"] || "").includes(process.env.ANTHROPIC_API_KEY), false);
const derivedList = await call(klass, "POST", { action: "list" }, derivedTeacherCookie);
assert.equal(derivedList.statusCode, 200, "teacher list must work when the signing key is derived from ANTHROPIC_API_KEY");
assert.ok(derivedList.body.worlds.some((world) => world.code === "mint-garden"));
const derivedStudent = await call(auth, "POST", { action: "student-signin", username: "lina", password: "demo-class" }, "", "/api/auth");
assert.equal(derivedStudent.statusCode, 200, derivedStudent.body?.error);
assert.equal(derivedStudent.body.role, "student");
const derivedDemo = await call(auth, "POST", { action: "teacher-signin", username: "demo", password: "demo-class" }, "", "/api/auth");
assert.equal(derivedDemo.statusCode, 401);
for (const knownFallback of [
  "pibo-local-session",
  "pibo-session:pibo-world.vercel.app",
  "pibo-session:www.pibo.world",
  process.env.ANTHROPIC_API_KEY,
]) {
  const forged = await call(klass, "POST", { action: "list" }, forgedTeacherCookie(knownFallback));
  assert.equal(forged.statusCode, 401, "forged cookie signed with a public or raw key must be rejected");
}

if (previousSecret == null) delete process.env.PIBO_SESSION_SECRET;
else process.env.PIBO_SESSION_SECRET = previousSecret;
if (previousVercel == null) delete process.env.VERCEL;
else process.env.VERCEL = previousVercel;
if (previousAnthropic == null) delete process.env.ANTHROPIC_API_KEY;
else process.env.ANTHROPIC_API_KEY = previousAnthropic;

const signedOut = await call(auth, "POST", { action: "signout" }, teacherCookie, "/api/auth");
assert.equal(signedOut.statusCode, 200);
const reused = await call(klass, "POST", { action: "list" }, teacherCookie);
assert.equal(reused.statusCode, 401, "a signed-out cookie must not open the teacher desk");
const signedAgain = await call(auth, "POST", { action: "teacher-signin", username: "pariateacher", password: teacherPassword }, "", "/api/auth");
assert.equal(signedAgain.statusCode, 200, signedAgain.body?.error);
const teacherCookieAfter = cookie(signedAgain);
assert.ok(teacherCookieAfter);

const preview = await call(klass, "GET", null, "", "/api/class?code=mint-garden");
assert.equal(preview.statusCode, 200);
assert.equal(preview.body.name, "Mint Garden");

const list = await call(klass, "POST", { action: "list" }, teacherCookieAfter);
assert.equal(list.statusCode, 200);
assert.ok(list.body.worlds.some((world) => world.code === "mint-garden" && world.demo));

const created = await call(klass, "POST", {
  action: "createWorld",
  name: "Friday Readers",
  description: "Short stories",
  level: "A2",
}, teacherCookieAfter);
assert.equal(created.statusCode, 200);
assert.ok(created.body.world.code);

const saved = await call(klass, "POST", {
  action: "saveLesson",
  worldId: created.body.world.id,
  title: "Pets",
  topic: "Animals",
  vocabulary: "cats\ndogs",
  grammar: "I like\nI don't like",
  text: "Tell a friend about a pet.",
  active: true,
}, teacherCookieAfter);
assert.equal(saved.statusCode, 200);
assert.equal(saved.body.lessons[0].vocabulary[0], "cats");
assert.equal(saved.body.lessons[0].active, true);

const joined = await call(auth, "POST", {
  action: "student-signup",
  code: created.body.world.code,
  username: "nova",
  password: "island-1",
  nickname: "Nova",
}, "", "/api/auth");
assert.equal(joined.statusCode, 200, joined.body?.error);
assert.equal(joined.body.world.code, created.body.world.code);
assert.equal(joined.body.pack.grammar.frame.includes("I like"), true);
const studentCookie = cookie(joined);

const logged = await call(klass, "POST", {
  action: "logEnglish",
  text: "I likes cats.",
  source: "practice",
}, studentCookie);
assert.equal(logged.statusCode, 200);
assert.equal(logged.body.mistakes >= 1, true);

const detail = await call(klass, "POST", { action: "detail", worldId: created.body.world.id }, teacherCookieAfter);
const nova = detail.body.students.find((student) => student.username === "nova");
assert.ok(nova);
assert.ok(nova.mistakes.some((item) => item.kind === "grammar"));
assert.ok((nova.wordCounts.cats || 0) >= 1);
assert.equal(nova.passHash, undefined);

const blocked = await call(klass, "POST", { action: "list" }, studentCookie);
assert.equal(blocked.statusCode, 403);
const studentIsland = await call(klass, "POST", { action: "island", worldId: created.body.world.id }, studentCookie);
assert.equal(studentIsland.statusCode, 403);
const studentDetail = await call(klass, "POST", { action: "detail", worldId: created.body.world.id }, studentCookie);
assert.equal(studentDetail.statusCode, 403);

const walked = await call(klass, "POST", {
  action: "presence",
  x: 1.68,
  z: 3.95,
  place: "home-island",
}, studentCookie);
assert.equal(walked.statusCode, 200, walked.body?.error);
const visited = await call(klass, "POST", {
  action: "visit",
  x: -0.33,
  z: -3.05,
  place: "library",
}, studentCookie);
assert.equal(visited.statusCode, 200, visited.body?.error);
const talked = await call(klass, "POST", {
  action: "talk",
  animal: "Cat",
  animalId: "cat",
  text: "I like cats.",
}, studentCookie);
assert.equal(talked.statusCode, 200, talked.body?.error);
const played = await call(klass, "POST", {
  action: "arcade",
  kind: "play",
  title: "Cat hunt",
}, studentCookie);
assert.equal(played.statusCode, 200, played.body?.error);

const mintIsland = await call(klass, "POST", { action: "island", worldId: "w_mint" }, teacherCookieAfter);
assert.equal(mintIsland.statusCode, 200, mintIsland.body?.error);
assert.equal(mintIsland.body.world.name, "Mint Garden");
assert.deepEqual(
  mintIsland.body.students.map((student) => student.nickname).sort(),
  ["Lina", "Mei", "Omar", "Sam"],
);
assert.ok(mintIsland.body.students.every((student) => student.worldId === "w_mint"));
const lina = mintIsland.body.students.find((student) => student.username === "lina");
assert.ok(lina.presence);
assert.ok((lina.visits || []).length >= 1);
assert.ok((lina.talks || []).some((item) => item.animal === "Cat"));
assert.ok((lina.timeline || []).length >= 1);

const novaIsland = await call(klass, "POST", { action: "island", worldId: created.body.world.id }, teacherCookieAfter);
const novaSeen = novaIsland.body.students.find((student) => student.username === "nova");
assert.equal(novaSeen.presence.place, "library");
assert.ok(novaSeen.visits.some((item) => item.place === "library"));
assert.ok(novaSeen.talks.some((item) => item.animal === "Cat" && item.text === "I like cats."));
assert.ok(novaSeen.arcade.some((item) => item.kind === "play"));
assert.equal(novaSeen.worldId, created.body.world.id);
assert.equal(novaSeen.passHash, undefined);

const made = await call(klass, "POST", {
  action: "createStudent",
  worldId: created.body.world.id,
  username: "pio",
  password: "island-1",
  nickname: "Pio",
}, teacherCookieAfter);
assert.equal(made.statusCode, 200);
assert.ok(made.body.students.some((student) => student.username === "pio"));

const home = { room: "world", place: "island", flying: false, friendHere: false };
const rolled = fillActive(blankState(), home, () => 0.15);
assert.equal(rolled.active.length, 3);
assert.equal(rolled.active.includes("area-island"), false);
assert.equal(rolled.stars, 0);

const started = {
  stars: 0,
  active: ["visit-art", "talk-animal", "play-arcade"],
  done: [],
};
const questTalk = applyEvent(started, { kind: "talk-npc", npc: "fox" }, home, () => 0.4);
assert.equal(questTalk.completed, "talk-animal");
assert.equal(questTalk.state.stars, 1);
assert.equal(questTalk.state.active.includes("talk-animal"), false);
assert.equal(questTalk.state.active.length, 3);
assert.equal(questTalk.state.done[0].id, "talk-animal");
assert.equal(teacherTitle("visit-my-room"), "Visit My Room");

const specific = applyEvent({
  stars: 1,
  active: ["talk-animal", "talk-fox", "visit-library"],
  done: [],
}, { kind: "talk-npc", npc: "fox" }, home, () => 0.5);
assert.equal(specific.completed, "talk-fox");

const indoors = applyContext(questTalk.state, { room: "art", place: "island", flying: false, friendHere: false }, () => 0.2);
assert.equal(indoors.completed, "visit-art");
assert.equal(indoors.state.stars, 2);

const questSaved = await call(klass, "POST", {
  action: "syncQuests",
  stars: 2,
  active: ["visit-market", "fly-sea", "open-map"],
  done: [
    { id: "talk-cat", at: "2026-12-01T10:00:00.000Z" },
    { id: "not-a-quest", at: "2026-12-01T10:00:00.000Z" },
    { id: "visit-art", at: "2026-12-01T10:05:00.000Z" },
  ],
}, studentCookie);
assert.equal(questSaved.statusCode, 200, questSaved.body?.error);
assert.equal(questSaved.body.stars, 2);
assert.deepEqual(questSaved.body.active, ["visit-market", "fly-sea", "open-map"]);
assert.equal(questSaved.body.done.some((item) => item.id === "not-a-quest"), false);
assert.equal(questSaved.body.done.some((item) => item.id === "visit-art"), true);

const again = await call(klass, "POST", {
  action: "syncQuests",
  stars: 1,
  active: ["talk-dog"],
  done: [{ id: "play-arcade", at: "2026-12-02T10:00:00.000Z" }],
}, studentCookie);
assert.equal(again.body.stars, 2);
assert.deepEqual(again.body.active, ["visit-market", "fly-sea", "open-map"]);
assert.equal(again.body.done.some((item) => item.id === "play-arcade"), true);

const after = await call(klass, "POST", { action: "detail", worldId: created.body.world.id }, teacherCookieAfter);
const novaAfter = after.body.students.find((student) => student.username === "nova");
assert.equal(novaAfter.stars, 2);
assert.equal(novaAfter.quests.some((item) => item.id === "visit-art"), true);
assert.equal(novaAfter.passHash, undefined);

console.log("class checks ok");
