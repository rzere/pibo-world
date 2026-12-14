/**
 * Fire-and-forget notes from the game back to the class record.
 * Students are signed in with a cookie. If there is no class session,
 * the request fails quietly and play continues.
 */

function post(body) {
  try {
    fetch("/api/class", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore a missing fetch or a private window
  }
}

export function reportEnglish(text, source) {
  const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!clean) return;
  post({ action: "logEnglish", text: clean, source: String(source || "practice").slice(0, 24) });
}

export function reportCreation({ kind, text, title, words } = {}) {
  const clean = String(text || "").trim().slice(0, 2000);
  if (!clean) return;
  post({
    action: "logCreation",
    kind: String(kind || "story").slice(0, 24),
    text: clean,
    title: String(title || "").slice(0, 80),
    words: Array.isArray(words) ? words.slice(0, 12) : [],
  });
}

export function reportVisit({ place, x, z } = {}) {
  post({
    action: "visit",
    place: String(place || "home-island").slice(0, 32),
    x: Number(x) || 0,
    z: Number(z) || 0,
  });
}

export function reportTalk({ animal, animalId, text } = {}) {
  const name = String(animal || "").trim().slice(0, 24);
  if (!name) return;
  post({
    action: "talk",
    animal: name,
    animalId: String(animalId || "").slice(0, 24),
    text: String(text || "").replace(/\s+/g, " ").trim().slice(0, 400),
  });
}

export function reportArcade({ kind, title } = {}) {
  post({
    action: "arcade",
    kind: kind === "save" ? "save" : "play",
    title: String(title || "").slice(0, 80),
  });
}

/** Save quest stars for a signed-in student. Returns the merged record, or null. */
export async function syncQuests(state) {
  try {
    const res = await fetch("/api/class", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "syncQuests",
        stars: state?.stars || 0,
        active: state?.active || [],
        done: state?.done || [],
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function startClassPulse() {
  const send = (start) => post({ action: "pulse", seconds: start ? 0 : 20, start: !!start });
  send(true);
  const timer = setInterval(() => send(false), 20000);
  const onHide = () => {
    if (document.visibilityState === "hidden") send(false);
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", () => send(false));
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onHide);
  };
}

export function startClassPresence(readSnapshot) {
  let lastPlace = "";
  const send = () => {
    const snap = typeof readSnapshot === "function" ? readSnapshot() : null;
    if (!snap) return;
    const place = String(snap.place || "home-island").slice(0, 32);
    const x = Number(snap.x) || 0;
    const z = Number(snap.z) || 0;
    post({
      action: "presence",
      place,
      x,
      z,
      flying: !!snap.flying,
    });
    if (place && place !== lastPlace) {
      lastPlace = place;
      reportVisit({ place, x, z });
    }
  };
  send();
  const timer = setInterval(send, 8000);
  const onHide = () => {
    if (document.visibilityState === "hidden") send();
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", send);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", send);
  };
}
