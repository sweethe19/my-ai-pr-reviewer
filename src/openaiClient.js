import OpenAI from "openai";

export function createOpenAI(apiKey) {
  if (!apiKey) throw new Error("OPENAI_API_KEY required");
  return new OpenAI({ apiKey });
}

/**
 * Ask OpenAI to review code chunk
 * We keep the prompt clear and deterministic (temperature 0.0) for predictable results.
 */
export async function reviewWithOpenAI(openai, messages, model = "gpt-4o") {
  // Use the Responses API style (official SDK varies by version). This wrapper tries to be compatible.
  const response = await openai.chat.completions.create
    ? await openai.chat.completions.create({
        model,
        messages,
        temperature: 0.0
      })
    : await openai.responses.create({
        model,
        messages,
      });

  // Normalize: older SDK returns .choices[0].message.content; new returns output_text / output[0]
  if (response?.choices?.[0]?.message?.content) {
    return response.choices[0].message.content;
  }
  if (response?.output_text) return response.output_text;
  if (response?.output?.[0]?.content?.[0]?.text) {
    return response.output[0].content[0].text;
  }
  // Fallback - stringify
  return JSON.stringify(response).slice(0, 4000);
}
