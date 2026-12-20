/**
 * Player input. Combines keyboard with an optional analog stick (mobile
 * joystick) and lets the UI inject one-shot actions (tap-to-interact).
 * Gameplay code still just reads axes / consume() — it does not care
 * whether a press came from a key or a thumb.
 */
export class Input {
  constructor(target = window) {
    this.held = new Set();
    this._pressed = new Set();
    this.enabled = true;
    this.axisX = 0;
    this.axisY = 0;
    this.axisClimb = 0;

    target.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if (isTypingTarget(e.target)) {
        // still let Esc leave a hub even while a prompt is focused
        if (!e.repeat && e.code === "Escape") this._pressed.add(e.code);
        // Empty chat is not a message yet. Space jumps, then the box lets go
        // so the next Space keeps jumping. A box that already has letters
        // keeps Space, so a sentence can still take a gap between words.
        if (!e.repeat && e.code === "Space" && !e.isComposing && emptyChatJump(e.target)) {
          e.preventDefault();
          e.target.blur?.();
          document.getElementById("scene")?.focus();
          this._pressed.add("Space");
          this.held.add("Space");
        }
        return;
      }
      // avoid page scroll on arrows/space
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this._pressed.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener("keyup", (e) => this.held.delete(e.code));
    // don't leave keys "stuck" if focus is lost
    window.addEventListener("blur", () => {
      this.held.clear();
      this.setAxis(0, 0);
      this.setClimb(0);
    });
  }

  isDown(...codes) {
    return codes.some((c) => this.held.has(c));
  }

  /** Consume a one-shot press (returns true once per keydown). */
  consume(...codes) {
    for (const c of codes) {
      if (this._pressed.has(c)) {
        this._pressed.delete(c);
        return true;
      }
    }
    return false;
  }

  /** Queue a one-shot action as if that key had just been pressed. */
  press(...codes) {
    if (!this.enabled) return;
    for (const c of codes) this._pressed.add(c);
  }

  /** Analog stick: x = turn (−1 left … 1 right), y = forward (−1 back … 1). */
  setAxis(x, y) {
    this.axisX = clamp(x, -1, 1);
    this.axisY = clamp(y, -1, 1);
  }

  /** Analog climb for the pot-ship: +1 up (space), −1 down. */
  setClimb(v) {
    this.axisClimb = clamp(v, -1, 1);
  }

  /** Movement axes in screen-intuitive terms. */
  get moveForward() {
    const keys = (this.isDown("KeyW", "ArrowUp") ? 1 : 0) - (this.isDown("KeyS", "ArrowDown") ? 1 : 0);
    return clamp(keys + this.axisY, -1, 1);
  }
  get turn() {
    // positive = turn right
    const keys = (this.isDown("KeyD", "ArrowRight") ? 1 : 0) - (this.isDown("KeyA", "ArrowLeft") ? 1 : 0);
    return clamp(keys + this.axisX, -1, 1);
  }
  get climb() {
    const keys = (this.isDown("Space") ? 1 : 0)
      - (this.isDown("ShiftLeft", "ShiftRight", "KeyF") ? 1 : 0);
    return clamp(keys + this.axisClimb, -1, 1);
  }

  /** Clear one-shot buffer at end of frame. */
  endFrame() {
    this._pressed.clear();
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function isTypingTarget(el) {
  if (!el || el === window || el === document.body) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/** True when the player chat box is focused and still blank. */
export function emptyChatJump(el) {
  if (!el?.classList?.contains("chat-input")) return false;
  return String(el.value || "").length === 0;
}
