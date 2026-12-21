/**
 * Demo class for screenshots and the thesis walkthrough.
 * Every person here is fictional. Passwords are scrypt hashes, never plain text.
 * The shared demo password is demo-class (see README).
 */
import { hashPassword } from "./_auth.js";
import { countTargets, lessonTargets } from "./_mistakes.js";
import { ownerTeacherRecord } from "./_teacher.js";

function tally(student, lessons) {
  const targets = lessonTargets(lessons);
  student.wordCounts = {};
  student.grammarCounts = {};
  const texts = [
    ...(student.lines || []).map((line) => line.text),
    ...(student.creations || []).map((item) => item.text),
  ];
  for (const text of texts) {
    const found = countTargets(text, targets);
    for (const [word, n] of Object.entries(found.words)) {
      student.wordCounts[word] = (student.wordCounts[word] || 0) + n;
    }
    for (const [phrase, n] of Object.entries(found.structures)) {
      student.grammarCounts[phrase] = (student.grammarCounts[phrase] || 0) + n;
    }
  }
  for (const mistake of student.mistakes || []) {
    if (mistake.kind !== "spelling") continue;
    const word = String(mistake.suggestion || "").trim();
    if (!word || /\s/.test(word)) continue;
    if (!targets.vocabulary.some((item) => item.toLowerCase() === word.toLowerCase())) continue;
    student.wordCounts[word] = (student.wordCounts[word] || 0) + 1;
  }
}

function paintDemoIsland(students) {
  const byId = Object.fromEntries(students.map((student) => [student.id, student]));
  const lina = byId.s_lina;
  lina.sessionLog = [
    { at: "2026-11-24T10:00:00.000Z" },
    { at: "2026-11-26T15:12:00.000Z" },
  ];
  lina.visits = [
    { at: "2026-11-26T15:12:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-26T15:16:00.000Z", place: "my-room", x: -0.93, z: 2.06 },
    { at: "2026-11-26T15:22:00.000Z", place: "home-island", x: -0.4, z: 1.4 },
    { at: "2026-11-26T15:28:00.000Z", place: "library", x: -0.33, z: -3.05 },
  ];
  lina.moves = [
    { at: "2026-11-26T15:12:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-26T15:14:00.000Z", place: "home-island", x: 0.2, z: 2.8 },
    { at: "2026-11-26T15:16:00.000Z", place: "my-room", x: -0.93, z: 2.06 },
    { at: "2026-11-26T15:22:00.000Z", place: "home-island", x: -1.4, z: 0.4 },
    { at: "2026-11-26T15:25:00.000Z", place: "home-island", x: -0.8, z: -1.6 },
    { at: "2026-11-26T15:28:00.000Z", place: "library", x: -0.33, z: -3.05 },
  ];
  lina.talks = [
    { at: "2026-11-26T15:20:00.000Z", animal: "Cat", animalId: "cat", text: "" },
    { at: "2026-11-26T15:20:00.000Z", animal: "Cat", animalId: "cat", text: "Hello! I like apples." },
  ];
  lina.arcade = [];
  lina.presence = { at: "2026-11-26T15:40:00.000Z", place: "library", x: -0.33, z: -3.05, flying: false };

  const omar = byId.s_omar;
  omar.sessionLog = [{ at: "2026-11-26T13:50:00.000Z" }];
  omar.visits = [
    { at: "2026-11-26T13:50:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-26T13:56:00.000Z", place: "market", x: 8.86, z: -0.8 },
    { at: "2026-11-26T14:04:00.000Z", place: "sea", x: -4.2, z: -2.4 },
    { at: "2026-11-26T14:06:00.000Z", place: "arcade-islet", x: -12.4, z: -6.1 },
    { at: "2026-11-26T14:08:00.000Z", place: "arcade", x: -12.7, z: -6.2 },
  ];
  omar.moves = [
    { at: "2026-11-26T13:50:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-26T13:54:00.000Z", place: "home-island", x: 5.4, z: 1.1 },
    { at: "2026-11-26T13:56:00.000Z", place: "market", x: 8.86, z: -0.8 },
    { at: "2026-11-26T14:04:00.000Z", place: "sea", x: -4.2, z: -2.4 },
    { at: "2026-11-26T14:06:00.000Z", place: "arcade-islet", x: -12.4, z: -6.1 },
    { at: "2026-11-26T14:08:00.000Z", place: "arcade", x: -12.7, z: -6.2 },
  ];
  omar.talks = [
    { at: "2026-11-26T14:02:00.000Z", animal: "Dog", animalId: "dog", text: "I likes milk." },
  ];
  omar.arcade = [
    { at: "2026-11-26T14:08:00.000Z", kind: "play", title: "Rice hunt" },
    { at: "2026-11-26T14:10:00.000Z", kind: "save", title: "Rice hunt" },
  ];
  omar.presence = { at: "2026-11-26T14:10:00.000Z", place: "arcade", x: -12.7, z: -6.2, flying: false };

  const mei = byId.s_mei;
  mei.sessionLog = [{ at: "2026-11-25T15:50:00.000Z" }];
  mei.visits = [
    { at: "2026-11-25T15:50:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-25T15:55:00.000Z", place: "art-room", x: 4.05, z: -2.93 },
    { at: "2026-11-25T16:00:00.000Z", place: "sea", x: 7.2, z: -4.8 },
    { at: "2026-11-25T16:02:00.000Z", place: "lighthouse-islet", x: 11.6, z: -6.6 },
    { at: "2026-11-25T16:04:00.000Z", place: "lighthouse", x: 12, z: -6.8 },
  ];
  mei.moves = [
    { at: "2026-11-25T15:50:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-25T15:55:00.000Z", place: "art-room", x: 4.05, z: -2.93 },
    { at: "2026-11-25T16:00:00.000Z", place: "sea", x: 7.2, z: -4.8 },
    { at: "2026-11-25T16:02:00.000Z", place: "lighthouse-islet", x: 11.6, z: -6.6 },
    { at: "2026-11-25T16:04:00.000Z", place: "lighthouse", x: 12, z: -6.8 },
  ];
  mei.talks = [
    { at: "2026-11-25T16:01:00.000Z", animal: "Bunny", animalId: "bunny", text: "I like cookis." },
  ];
  mei.arcade = [];
  mei.presence = { at: "2026-11-25T16:05:00.000Z", place: "lighthouse", x: 12, z: -6.8, flying: false };

  const sam = byId.s_sam;
  sam.sessionLog = [{ at: "2026-11-24T09:10:00.000Z" }];
  sam.visits = [
    { at: "2026-11-24T09:10:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-24T09:14:00.000Z", place: "home-island", x: 6.1, z: -3.2 },
  ];
  sam.moves = [
    { at: "2026-11-24T09:10:00.000Z", place: "home-island", x: 1.68, z: 3.95 },
    { at: "2026-11-24T09:12:00.000Z", place: "home-island", x: 3.8, z: 0.6 },
    { at: "2026-11-24T09:14:00.000Z", place: "home-island", x: 6.1, z: -3.2 },
  ];
  sam.talks = [
    { at: "2026-11-24T09:16:00.000Z", animal: "Dog", animalId: "dog", text: "I like rice." },
    { at: "2026-11-24T09:18:00.000Z", animal: "Dog", animalId: "dog", text: "Hello!" },
  ];
  sam.arcade = [];
  sam.presence = { at: "2026-11-24T09:20:00.000Z", place: "home-island", x: 6.1, z: -3.2, flying: false };
}

export function demoSeed() {
  const pass = hashPassword("demo-class");
  const lessons = [
    {
      id: "les_food",
      worldId: "w_mint",
      title: "Food I like",
      topic: "Food",
      vocabulary: ["apples", "bananas", "rice", "soup", "milk", "cookies"],
      grammar: ["I like", "I don't like"],
      text: "At a picnic, tell a friend what you like to eat.",
      active: true,
      order: 1,
    },
    {
      id: "les_garden",
      worldId: "w_mint",
      title: "In the garden",
      topic: "Garden",
      vocabulary: ["flowers", "trees", "birds", "rain", "sun"],
      grammar: ["There is", "There are"],
      text: "Look around the garden and say what you see.",
      active: false,
      order: 2,
    },
  ];

  const students = [
    {
      id: "s_lina",
      worldId: "w_mint",
      username: "lina",
      nickname: "Lina",
      ...pass,
      demo: true,
      createdAt: "2026-11-18T09:00:00.000Z",
      lastSeenAt: "2026-11-26T15:40:00.000Z",
      activeMs: 96 * 60 * 1000,
      sessions: 5,
      lines: [
        { at: "2026-11-24T10:05:00.000Z", source: "practice", text: "I likes apples." },
        { at: "2026-11-24T10:08:00.000Z", source: "practice", text: "I like bananas and milk." },
        { at: "2026-11-25T11:12:00.000Z", source: "practice", text: "I don't likes soup." },
        { at: "2026-11-25T11:14:00.000Z", source: "practice", text: "I like bananna." },
        { at: "2026-11-26T15:20:00.000Z", source: "practice", text: "Hello! I like apples." },
        { at: "2026-11-26T15:32:00.000Z", source: "studio", text: "I like milk." },
      ],
      creations: [
        {
          id: "c_lina_1",
          at: "2026-11-25T11:30:00.000Z",
          kind: "story",
          title: "Picnic",
          text: "Pibo is at a picnic. I like apples. I like bananas. I like milk. I don't like soup. Pibo is happy.",
        },
        {
          id: "c_lina_2",
          at: "2026-11-26T15:36:00.000Z",
          kind: "story",
          title: "Snack book",
          text: "Pibo is at the library. I like rice. I like cookies. I don't like soup. Pibo reads a little book. Pibo is happy.",
        },
        {
          id: "c_lina_3",
          at: "2026-11-24T10:20:00.000Z",
          kind: "idea",
          title: "Food I like",
          text: "A picky cat who likes apples. I like apples.",
        },
      ],
      mistakes: [
        {
          id: "m_lina_1",
          at: "2026-11-24T10:05:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "I likes",
          excerpt: "I likes apples.",
          detail: "After I, use like.",
          suggestion: "I like apples.",
          detector: "demo",
        },
        {
          id: "m_lina_2",
          at: "2026-11-25T11:12:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "I don't likes",
          excerpt: "I don't likes soup.",
          detail: "After don't, use like.",
          suggestion: "I don't like soup.",
          detector: "demo",
        },
        {
          id: "m_lina_3",
          at: "2026-11-25T11:14:00.000Z",
          source: "practice",
          kind: "spelling",
          pattern: "bananna",
          excerpt: "bananna",
          detail: "This looks like the class word “bananas”.",
          suggestion: "bananas",
          detector: "demo",
        },
      ],
      stars: 6,
      questActive: ["talk-fox", "visit-market", "play-arcade"],
      quests: [
        { id: "talk-cat", at: "2026-11-24T10:06:00.000Z" },
        { id: "visit-my-room", at: "2026-11-24T10:12:00.000Z" },
        { id: "visit-art", at: "2026-11-25T11:20:00.000Z" },
        { id: "library-story", at: "2026-11-25T11:31:00.000Z" },
        { id: "talk-friend", at: "2026-11-26T15:22:00.000Z" },
        { id: "visit-library", at: "2026-11-26T15:28:00.000Z" },
      ],
    },
    {
      id: "s_omar",
      worldId: "w_mint",
      username: "omar",
      nickname: "Omar",
      ...hashPassword("demo-class"),
      demo: true,
      createdAt: "2026-11-18T09:10:00.000Z",
      lastSeenAt: "2026-11-26T14:10:00.000Z",
      activeMs: 48 * 60 * 1000,
      sessions: 3,
      lines: [
        { at: "2026-11-22T09:40:00.000Z", source: "practice", text: "I like appel." },
        { at: "2026-11-23T13:02:00.000Z", source: "practice", text: "She don't like cookies." },
        { at: "2026-11-23T13:06:00.000Z", source: "practice", text: "I like soda." },
        { at: "2026-11-26T14:02:00.000Z", source: "practice", text: "I likes milk." },
        { at: "2026-11-26T14:08:00.000Z", source: "arcade", text: "I like rice." },
      ],
      creations: [
        {
          id: "c_omar_1",
          at: "2026-11-23T13:20:00.000Z",
          kind: "story",
          title: "Lunch",
          text: "Pibo is at the garden. I like rice. I like milk. I don't like soup. Pibo is happy. Pibo reads the words again.",
        },
      ],
      mistakes: [
        {
          id: "m_omar_1",
          at: "2026-11-22T09:40:00.000Z",
          source: "practice",
          kind: "spelling",
          pattern: "appel",
          excerpt: "appel",
          detail: "This looks like the class word “apples”.",
          suggestion: "apples",
          detector: "demo",
        },
        {
          id: "m_omar_2",
          at: "2026-11-23T13:02:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "She don't",
          excerpt: "She don't like cookies.",
          detail: "After she, use doesn't.",
          suggestion: "She doesn't like cookies.",
          detector: "demo",
        },
        {
          id: "m_omar_3",
          at: "2026-11-23T13:06:00.000Z",
          source: "practice",
          kind: "word",
          pattern: "soda",
          excerpt: "soda",
          detail: "“soda” is not one of this week's words.",
          suggestion: "Try a class word such as milk.",
          detector: "demo",
        },
        {
          id: "m_omar_4",
          at: "2026-11-26T14:02:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "I likes",
          excerpt: "I likes milk.",
          detail: "After I, use like.",
          suggestion: "I like milk.",
          detector: "demo",
        },
      ],
      stars: 2,
      questActive: ["visit-art", "talk-bunny", "fly-sea"],
      quests: [
        { id: "visit-arcade", at: "2026-11-23T13:10:00.000Z" },
        { id: "play-arcade", at: "2026-11-26T14:12:00.000Z" },
      ],
    },
    {
      id: "s_mei",
      worldId: "w_mint",
      username: "mei",
      nickname: "Mei",
      ...hashPassword("demo-class"),
      demo: true,
      createdAt: "2026-11-19T08:30:00.000Z",
      lastSeenAt: "2026-11-25T16:05:00.000Z",
      activeMs: 31 * 60 * 1000,
      sessions: 2,
      lines: [
        { at: "2026-11-21T10:15:00.000Z", source: "practice", text: "Their is milk." },
        { at: "2026-11-21T10:18:00.000Z", source: "practice", text: "I am like cookies." },
        { at: "2026-11-25T16:01:00.000Z", source: "studio", text: "I like cookis." },
        { at: "2026-11-25T16:04:00.000Z", source: "practice", text: "I like milk." },
      ],
      creations: [
        {
          id: "c_mei_1",
          at: "2026-11-25T16:12:00.000Z",
          kind: "story",
          title: "Snack",
          text: "Pibo is at the island. I like milk. I like cookies. I like apples. Pibo is happy. Pibo says the words again.",
        },
      ],
      mistakes: [
        {
          id: "m_mei_1",
          at: "2026-11-21T10:15:00.000Z",
          source: "practice",
          kind: "spelling",
          pattern: "Their is",
          excerpt: "Their is milk.",
          detail: "For a place, write there.",
          suggestion: "There is milk.",
          detector: "demo",
        },
        {
          id: "m_mei_2",
          at: "2026-11-21T10:18:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "I am like",
          excerpt: "I am like cookies.",
          detail: "To talk about a favorite, say I like.",
          suggestion: "I like cookies.",
          detector: "demo",
        },
        {
          id: "m_mei_3",
          at: "2026-11-25T16:01:00.000Z",
          source: "studio",
          kind: "spelling",
          pattern: "cookis",
          excerpt: "cookis",
          detail: "This looks like the class word “cookies”.",
          suggestion: "cookies",
          detector: "demo",
        },
      ],
    },
    {
      id: "s_sam",
      worldId: "w_mint",
      username: "sam",
      nickname: "Sam",
      ...hashPassword("demo-class"),
      demo: true,
      createdAt: "2026-11-20T12:00:00.000Z",
      lastSeenAt: "2026-11-24T09:20:00.000Z",
      activeMs: 9 * 60 * 1000,
      sessions: 1,
      lines: [
        { at: "2026-11-24T09:12:00.000Z", source: "practice", text: "He like bananas." },
        { at: "2026-11-24T09:16:00.000Z", source: "practice", text: "I like rice." },
        { at: "2026-11-24T09:18:00.000Z", source: "practice", text: "Hello!" },
      ],
      creations: [],
      mistakes: [
        {
          id: "m_sam_1",
          at: "2026-11-24T09:12:00.000Z",
          source: "practice",
          kind: "grammar",
          pattern: "He like",
          excerpt: "He like bananas.",
          detail: "After he, use likes.",
          suggestion: "He likes bananas.",
          detector: "demo",
        },
      ],
    },
  ];

  for (const student of students) tally(student, lessons);
  paintDemoIsland(students);

  return {
    version: 1,
    teachers: [
      ownerTeacherRecord(),
      {
        id: "t_demo",
        username: "demo",
        name: "Ms. Demo",
        ...pass,
        demo: true,
        createdAt: "2026-11-18T08:00:00.000Z",
      },
    ],
    worlds: [
      {
        id: "w_mint",
        teacherId: "t_paria",
        name: "Mint Garden",
        description: "Thursday English. Food words, then the garden. Demo class for the thesis — these students are not real children.",
        level: "A1 · ages 9–10",
        code: "mint-garden",
        demo: true,
        createdAt: "2026-11-18T08:30:00.000Z",
      },
    ],
    lessons,
    students,
    sessions: [],
  };
}
