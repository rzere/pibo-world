/**
 * Student island activity for the teacher desk.
 * Visits, moves, animal talks, arcade play, and the older English logs
 * are merged into one timeline. Nothing here is shown in the kids' game.
 */
import { cleanAnimal, cleanPlace, cleanPoint, placeLabel } from "../src/class/places.js";

const MOVE_CAP = 80;
const VISIT_CAP = 60;
const TALK_CAP = 40;
const ARCADE_CAP = 30;
const SESSION_CAP = 20;

function pushCap(list, item, max) {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
}

export function emptyActivity() {
  return {
    presence: null,
    visits: [],
    moves: [],
    talks: [],
    arcade: [],
    sessionLog: [],
  };
}

export function ensureActivity(student) {
  student.visits ||= [];
  student.moves ||= [];
  student.talks ||= [];
  student.arcade ||= [];
  student.sessionLog ||= [];
  if (student.presence && typeof student.presence !== "object") student.presence = null;
  return student;
}

export function viewActivity(student) {
  ensureActivity(student);
  return {
    presence: student.presence
      ? {
          x: student.presence.x,
          z: student.presence.z,
          place: student.presence.place,
          flying: !!student.presence.flying,
          at: student.presence.at || "",
        }
      : null,
    visits: [...student.visits].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    moves: [...student.moves],
    talks: [...student.talks].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    arcade: [...student.arcade].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    sessionLog: [...student.sessionLog].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    timeline: timelineFor(student),
  };
}

export function recordPresence(student, body, now) {
  ensureActivity(student);
  const point = cleanPoint(body.x, body.z);
  const place = cleanPlace(body.place);
  student.presence = {
    x: point.x,
    z: point.z,
    place,
    flying: !!body.flying,
    at: now,
  };
  const last = student.moves[student.moves.length - 1];
  const moved = !last || Math.hypot(point.x - last.x, point.z - last.z) >= 0.35;
  const stale = !last || Date.parse(now) - Date.parse(last.at) >= 8000;
  if (moved || stale) {
    pushCap(student.moves, { at: now, x: point.x, z: point.z, place }, MOVE_CAP);
  }
}

export function recordVisit(student, body, now) {
  ensureActivity(student);
  const point = cleanPoint(body.x, body.z);
  const place = cleanPlace(body.place);
  const last = student.visits[student.visits.length - 1];
  if (last && last.place === place) return;
  pushCap(student.visits, { at: now, place, x: point.x, z: point.z }, VISIT_CAP);
  student.presence = {
    ...(student.presence || {}),
    x: point.x,
    z: point.z,
    place,
    flying: place === "sea",
    at: now,
  };
}

export function recordTalk(student, body, now) {
  ensureActivity(student);
  const animal = cleanAnimal(body.animal);
  if (!animal) return false;
  const text = String(body.text || "").replace(/\s+/g, " ").trim().slice(0, 400);
  pushCap(student.talks, {
    at: now,
    animal,
    animalId: String(body.animalId || animal).toLowerCase().slice(0, 24),
    text,
  }, TALK_CAP);
  return true;
}

export function recordArcade(student, body, now) {
  ensureActivity(student);
  const kind = body.kind === "save" ? "save" : "play";
  pushCap(student.arcade, {
    at: now,
    kind,
    title: String(body.title || "").replace(/\s+/g, " ").trim().slice(0, 80),
  }, ARCADE_CAP);
}

export function recordSession(student, now) {
  ensureActivity(student);
  pushCap(student.sessionLog, { at: now }, SESSION_CAP);
}

function timelineFor(student) {
  const items = [];
  for (const visit of student.visits || []) {
    items.push({
      at: visit.at,
      kind: "visit",
      label: `Visited ${placeLabel(visit.place)}`,
      detail: "",
      place: visit.place,
      x: visit.x,
      z: visit.z,
    });
  }
  for (const talk of student.talks || []) {
    items.push({
      at: talk.at,
      kind: "talk",
      label: `Talked with ${talk.animal}`,
      detail: talk.text || "",
      place: "",
    });
  }
  for (const line of student.lines || []) {
    items.push({
      at: line.at,
      kind: "english",
      label: "English sentence",
      detail: line.text,
      place: line.source || "",
    });
  }
  for (const item of student.creations || []) {
    items.push({
      at: item.at,
      kind: "creation",
      label: item.kind === "story" ? "Story" : item.kind === "show" ? "Show" : item.kind === "idea" ? "Idea" : "Creation",
      detail: item.title ? `${item.title}: ${item.text}` : item.text,
      place: item.kind || "",
    });
  }
  for (const item of student.mistakes || []) {
    items.push({
      at: item.at,
      kind: "mistake",
      label: "Mistake",
      detail: item.excerpt || item.pattern || "",
      place: item.kind || "",
    });
  }
  for (const item of student.arcade || []) {
    items.push({
      at: item.at,
      kind: "arcade",
      label: item.kind === "save" ? "Saved an arcade game" : "Played the arcade",
      detail: item.title || "",
      place: "arcade",
    });
  }
  for (const item of student.sessionLog || []) {
    items.push({
      at: item.at,
      kind: "session",
      label: "Started a session",
      detail: "",
      place: "",
    });
  }
  return items.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 80);
}
