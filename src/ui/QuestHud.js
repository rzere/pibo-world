/**
 * Three picture goals and a star burst. No words on the child's screen.
 */
import { questById } from "../systems/quests.js";

const INK = "#3a2a24";
const POT = "assets/pibo/pibo-thumb.png";
const FACES = ["cat", "dog", "bunny", "fox"];

function el(tag, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}

function starSvg(cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls || "quest-star");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M12 2.2l2.6 6.1 6.6.6-5 4.3 1.5 6.5L12 16.6 6.3 19.7 7.8 13.2 2.8 8.9l6.6-.6L12 2.2z");
  path.setAttribute("fill", "#ffc83d");
  path.setAttribute("stroke", "#e0941a");
  path.setAttribute("stroke-width", "1.15");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  return svg;
}

function svgEl(viewBox, paths) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  for (const item of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", item.tag || "path");
    for (const [key, value] of Object.entries(item.attrs)) path.setAttribute(key, value);
    svg.appendChild(path);
  }
  return svg;
}

function bubble() {
  return svgEl("0 0 36 32", [
    {
      attrs: {
        d: "M6 4h22a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H16l-6 6v-6H6a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z",
        fill: "#fff",
        stroke: INK,
        "stroke-width": "2.4",
        "stroke-linejoin": "round",
      },
    },
  ]);
}

function face(src, cls) {
  const img = el("img", cls || "quest-face");
  img.alt = "";
  img.draggable = false;
  img.src = src;
  return img;
}

function iconFor(quest) {
  const box = el("span", "quest-pic");
  if (!quest) return box;
  if (quest.icon === "talk" || quest.icon === "talk-any") {
    const row = el("span", "quest-row");
    const bub = bubble();
    bub.classList.add("quest-bub");
    row.append(bub);
    if (quest.icon === "talk-any") {
      const stack = el("span", "quest-faces");
      for (const id of FACES) stack.append(face(`assets/critters/${id}/front-a.png`, "quest-mini"));
      row.append(stack);
    } else {
      row.append(face(quest.src));
    }
    box.append(row);
    return box;
  }
  if (quest.icon === "pots") {
    const row = el("span", "quest-row quest-pots");
    row.append(face(POT), face(POT));
    box.append(row);
    return box;
  }
  if (quest.icon === "fly") {
    const row = el("span", "quest-row");
    row.append(svgEl("0 0 28 32", [
      { attrs: { d: "M4 22c6-2 8-8 6-14", fill: "none", stroke: "#7ec8f0", "stroke-width": "3", "stroke-linecap": "round" } },
      { attrs: { d: "M10 24c7-1 10-8 8-16", fill: "none", stroke: "#f4b45a", "stroke-width": "3", "stroke-linecap": "round" } },
    ]));
    row.append(face(POT));
    box.append(row);
    return box;
  }
  if (quest.icon === "map") {
    box.append(svgEl("0 0 48 40", [
      { attrs: { d: "M6 8l12-4 12 4 12-4v28l-12 4-12-4-12 4V8z", fill: "#d7f2c8", stroke: INK, "stroke-width": "2.4", "stroke-linejoin": "round" } },
      { attrs: { d: "M18 4v28M30 8v28", fill: "none", stroke: INK, "stroke-width": "2", "stroke-linejoin": "round" } },
      { tag: "circle", attrs: { cx: "24", cy: "18", r: "3.2", fill: "#ef7d5a" } },
    ]));
    return box;
  }
  if (quest.icon === "book") {
    box.append(svgEl("0 0 48 40", [
      { attrs: { d: "M24 8c-4-3-10-4-16-3v24c6-1 12 0 16 3 4-3 10-4 16-3V5c-6-1-12 0-16 3z", fill: "#fff6ea", stroke: INK, "stroke-width": "2.4", "stroke-linejoin": "round" } },
      { attrs: { d: "M24 8v24", fill: "none", stroke: INK, "stroke-width": "2" } },
      { attrs: { d: "M34 10c2 6 2 12 0 18", fill: "none", stroke: "#ef7d5a", "stroke-width": "2.4", "stroke-linecap": "round" } },
    ]));
    return box;
  }
  if (quest.icon === "show") {
    const row = el("span", "quest-row");
    row.append(face("assets/paria-island/webp/lighthouse.webp", "quest-face quest-tower"));
    row.append(starSvg("quest-sparkle"));
    box.append(row);
    return box;
  }
  if (quest.icon === "palette") {
    box.append(svgEl("0 0 48 40", [
      { attrs: { d: "M24 4C12 4 6 14 8 24c1 6 6 8 10 6 3-1 3-4 1-6-3-3-2-8 2-8h7c6 0 12-3 12-8 0-4-6-4-16-4z", fill: "#fff", stroke: INK, "stroke-width": "2.4", "stroke-linejoin": "round" } },
      { tag: "circle", attrs: { cx: "16", cy: "16", r: "2.4", fill: "#ef7d5a" } },
      { tag: "circle", attrs: { cx: "24", cy: "12", r: "2.4", fill: "#ffc83d" } },
      { tag: "circle", attrs: { cx: "32", cy: "16", r: "2.4", fill: "#7bbf6a" } },
      { tag: "circle", attrs: { cx: "18", cy: "24", r: "2.4", fill: "#7ec8f0" } },
    ]));
    return box;
  }
  if (quest.src) {
    const img = face(quest.src, quest.icon === "talk" ? "quest-face" : "quest-thumb");
    box.append(img);
  }
  return box;
}

export class QuestHud {
  constructor(parent = document.getElementById("ui")) {
    this.parent = parent;
    this._shown = [];
    this._build();
  }

  _build() {
    const layer = el("div", "quest-layer");
    this.hud = el("div", "quest-hud");
    this.stars = el("div", "quest-bank");
    this.stars.setAttribute("aria-hidden", "true");
    this.chips = el("div", "quest-chips");
    this.hud.append(this.stars, this.chips);

    this.pointer = el("div", "quest-pointer");
    this.arrow = el("div", "quest-arrow");
    this.arrow.append(svgEl("0 0 48 48", [
      { attrs: { d: "M14 10l18 14L14 38", fill: "none", stroke: INK, "stroke-width": "5", "stroke-linecap": "round", "stroke-linejoin": "round" } },
    ]));
    this.ring = el("div", "quest-ring");
    this.pointer.append(this.arrow, this.ring);

    this.reward = el("div", "quest-reward");
    this.reward.setAttribute("aria-hidden", "true");
    const burst = el("div", "quest-burst");
    const big = starSvg("quest-big");
    burst.append(big);
    const sparks = [[-90, -70], [80, -60], [-70, 40], [86, 36], [0, -100], [-120, -10], [120, -8], [10, 80]];
    for (const [x, y] of sparks) {
      const spark = starSvg("quest-fly");
      spark.style.setProperty("--dx", `${x}px`);
      spark.style.setProperty("--dy", `${y}px`);
      burst.append(spark);
    }
    this.reward.append(burst);

    layer.append(this.pointer, this.hud, this.reward);
    this.parent.append(layer);
    this.layer = layer;
  }

  setQuiet(on) {
    this.layer.classList.toggle("is-quiet", !!on);
  }

  render(state, { born = "" } = {}) {
    const count = Math.max(0, Math.min(5, state.stars || 0));
    this.stars.replaceChildren();
    for (let i = 0; i < count; i += 1) this.stars.append(starSvg());
    this.stars.classList.toggle("is-empty", count === 0);
    const total = state.stars || 0;
    this.stars.setAttribute("aria-label", total === 1 ? "1 star" : `${total} stars`);
    this.stars.setAttribute("aria-hidden", total ? "false" : "true");

    this.chips.replaceChildren();
    this._shown = state.active.map((id) => questById(id)).filter(Boolean);
    for (const quest of this._shown) {
      const chip = el("div", `quest-chip${quest.id === born ? " is-new" : ""}`);
      chip.dataset.quest = quest.id;
      chip.setAttribute("role", "img");
      chip.setAttribute("aria-label", quest.title);
      chip.append(iconFor(quest));
      this.chips.append(chip);
    }
  }

  /** Pulse the finished picture, then reveal the new one while the star is up. */
  swap(state, finishedId) {
    const chip = this.chips.querySelector(`[data-quest="${finishedId}"]`);
    chip?.classList.add("is-done");
    const born = state.active.find((id) => !this._shown.some((quest) => quest.id === id)) || "";
    clearTimeout(this._swapTimer);
    this._swapTimer = setTimeout(() => this.render(state, { born }), 680);
  }

  aim(id) {
    for (const chip of this.chips.children) chip.classList.toggle("is-aimed", chip.dataset.quest === id);
  }

  burst() {
    this.reward.classList.remove("show");
    void this.reward.offsetWidth;
    this.reward.classList.add("show");
    clearTimeout(this._rewardTimer);
    this._rewardTimer = setTimeout(() => this.reward.classList.remove("show"), 2700);
  }

  point({ mode, x = 0, y = 0, angle = 0 }) {
    this.arrow.classList.toggle("show", mode === "arrow");
    this.ring.classList.toggle("show", mode === "ring");
    if (mode === "arrow") {
      this.arrow.style.left = `${x}px`;
      this.arrow.style.top = `${y}px`;
      this.arrow.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
    } else if (mode === "ring") {
      this.ring.style.left = `${x}px`;
      this.ring.style.top = `${y}px`;
    }
  }

  hint(name) {
    document.documentElement.dataset.questHint = name || "";
  }
}
