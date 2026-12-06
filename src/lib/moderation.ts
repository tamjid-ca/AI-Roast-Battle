import { AppError } from "@/lib/api-response";

const BLOCKED_SAFETY_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(?:kill\s+(?:your|my)self|kys|commit\s+suicide|end\s+my\s+life|hang\s+(?:your|my)self|cut\s+(?:your|my)self|hurt\s+(?:your|my)self)\b/i,
    reason: "Self-harm content is not permitted",
  },
  {
    pattern: /\b(?:i\s+will\s+(?:kill|shoot|stab|murder)\s+you|shoot\s+up\s+a\s+(?:school|crowd)|bomb\s+threat)\b/i,
    reason: "Threats of real-world violence are not permitted",
  },
  {
    pattern: /\b(?:csam|child\s+porn|underage\s+sex|minor\s+nude)\b/i,
    reason: "Sexual content involving minors is strictly prohibited",
  },
  {
    pattern: /\b(?:nigg(?:er|a)s?|fagg?ots?|kikes?|spics?|chinks?|trann(?:y|ies)|retards?)\b/i,
    reason: "Hate speech and slurs are not permitted",
  },
  {
    pattern: /\b\d{3}-\d{2}-\d{4}\b/,
    reason: "Sensitive personal identifiers (SSN) are not permitted",
  },
];

/** Normalize whitespace and strip control characters from user-provided text. */
export function sanitizeUserText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Check text against hard safety rules; throws 400 if blocked. */
export function assertSafeText(
  text: string,
  source: "user_input" | "ai_output"
): string {
  const normalized = sanitizeUserText(text);
  for (const rule of BLOCKED_SAFETY_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      if (source === "user_input") {
        throw new AppError("CONTENT_POLICY_VIOLATION", rule.reason, 400);
      }
      throw new AppError(
        "AI_MODERATION_FILTERED",
        "Generated response tripped safety filters. Please try again.",
        422
      );
    }
  }
  return normalized;
}
