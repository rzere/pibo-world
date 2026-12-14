/**
 * Keeps three picture-goals on screen, points toward the next one,
 * and saves stars on this browser and (for a signed-in student) the class record.
 */
import * as THREE from "three";
import { LAYOUT } from "../world/layout.js";
import { syncQuests } from "../class/report.js";
import {
  aimTarget,
  applyContext,
  applyEvent,
  dropUnavailable,
  grantQuest,
  fillActive,
  normalizeState,
  questById,
} from "./quests.js";
import { QuestHud } from "../ui/QuestHud.js";

const KEY = "pibo.quests";
const SPOTS = {
  mushroom: LAYOUT.mushroomDoor,
  cottage: LAYOUT.cottageDoor,
  library: LAYOUT.libraryDoor,
  market: LAYOUT.marketDoor,
  lighthouse: LAYOUT.lighthousePad,
  arcade: LAYOUT.arcadeDoor,
  island: LAYOUT.start,
  sea: { x: 10.2, z: -5.4 },
};

function loadLocal() {
  try {
    return normalizeState(JSON.parse(localStorage.getItem(KEY) || "null"));
  } catch {
    return normalizeState(null);
  }
}

function saveLocal(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

export class QuestDirector {
  constructor(game, { signedIn = false } = {}) {
    this.game = game;
    this.signedIn = signedIn;
    this.state = normalizeState(null);
    this.hud = new QuestHud();
    this._hold = false;
    this._queued = null;
    this._aimId = "";
    this._starShown = -1;
    this._ndc = new THREE.Vector3();
  }

  start() {
    const game = this.game;
    const hop = (event) => this.onEvent(event);
    game.onQuest = hop;
    game.ui.onQuest = hop;
    if (game.ui.library) game.ui.library.onStory = () => hop({ kind: "story" });
    if (game.ui.npc) game.ui.npc.onPlayerLine = (npc) => hop({ kind: "talk-npc", npc });
    const prevDecor = game.ui.onTrophyDecor;
    game.ui.onTrophyDecor = (decor) => {
      prevDecor?.(decor);
      hop({ kind: "decorate" });
    };

    this.state = fillActive(loadLocal(), this.context(), Math.random);
    saveLocal(this.state);
    this.hud.render(this.state);
    this._paintStars();
    if (this.signedIn) this._pull();
  }

  context() {
    const game = this.game;
    const ui = game.ui;
    let room = "world";
    if (ui?.isArtOpen) room = "art";
    else if (ui?.isTrophyOpen) room = "my-room";
    else if (game.libraryRoom?.active || ui?.isLibraryOpen) room = "library";
    else if (game.market?.isOpen) room = "market";
    else if (game.studio?.active) room = "lighthouse";
    else if (game.hall?.isOpen) room = "arcade";

    const pibo = game.pibo;
    let place = "island";
    const flying = room === "world" && !!pibo?.flying;
    if (flying) place = "air";
    else if (room === "world") {
      const named = game.currentPlace?.() || "home-island";
      if (named === "arcade-islet") place = "arcade-isle";
      else if (named === "lighthouse-islet") place = "lighthouse-isle";
      else place = "island";
    }

    let friendHere = false;
    const peers = game.multiplayer?.net?.peers;
    const space = game.multiplayer?.space;
    if (peers && space) {
      for (const peer of peers.values()) {
        if (peer.space === space) {
          friendHere = true;
          break;
        }
      }
    }
    return { room, place, flying, friendHere };
  }

  async _pull() {
    const remote = await syncQuests(this.state);
    if (!remote || !Number.isFinite(Number(remote.stars))) return;
    if (Number(remote.stars) > this.state.stars) {
      this.state = fillActive(normalizeState(remote), this.context(), Math.random);
      saveLocal(this.state);
      this.hud.render(this.state);
      this._paintStars();
      syncQuests(this.state);
    }
  }

  /** Used when a goal is finished. Also handy for the reward moment. */
  grant(id) {
    const target = id || this.state.active[0];
    const result = grantQuest(this.state, target, this.context(), Math.random);
    if (result.completed) this._finish(result.state, result.completed);
    return result.completed;
  }

  onEvent(event) {
    if (!event?.kind) return;
    if (this._hold) {
      this._queued = event;
      return;
    }
    const ctx = this.context();
    const result = applyEvent(this.state, event, ctx, Math.random);
    if (!result.completed) return;
    this._finish(result.state, result.completed);
  }

  tick() {
    const ctx = this.context();
    const quiet = !!this.game.lobby?.isOpen || !!this.game.ui?.isNpcOpen || !!this.game.ui?.isMapOpen;
    this.hud.setQuiet(quiet);
    if (!this._hold) {
      const open = dropUnavailable(this.state, ctx, Math.random);
      const result = applyContext(open, ctx, Math.random);
      if (result.completed) this._finish(result.state, result.completed);
      else if (open !== this.state) {
        this.state = open;
        saveLocal(this.state);
        this.hud.render(this.state);
        if (this.signedIn) syncQuests(this.state);
      }
    }
    this._aim(ctx, quiet);
    this._paintStars();
  }

  _finish(state, id) {
    this.state = state;
    saveLocal(this.state);
    if (this.signedIn) syncQuests(this.state);
    this._hold = true;
    this.hud.burst();
    this.hud.swap(this.state, id);
    this._paintStars(true);
    clearTimeout(this._holdTimer);
    this._holdTimer = setTimeout(() => {
      this._hold = false;
      const queued = this._queued;
      this._queued = null;
      if (queued) this.onEvent(queued);
    }, 2400);
  }

  _paintStars(force = false) {
    const room = this.game.ui?.trophy;
    if (!room?.setStars) return;
    const count = room.isOpen && room.mine ? this.state.stars : 0;
    if (!force && count === this._starShown && room.isOpen === this._roomOpen) return;
    this._starShown = count;
    this._roomOpen = room.isOpen;
    room.setStars(count);
  }

  _aim(ctx, quiet) {
    if (quiet) {
      this.hud.point({ mode: "none" });
      this.hud.hint("");
      this.hud.aim("");
      return;
    }
    const quests = this.state.active.map((id) => questById(id)).filter(Boolean);
    const indoors = quests.find((quest) => this._roomHint(quest, ctx));
    if (indoors) {
      this.hud.aim(indoors.id);
      this.hud.hint(this._roomHint(indoors, ctx));
      this.hud.point({ mode: "none" });
      return;
    }
    if (ctx.room !== "world") {
      this.hud.aim(quests[0]?.id || "");
      this.hud.hint("out");
      this.hud.point({ mode: "none" });
      return;
    }
    const quest = this._nearest(quests, ctx) || quests.find((item) => item.kind === "map" || item.kind === "talk-friend") || quests[0];
    if (!quest) {
      this.hud.point({ mode: "none" });
      this.hud.hint("");
      return;
    }
    this.hud.aim(quest.id);
    const spot = this._spot(quest);
    if (!spot || !this.game.camera) {
      this.hud.hint(quest.kind === "map" ? "map" : quest.kind === "talk-friend" ? "chat" : "");
      this.hud.point({ mode: "none" });
      return;
    }
    this.hud.hint("");
    this._pointAt(spot.x, spot.z);
  }

  _roomHint(quest, ctx) {
    if (ctx.room === "arcade" && quest.kind === "play") return "arcade";
    if (ctx.room === "library" && quest.kind === "story") return "library";
    if (ctx.room === "lighthouse" && quest.kind === "show") return "show";
    if (ctx.room === "my-room" && quest.kind === "decorate") return "decor";
    if (ctx.room !== "world" && quest.kind === "talk-friend") return "chat";
    return "";
  }

  _nearest(quests, ctx) {
    if (ctx.room !== "world" || !this.game.pibo) return null;
    let best = null;
    let bestD = Infinity;
    for (const quest of quests) {
      const spot = this._spot(quest);
      if (!spot) continue;
      const d = Math.hypot(spot.x - this.game.pibo.x, spot.z - this.game.pibo.z);
      if (d < bestD) {
        best = quest;
        bestD = d;
      }
    }
    return best;
  }

  _spot(quest) {
    const key = aimTarget(quest);
    if (SPOTS[key]) return SPOTS[key];
    if (key === "npc") return this._critter();
    if (key.startsWith("npc:")) return this._critter(key.slice(4));
    if (key === "chat") return this._friend() || null;
    return null;
  }

  _critter(id) {
    const list = this.game.critters || [];
    if (id) {
      const found = list.find((critter) => critter.id === id);
      return found ? { x: found.x, z: found.z } : SPOTS.island;
    }
    const pibo = this.game.pibo;
    if (!pibo || !list.length) return SPOTS.island;
    let best = list[0];
    let bestD = Infinity;
    for (const critter of list) {
      const d = Math.hypot(critter.x - pibo.x, critter.z - pibo.z);
      if (d < bestD) {
        best = critter;
        bestD = d;
      }
    }
    return { x: best.x, z: best.z };
  }

  _friend() {
    const remotes = this.game.multiplayer?.remotes;
    const pibo = this.game.pibo;
    if (!remotes || !pibo) return null;
    let best = null;
    let bestD = Infinity;
    for (const avatar of remotes.values()) {
      if (!Number.isFinite(avatar.x)) continue;
      const d = Math.hypot(avatar.x - pibo.x, avatar.z - pibo.z);
      if (d < bestD) {
        best = avatar;
        bestD = d;
      }
    }
    return best ? { x: best.x, z: best.z } : null;
  }

  _pointAt(x, z) {
    const camera = this.game.camera;
    const canvas = this.game.canvas;
    this._ndc.set(x, -z, z * 0.08 + 0.2);
    this._ndc.project(camera);
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const sx = (this._ndc.x * 0.5 + 0.5) * w;
    const sy = (-this._ndc.y * 0.5 + 0.5) * h;
    const pad = 78;
    const cx = w / 2;
    const cy = h / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    const hw = Math.max(40, w / 2 - pad);
    const hh = Math.max(40, h / 2 - pad);
    const scale = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh, 0.0001);
    if (scale < 1 && this._ndc.z < 1) {
      this.hud.point({ mode: "ring", x: sx, y: sy });
      return;
    }
    this.hud.point({
      mode: "arrow",
      x: cx + dx / scale,
      y: cy + dy / scale,
      angle: Math.atan2(dy, dx),
    });
  }
}
