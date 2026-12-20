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
const NOT_A_NAME = new Set([
  "happy", "sad", "fine", "good", "great", "okay", "ok", "well", "tired", "sleepy",
  "angry", "mad", "scared", "hungry", "here", "sorry", "ready", "sick", "hot", "cold",
]);
const HOMES = {
  cat: "I live on this cozy island. I like a quiet place to nap.",
  dog: "I live on this island. I like to walk here with friends.",
  bunny: "I live on this island, near the soft grass.",
  panda: "I live on this island. I like to sit here and eat bamboo.",
  frog: "I live by the pond on this island.",
  penguin: "I live on this island. I like the cool air here.",
  unicorn: "I live on this island, with stars and rainbows.",
  fox: "I live on this island. I like the forest here.",
};
const UNCOUNTABLE = new Set(["rice", "bread", "milk", "water", "fish", "fruit", "food", "corn", "soup", "tea"]);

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
  if (match) return match[1].trim();
  return "this cozy island";
}

function homeOf(friend) {
  const key = friend?.id || String(friend?.name || "").toLowerCase();
  return HOMES[key] || `I live on this island. I am ${friend?.name || "your friend"}.`;
}

function askedAbout(question) {
  const q = clean(question).toLowerCase();
  if (/\bhow are you\b/.test(q)) return "feeling";
  if (/\bare you (happy|sad|okay|ok|fine|tired)\b/.test(q)) return "feeling";
  if (/\bcolou?r\b/.test(q)) return "color";
  if (/\b(food|eat|hungry|snack)\b/.test(q)) return "food";
  if (/\b(swim|jump|hop|run|rain|sun|quiet|loud|stars?)\b/.test(q)) return "activity";
  if (/\?/.test(q)) return "question";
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

function isPluralThing(phrase) {
  const words = clean(phrase).toLowerCase().split(/\s+/).filter(Boolean);
  const last = (words[words.length - 1] || "").replace(/[^a-z]/g, "");
  if (!last || UNCOUNTABLE.has(last)) return false;
  if (last.endsWith("s") && !last.endsWith("ss") && last !== "yes") return true;
  return false;
}

function soundsNice(thing) {
  const item = clean(thing).replace(/[.!?]+$/, "");
  if (!item) return "";
  const verb = isPluralThing(item) ? "sound" : "sounds";
  return `${cap(item)} ${verb} nice. Thank you for telling me.`;
}

function likeReply(text) {
  const match = clean(text).match(/\bi (?:like|love) ([a-z0-9][a-z0-9\s'-]{0,40})/i);
  if (!match) return "";
  return soundsNice(match[1]);
}

function nameReply(friend, text) {
  const named = clean(text).match(/\b(?:my name is|i am|i'm)\s+([A-Za-z][A-Za-z'-]{1,20})\b/i);
  if (!named) return "";
  const person = named[1];
  if (NOT_A_NAME.has(person.toLowerCase())) return "";
  if (/^\d+$/.test(person)) return "";
  if (!/^[A-Z]/.test(person) && !/\bmy name is\b/i.test(text)) return "";
  const pretty = cap(person.toLowerCase());
  return `Hello, ${pretty}! I am ${friend.name}. I am happy to meet you.`;
}

function ageReply(text) {
  const match = clean(text).match(/\b(?:i am|i'm)\s+(\d{1,2})(?:\s+years?\s+old)?\b/i)
    || clean(text).match(/\b(\d{1,2})\s+years?\s+old\b/i);
  if (!match) return "";
  return `You are ${match[1]}. Thank you for telling me. I am happy to talk with you.`;
}

function haveReply(text) {
  const match = clean(text).match(/\bi have (?:a |an |the )?([a-z][a-z\s'-]{0,40})/i);
  if (!match) return "";
  const thing = match[1].replace(/[.!?]+$/, "").trim();
  if (!thing) return "";
  if (/\b(dog|cat|bunny|rabbit|panda|frog|fish|bird|pet)\b/i.test(thing)) {
    return `You have ${/^[aeiou]/i.test(thing) ? "an" : "a"} ${thing}. That is a nice friend.`;
  }
  return `You have ${thing}. Thank you for telling me.`;
}

function weatherReply(text) {
  const lower = text.toLowerCase();
  if (/\b(rain|raining|rainy)\b/.test(lower)) return "It is raining. Rain can feel cool. Do you like rain?";
  if (/\b(sun|sunny)\b/.test(lower)) return "It is sunny. I like a sunny day. Do you like the sun?";
  if (/\b(snow|snowing|snowy)\b/.test(lower)) return "It is snowing. Snow is cold and white. Do you like snow?";
  if (/\b(cloud|cloudy)\b/.test(lower)) return "It is cloudy today. Thank you for telling me about the sky.";
  if (/\b(wind|windy)\b/.test(lower)) return "It is windy. The trees can move in the wind.";
  if (/\b(hot)\b/.test(lower) && /\b(weather|day|it is|it's)\b/.test(lower)) return "It is hot today. A drink of water can help.";
  if (/\b(cold)\b/.test(lower) && /\b(weather|day|it is|it's)\b/.test(lower)) return "It is cold today. I hope you feel warm.";
  return "";
}

function yesNoReply(asked, question, text) {
  if (!/^(yes|yeah|yep|no|nope|nah)\b/i.test(text)) return "";
  const no = /^(no|nope|nah)\b/i.test(text);
  if (asked === "feeling" || /\bhow are you\b|\bare you\b/i.test(question)) {
    return no
      ? "Okay. You can tell me how you feel. Are you happy or sad?"
      : "I am glad. Thank you for telling me how you feel.";
  }
  if (asked === "activity") {
    return no ? "That is okay. Thank you for telling me." : "That is nice. Thank you for telling me.";
  }
  return no ? "Okay. Thank you for telling me." : "Yes is a good answer. Thank you for telling me.";
}

function questionReply(friend, text) {
  const lower = text.toLowerCase();
  if (/\b(what is your name|what's your name|who are you)\b/.test(lower)) {
    return `My name is ${friend.name}. I am happy to meet you.`;
  }
  if (/\b(where do you live|where is your home|where are you from|where do you stay)\b/.test(lower)) {
    return homeOf(friend);
  }
  if (/\bhow are you\b/.test(lower)) {
    return "I am happy, thank you. I like talking with you.";
  }
  if (/\bhow old are you\b/.test(lower)) {
    return `I am a little animal on this island. I am ${friend.name}.`;
  }
  if (/\b(what do you like to eat|what food do you like|what is your favorite food)\b/.test(lower)) {
    return `I like ${likeOf(friend)}. What food do you like?`;
  }
  if (/\b(what do you like|what is your favorite|what's your favorite)\b/.test(lower)) {
    return `I like ${likeOf(friend)}. What do you like?`;
  }
  if (/\bwhere\b/.test(lower)) return homeOf(friend);
  if (/\?$/.test(text) || /^(what|who|where|when|why|how|do you|can you|are you)\b/i.test(text)) {
    return `I am ${friend.name}. I live on this island. What do you want to know?`;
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

function leftoverReply(text) {
  const snippet = clean(text).replace(/[.!?]+$/, "").slice(0, 70);
  if (!snippet) return "I am listening. Please tell me more.";
  return `I heard you. You said, "${snippet}." Thank you for telling me.`;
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
  const question = clean(npc?.text);
  const asked = askedAbout(question);

  if (!text) return friend?.hello || `Hello! I am ${name}. How are you?`;
  if (saidGoodbye(text)) return `Bye! Come talk to ${name} again.`;
  if (saidRude(text)) return "Please use kind words. I want to be your friend.";

  const askedBack = questionReply(friend, text);
  if (askedBack) return askedBack;

  const named = nameReply(friend, text);
  if (named) return named;

  const age = ageReply(text);
  if (age) return age;

  const liked = likeReply(text);
  if (liked) return liked;

  const owned = haveReply(text);
  if (owned) return owned;

  const weather = weatherReply(text);
  if (weather) return weather;

  const yesNo = yesNoReply(asked, question, text);
  if (yesNo) return yesNo;

  if (asked === "feeling" || /\bi am\b|\bi'm\b|\bi feel\b/i.test(text)) {
    const feeling = feelingReply(text);
    if (feeling) return feeling;
  }
  if (asked === "color" || colorReply(text)) {
    const color = colorReply(text);
    if (color) return color;
  }
  if (asked === "food") {
    const food = text.replace(/^(i like|i love)\s+/i, "");
    return soundsNice(food) || leftoverReply(text);
  }
  if (asked === "activity") return leftoverReply(text);

  if (/^(hi|hello|hey)\b/i.test(text)) {
    return `Hello! I am ${name}. I am happy to talk with you.`;
  }
  if (unclear(text)) return "I did not understand. Can you say that again, please?";

  const feeling = feelingReply(text);
  if (feeling) return feeling;

  return leftoverReply(text);
}
