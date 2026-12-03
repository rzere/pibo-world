import { openGate } from "./gate/Gate.js";

/**
 * The island stays behind the door until someone comes in.
 * Teachers leave for the teacher desk. Guests skip the account.
 */
const entry = await openGate();
if (entry?.role === "student" || entry?.role === "guest") {
  const { startGame } = await import("./play.js");
  await startGame(entry);
}
