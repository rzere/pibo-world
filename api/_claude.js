/**
 * Shared Claude call for the /api functions. Files starting with "_" are not
 * routes. Returns the parsed JSON object from the reply, or throws.
 */
const API = "https://api.anthropic.com/v1";
let modelPromise = null;

function headers(key) {
  return { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" };
}

export function hasKey() {
  return !!process.env.ANTHROPIC_API_KEY;
}

function pickModel(key) {
  if (process.env.ANTHROPIC_MODEL) return Promise.resolve(process.env.ANTHROPIC_MODEL);
  modelPromise ||= fetch(`${API}/models?limit=50`, { headers: headers(key) })
    .then((r) => (r.ok ? r.json() : { data: [] }))
    .then(({ data = [] }) => {
      const ids = data.map((m) => m.id);
      return ids.find((id) => id.includes("haiku")) || ids.find((id) => id.includes("sonnet")) || ids[0] || "claude-3-5-haiku-latest";
    })
    .catch(() => "claude-3-5-haiku-latest");
  return modelPromise;
}

/** Visible answer text only. Thinking blocks are not part of the reply. */
export function textFromContent(content) {
  return (Array.isArray(content) ? content : [])
    .filter((block) => !block?.type || block.type === "text")
    .map((block) => block?.text || "")
    .join("");
}

export function parseJsonObject(text) {
  const raw = String(text || "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  return safeJson(raw.slice(start, end + 1));
}

/**
 * Pull a JSON string value even when the model stopped mid-object.
 * Returns "" when the key is missing.
 */
export function extractJsonString(text, key) {
  const raw = String(text || "");
  const marker = new RegExp(`"${key}"\\s*:\\s*"`);
  const match = marker.exec(raw);
  if (!match) return "";
  let i = match.index + match[0].length;
  let out = "";
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === "\\") {
      const next = raw[i + 1];
      if (next == null) break;
      out += next === "n" || next === "t" ? " " : next;
      i += 2;
      continue;
    }
    if (ch === '"') break;
    out += ch;
    i += 1;
  }
  return out.replace(/\s+/g, " ").trim();
}

export async function askClaudeJSON(prompt, {
  maxTokens = 1500,
  timeoutMs = 20000,
  thinking,
  effort,
  recover,
} = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("no key");
  const model = await pickModel(key);
  const body = { model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] };
  if (thinking) body.thinking = { type: thinking };
  if (effort) body.output_config = { effort };
  const r = await fetch(`${API}/messages`, {
    method: "POST",
    headers: headers(key),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  const text = textFromContent(data.content);
  const json = parseJsonObject(text) || (typeof recover === "function" ? recover(text) : null);
  if (!json) throw new Error(`no json from ${model} (${data.stop_reason}): ${text.slice(0, 160)}`);
  return { json, model, text, stopReason: data.stop_reason };
}

export function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function readBody(req) {
  return typeof req.body === "string" ? safeJson(req.body) || {} : req.body || {};
}
