/**
 * Backup lines for island animal chat. Used when the language model is
 * unavailable, on the server and in the browser. Each reply follows the
 * learner's last message and the question the animal just asked.
 */

const GOODBYE = /\b(bye|goodbye|good-bye|see you|good night)\b/i;
const RUDE = /\b(idiot|stupid|dumb|ugly|loser|jerk|fool|moron|shut up|hate you|i hate)\b/i;
const COLORS = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "black", "white", "gray", "grey"];
const FEELINGS = [
  ["sad", "I am sorry you are sad. I hope you feel better soon."],
  ["angry", "I am sorry you feel angry. I hope you feel calmer soon."],
  ["mad", "I am sorry you feel mad. I hope you feel calmer soon."],
  ["tired", "I hope you can rest soon. I am here with you."],
  ["sleepy", "I hope you can rest soon. I am here with you."],
  ["scared", "I am sorry you feel scared. You are safe here with me."],
  ["happy", "I am glad you are happy. I like talking with you."],
  ["fine", "I am glad you are fine. I like talking with you."],
  ["good", "I am glad you are good. I like talking with you."],
  ["great", "I am glad you are great. I like talking with you."],
  ["okay", "I am glad you are okay. I like talking with you."],
  ["ok", "I am glad you are okay. I like talking with you."],
  ["well", "I am glad you are well. I like talking with you."],
];

function lastTurn(history, who) {
  return [...(history || [])].reverse().find((turn) => turn.who === who) || null;
}

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function cap(text) {
  const value = clean(text);
  return value ? value[0].toUpperCase() + value.slice(1) : "";
}

function likeOf(friend) {
  const voice = String(friend?.voice || "");
  const match = voice.match(/likes ([^.]+)/i);
  if (match) return match[1].replace(/, and /g, " and ").replace(/,/g, "");
  return "this island";
}

function askedAbout(question) {
  const q = clean(question).toLowerCase();
  if (/\bhow are you\b/.test(q)) return "feeling";
  if (/\bcolou?r\b/.test(q)) return "color";
  if (/\b(food|eat|hungry|snack)\b/.test(q)) return "food";
  if (/\b(swim|jump|hop|run|rain|sun|quiet|loud|stars?)\b/.test(q)) return "activity";
  return "";
}

function feelingReply(text) {
  const lower = text.toLowerCase();
  for (const [word, reply] of FEELINGS) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) return reply;
  }
  return "";
}

function colorReply(text) {
  const lower = text.toLowerCase();
  const color = COLORS.find((name) => new RegExp(`\\b${name}\\b`).test(lower));
  if (!color) return "";
  return `${cap(color)} is a nice color. Thank you for telling me.`;
}

function likeReply(text) {
  const match = clean(text).match(/\bi (?:like|love) ([a-z0-9][a-z0-9\s'-]{0,40})/i);
  if (!match) return "";
  const thing = match[1].replace(/[.!?]+$/, "").trim();
  if (!thing) return "";
  return `${cap(thing)} sounds nice. Thank you for telling me.`;
}

function questionReply(friend, text) {
  const lower = text.toLowerCase();
  if (/\b(what is your name|what's your name|who are you)\b/.test(lower)) {
    return `My name is ${friend.name}. I am happy to meet you.`;
  }
  if (/\bhow are you\b/.test(lower)) {
    return "I am happy, thank you. I like talking with you.";
  }
  if (/\b(what do you like|what is your favorite|what's your favorite)\b/.test(lower)) {
    return `I like ${likeOf(friend)}. What do you like?`;
  }
  if (/\?$/.test(text) || /^(what|who|where|when|why|how|do you|can you|are you)\b/i.test(text)) {
    return `I am ${friend.name}. I like ${likeOf(friend)}. What do you like?`;
  }
  return "";
}

function unclear(text) {
  const letters = text.replace(/[^a-z]/gi, "");
  if (!letters) return true;
  if (letters.length >= 5 && !/[aeiou]/i.test(letters)) return true;
  if (/^(asdf|qwer|zxcv|hjkl)/i.test(letters)) return true;
  return false;
}

export function saidGoodbye(text) {
  return GOODBYE.test(clean(text));
}

export function saidRude(text) {
  return RUDE.test(clean(text));
}

/**
 * A short, kind backup reply in simple English.
 * `history` is [{ who: "you"|"npc", text }].
 */
export function backupReply(friend, history) {
  const name = friend?.name || "Friend";
  const you = lastTurn(history, "you");
  const npc = lastTurn(history, "npc");
  const text = clean(you?.text);
  const asked = askedAbout(npc?.text);

  if (!text) return friend?.hello || `Hello! I am ${name}. How are you?`;
  if (saidGoodbye(text)) return `Bye! Come talk to ${name} again.`;
  if (saidRude(text)) return "Please use kind words. I want to be your friend.";

  const askedBack = questionReply(friend, text);
  if (askedBack) return askedBack;

  const liked = likeReply(text);
  if (liked) return liked;

  if (asked === "feeling" || /\bi am\b|\bi'm\b|\bi feel\b/i.test(text)) {
    const feeling = feelingReply(text);
    if (feeling) return feeling;
  }
  if (asked === "color" || colorReply(text)) {
    const color = colorReply(text);
    if (color) return color;
  }
  if (asked === "food") {
    return `${cap(text.replace(/[.!?]+$/, ""))} sounds nice. Thank you for telling me.`;
  }
  if (asked === "activity") {
    if (/^(yes|yeah|yep|no|nope)\b/i.test(text)) {
      return /^(no|nope)\b/i.test(text)
        ? "That is okay. Thank you for telling me."
        : "That is nice. Thank you for telling me.";
    }
    return "Thank you for telling me. I like talking with you.";
  }

  if (/^(hi|hello|hey)\b/i.test(text)) {
    return `Hello! I am ${name}. I am happy to talk with you.`;
  }
  if (unclear(text)) return "I did not understand. Can you say that again, please?";

  const feeling = feelingReply(text);
  if (feeling) return feeling;

  return "Thank you for telling me. I like talking with you.";
}
