/**
 * Build review prompts and parse replies.
 * Keep this file as the place to customize behavior/prompts so the bot reflects your voice.
 */

const MAX_CHUNK_SIZE = 3000; // approx tokens -> adjust if you hit token errors

export function chunkPatch(patch) {
  // patch is the unified diff text from GitHub (patch field)
  if (!patch) return [];
  const lines = patch.split("\n");
  const chunks = [];
  let current = [];
  let count = 0;
  for (const line of lines) {
    current.push(line);
    count += line.length;
    if (count > MAX_CHUNK_SIZE) {
      chunks.push(current.join("\n"));
      current = [];
      count = 0;
    }
  }
  if (current.length) chunks.push(current.join("\n"));
  return chunks;
}

export function buildMessagesForChunk(filename, chunk, context = {}) {
  const system = {
    role: "system",
    content:
      "You are an expert senior software engineer and code reviewer. Provide concise, actionable feedback. For each suggestion include: (1) short explanation, (2) suggested change (code snippet or description), (3) severity (low/medium/high), and (4) a one-line summary."
  };

  const user = {
    role: "user",
    content: `Review the following diff for file ${filename}. Provide inline comments where needed and one summary at top.\n\nPatch:\n\`\`\`\n${chunk}\n\`\`\`\n\nPlease return JSON with keys: summary, suggestions (array of {line_start, line_end, message, severity, suggestion}), overall_assessment. Keep outputs short.`
  };

  return [system, user];
}

/**
 * Parse model output - naive JSON parsing.
 */
export function tryParseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    // Try to extract JSON substring
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return { raw: text };
      }
    }
    return { raw: text };
  }
}
