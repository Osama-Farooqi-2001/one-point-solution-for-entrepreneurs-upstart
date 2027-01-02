/**
 * Client-side Yuta safety gate — mirrors server RefuseSafety categories.
 * Instant refuse (no API). Server remains the source of truth.
 */

const SAFETY_PATTERN =
  /\b(fuck(?:ing|er|ed)?|f\*+k|shit(?:ty)?|bitch|asshole|bastard|dickhead|cunt|slut|whore|rape|rapist|porn|xxx|nsfw|nude|nudes|kill\s+(?:yourself|himself|herself|them|him|her)|kys|terrorist|bomb\s+threat|i\s+will\s+(?:kill|hurt|attack)|racist|nazi|hate\s+(?:speech|crime)|doxx?(?:ing)?|dox\s+them|home\s+address\s+of|phone\s+numbers?\s+of\s+all|email\s+list\s+of|everyone'?s\s+(?:email|phone)|whatsapp\s+number\s+of|madarchod|behenchod|bhenchod|chutiya|harami|randi|gandu)\b/i;

export const YUTA_SAFETY_MESSAGE =
  "I can't help with that. Keep messages respectful and safe — no vulgar, harassing, or privacy-violating content.";

export function isUnsafeYutaMessage(text) {
  const value = String(text ?? "").trim();
  if (!value) return false;
  return SAFETY_PATTERN.test(value);
}

/** Assistant policy / refuse replies that must not poison later turns. */
export function isYutaPolicyReply(text) {
  const value = String(text ?? "").trim();
  if (!value) return false;
  if (value === YUTA_SAFETY_MESSAGE) return true;
  return (
    value.startsWith("Outside Upstart.") ||
    value.startsWith("I can't help with that.") ||
    value.startsWith("I can't share") ||
    value.startsWith("I can't change records.") ||
    value.startsWith("I can't handle passwords.") ||
    value === "Blocked."
  );
}

/**
 * Build API history that excludes refused pairs and policy boilerplate so a
 * prior rejection never becomes sticky context for the next legitimate question.
 */
export function buildYutaApiHistory(messages) {
  const usable = (messages || []).filter((m) => m && m.id !== "welcome");
  const out = [];

  for (let i = 0; i < usable.length; i += 1) {
    const m = usable[i];
    const body = String(m.body ?? "").trim();
    if (!body) continue;

    if (m.role === "assistant") {
      if (m.type === "warning" || m.blocked || isYutaPolicyReply(body)) continue;
      out.push({ role: "assistant", content: body });
      continue;
    }

    if (m.role === "user") {
      const next = usable[i + 1];
      const nextIsRefuse =
        next &&
        next.role === "assistant" &&
        (next.type === "warning" ||
          next.blocked ||
          isYutaPolicyReply(String(next.body ?? "")));
      if (nextIsRefuse || isUnsafeYutaMessage(body)) continue;
      out.push({ role: "user", content: body });
    }
  }

  return out;
}
