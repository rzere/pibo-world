/**
 * Small goals that send a child around the island.
 * Three are active at a time. Finishing one earns a star and rolls another.
 * The kid's screen shows only pictures. `title` is for the teacher desk.
 */

export const ACTIVE_SLOTS = 3;
const DONE_CAP = 60;
const STAR_CAP = 500;

export const QUESTS = [
  { id: "visit-my-room", kind: "visit", place: "my-room", once: true, title: "Visit My Room", icon: "room", src: "assets/painted/trophy-room.jpg" },
  { id: "visit-art", kind: "visit", place: "art", once: true, title: "Visit the Art Room", icon: "room", src: "assets/painted/art-room.jpg" },
  { id: "visit-library", kind: "visit", place: "library", once: true, title: "Visit the Library", icon: "room", src: "assets/painted/layers/library-hangout.png" },
  { id: "visit-market", kind: "visit", place: "market", once: true, title: "Visit Pibo Market", icon: "room", src: "assets/painted/market-room.jpg" },
  { id: "visit-lighthouse", kind: "visit", place: "lighthouse", once: true, title: "Visit the Lighthouse", icon: "sprite", src: "assets/paria-island/webp/lighthouse.webp" },
  { id: "visit-arcade", kind: "visit", place: "arcade", once: true, title: "Visit the Arcade", icon: "room", src: "assets/painted/arcade-room.jpg" },
  { id: "area-island", kind: "area", place: "island", once: true, title: "Come back to the home island", icon: "room", src: "assets/paria-island/reference-full-composite.png" },
  { id: "area-arcade", kind: "area", place: "arcade-isle", once: true, title: "Visit the arcade islet", icon: "sprite", src: "assets/paria-island/webp/arcade-machine.webp" },
  { id: "area-lighthouse", kind: "area", place: "lighthouse-isle", once: true, title: "Visit the lighthouse islet", icon: "sprite", src: "assets/paria-island/webp/lighthouse.webp" },
  { id: "talk-animal", kind: "talk-npc", npc: "", title: "Talk with an animal", icon: "talk-any" },
  { id: "talk-cat", kind: "talk-npc", npc: "cat", title: "Talk with Cat", icon: "talk", src: "assets/critters/cat/front-a.png" },
  { id: "talk-dog", kind: "talk-npc", npc: "dog", title: "Talk with Dog", icon: "talk", src: "assets/critters/dog/front-a.png" },
  { id: "talk-bunny", kind: "talk-npc", npc: "bunny", title: "Talk with Bunny", icon: "talk", src: "assets/critters/bunny/front-a.png" },
  { id: "talk-panda", kind: "talk-npc", npc: "panda", title: "Talk with Panda", icon: "talk", src: "assets/critters/panda/front-a.png" },
  { id: "talk-frog", kind: "talk-npc", npc: "frog", title: "Talk with Frog", icon: "talk", src: "assets/critters/frog/front-a.png" },
  { id: "talk-penguin", kind: "talk-npc", npc: "penguin", title: "Talk with Penguin", icon: "talk", src: "assets/critters/penguin/front-a.png" },
  { id: "talk-unicorn", kind: "talk-npc", npc: "unicorn", title: "Talk with Unicorn", icon: "talk", src: "assets/critters/unicorn/front-a.png" },
  { id: "talk-fox", kind: "talk-npc", npc: "fox", title: "Talk with Fox", icon: "talk", src: "assets/critters/fox/front-a.png" },
  { id: "talk-friend", kind: "talk-friend", title: "Talk with a friend", icon: "pots" },
  { id: "play-arcade", kind: "play", title: "Play the arcade machine", icon: "sprite", src: "assets/paria-island/webp/arcade-machine.webp" },
  { id: "fly-sea", kind: "fly", title: "Fly over the sea", icon: "fly" },
  { id: "open-map", kind: "map", title: "Open the map", icon: "map" },
  { id: "library-story", kind: "story", title: "Make a story in the Library", icon: "book" },
  { id: "lighthouse-show", kind: "show", title: "Make a show in the Lighthouse", icon: "show" },
  { id: "decorate-room", kind: "decorate", title: "Decorate My Room", icon: "palette" },
];

const BY_ID = new Map(QUESTS.map((quest) => [quest.id, quest]));

export function questById(id) {
  return BY_ID.get(id) || null;
}

export function teacherTitle(id) {
  return questById(id)?.title || "Quest";
}

export function blankState() {
  return { stars: 0, active: [], done: [] };
}

export function normalizeState(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const stars = clampStars(src.stars);
  const active = [];
  for (const id of Array.isArray(src.active) ? src.active : []) {
    if (!BY_ID.has(id) || active.includes(id)) continue;
    active.push(id);
    if (active.length >= ACTIVE_SLOTS) break;
  }
  const done = [];
  for (const item of Array.isArray(src.done) ? src.done : []) {
    const id = typeof item === "string" ? item : item?.id;
    if (!BY_ID.has(id)) continue;
    done.push({ id, at: cleanAt(item?.at) });
    if (done.length >= DONE_CAP) break;
  }
  return { stars, active, done };
}

function clampStars(value) {
  const n = Math.round(Number(value) || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.min(STAR_CAP, Math.max(0, n));
}

function cleanAt(value) {
  const s = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) && s.length <= 40) return s;
  return new Date().toISOString();
}

/** True when the child is already doing this, so it should not be offered. */
export function satisfiedNow(quest, ctx) {
  if (!quest || !ctx) return false;
  if (quest.kind === "visit") return ctx.room === quest.place;
  if (quest.kind === "area") return ctx.room === "world" && ctx.place === quest.place;
  if (quest.kind === "fly") return !!ctx.flying;
  return false;
}

function recent(state, id) {
  return state.done.slice(-4).some((item) => item.id === id);
}

function weight(quest, state, relax) {
  const seen = state.done.some((item) => item.id === quest.id);
  if (quest.once && !seen) return quest.place === "island" ? 4 : 7;
  if (quest.once && seen) {
    const unseen = QUESTS.some((item) => item.once && !state.done.some((done) => done.id === item.id));
    if (unseen) return 0;
    return relax >= 2 ? 1 : 0;
  }
  if (recent(state, quest.id) && relax < 2) return 0;
  if (quest.kind === "talk-npc" && !quest.npc) return 5;
  if (quest.kind === "talk-friend") return 6;
  if (quest.kind === "play") return 5;
  if (quest.kind === "talk-npc") return 2;
  return 3;
}

function cappedOut(quest, state, relax) {
  if (relax >= 1) return false;
  const active = state.active.map((id) => BY_ID.get(id)).filter(Boolean);
  const visits = active.filter((item) => item.kind === "visit" || item.kind === "area").length;
  if ((quest.kind === "visit" || quest.kind === "area") && visits >= 2) return true;
  const talks = active.filter((item) => item.kind === "talk-npc" || item.kind === "talk-friend").length;
  if ((quest.kind === "talk-npc" || quest.kind === "talk-friend") && talks >= 1) return true;
  return false;
}

export function pickQuest(state, ctx, rng = Math.random, relax = 0) {
  const pool = [];
  for (const quest of QUESTS) {
    if (state.active.includes(quest.id)) continue;
    if (quest.kind === "talk-friend" && !ctx.friendHere) continue;
    if (satisfiedNow(quest, ctx)) continue;
    if (cappedOut(quest, state, relax)) continue;
    const w = weight(quest, state, relax);
    if (w <= 0) continue;
    pool.push([quest, w]);
  }
  const total = pool.reduce((sum, [, w]) => sum + w, 0);
  if (!total) return null;
  let roll = rng() * total;
  for (const [quest, w] of pool) {
    roll -= w;
    if (roll <= 0) return quest.id;
  }
  return pool[pool.length - 1][0].id;
}

export function fillActive(state, ctx, rng = Math.random) {
  const next = {
    stars: clampStars(state.stars),
    active: [...state.active],
    done: state.done.slice(-DONE_CAP),
  };
  let relax = 0;
  let guard = 0;
  while (next.active.length < ACTIVE_SLOTS && guard < 16) {
    guard += 1;
    const id = pickQuest(next, ctx, rng, relax);
    if (!id) {
      if (relax < 2) {
        relax += 1;
        continue;
      }
      break;
    }
    next.active.push(id);
  }
  return next;
}

/** Drop a friend quest when nobody is here, so a solo child is not stuck. */
export function dropUnavailable(state, ctx, rng = Math.random) {
  if (ctx.friendHere) return state;
  const active = state.active.filter((id) => BY_ID.get(id)?.kind !== "talk-friend");
  if (active.length === state.active.length) return state;
  return fillActive({ ...state, active }, ctx, rng);
}

function complete(state, id, ctx, rng) {
  const done = [...state.done, { id, at: new Date().toISOString() }].slice(-DONE_CAP);
  const active = state.active.filter((item) => item !== id);
  return fillActive({ stars: clampStars(state.stars + 1), active, done }, ctx, rng);
}

export function eventHits(quest, event) {
  if (!quest || !event) return false;
  if (event.kind === "talk-npc") {
    if (quest.kind !== "talk-npc") return false;
    return !quest.npc || quest.npc === event.npc;
  }
  return quest.kind === event.kind;
}

export function grantQuest(state, id, ctx, rng = Math.random) {
  if (!state.active.includes(id) || !BY_ID.has(id)) return { state, completed: null };
  return { state: complete(state, id, ctx, rng), completed: id };
}

export function applyEvent(state, event, ctx, rng = Math.random) {
  const hits = state.active.map((id) => BY_ID.get(id)).filter((quest) => eventHits(quest, event));
  hits.sort((a, b) => Number(!!b.npc) - Number(!!a.npc));
  if (!hits.length) return { state, completed: null };
  return { state: complete(state, hits[0].id, ctx, rng), completed: hits[0].id };
}

export function applyContext(state, ctx, rng = Math.random) {
  const hit = state.active.map((id) => BY_ID.get(id)).find((quest) => satisfiedNow(quest, ctx));
  if (!hit) return { state, completed: null };
  return { state: complete(state, hit.id, ctx, rng), completed: hit.id };
}

/** Where the gentle pointer should lean, for the outdoor camera. */
export function aimTarget(quest) {
  switch (quest?.id) {
    case "visit-my-room":
    case "decorate-room":
      return "mushroom";
    case "visit-art":
      return "cottage";
    case "visit-library":
    case "library-story":
      return "library";
    case "visit-market":
      return "market";
    case "visit-lighthouse":
    case "lighthouse-show":
    case "area-lighthouse":
      return "lighthouse";
    case "visit-arcade":
    case "play-arcade":
    case "area-arcade":
      return "arcade";
    case "area-island":
      return "island";
    case "fly-sea":
      return "sea";
    case "open-map":
      return "map";
    case "talk-friend":
      return "chat";
    case "talk-animal":
      return "npc";
    default:
      if (quest?.kind === "talk-npc" && quest.npc) return `npc:${quest.npc}`;
      return "";
  }
}
