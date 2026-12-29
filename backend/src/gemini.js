/* Shared Google Gemini client for server-side text generation.
 * The API key never leaves the backend.
 */

const GEMINI_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

// Gemini 3.x Flash can hang when thinking is disabled, and the larger Flash
// tiers often return 503 under load. Flash-Lite responds reliably for these
// short text-generation tasks, so it is the default and the fallback.
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const MAX_ATTEMPT_MS = 12000;
const MAX_PASSES = 2;
const RETRY_DELAY_MS = 2000;

/* Statuses worth a second pass: Google overload (429/503), upstream errors,
 * timeouts, and empty responses are usually transient on the free tier.
 */
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);

/* Local Ollama fallback: when Gemini is saturated, a locally hosted model
 * can still answer. Disabled unless OLLAMA_FALLBACK=1 (or "true") so
 * production without Ollama is unaffected.
 */
const OLLAMA_FALLBACK_ENABLED = ["1", "true"].includes(
  String(process.env.OLLAMA_FALLBACK || "").toLowerCase()
);
const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2:1b";

async function generateOllamaText({ system, prompt, maxOutputTokens, timeoutMs }) {
  const remaining = Math.max(timeoutMs, 5000);

  const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      system,
      prompt,
      stream: false,
      options: { num_predict: maxOutputTokens, temperature: 0.6 }
    }),
    signal: AbortSignal.timeout(Math.min(remaining, 120000))
  });

  if (!response.ok) {
    throw new GeminiError(`Local model returned ${response.status}.`, 502);
  }

  const data = await response.json();
  const text = typeof data?.response === "string" ? data.response.trim() : "";

  if (!text) {
    throw new GeminiError("The local model returned an empty response.", 502);
  }

  return { text, model: `ollama:${OLLAMA_MODEL}` };
} // end generateOllamaText

export class GeminiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  } // end constructor
} // end GeminiError

export function geminiModel() {
  return process.env.GEMINI_MODEL || DEFAULT_MODEL;
} // end geminiModel

function modelsToTry() {
  const primary = geminiModel();
  return [primary, ...FALLBACK_MODELS.filter((model) => model !== primary)];
} // end modelsToTry

function partsText(data) {
  if (!Array.isArray(data?.candidates?.[0]?.content?.parts)) return "";

  return data.candidates[0].content.parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("");
} // end partsText

function requestError(error) {
  if (error?.name === "TimeoutError") {
    return new GeminiError("The AI service timed out. Try again.", 504);
  } // end if timeout

  return new GeminiError("Could not reach the AI service.", 502);
} // end requestError

/* Groq fallback: OpenAI-compatible endpoint used only when Gemini fails
 * or is not configured. Model list comes from GROQ_MODEL (comma-separated)
 * so it can be tuned without a deploy.
 */
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS = String(process.env.GROQ_MODEL || "llama-3.3-70b-versatile")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);

async function generateGroqText({
  system,
  prompt,
  maxOutputTokens,
  temperature,
  timeoutMs
}) {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new GeminiError("Groq fallback is not configured.", 503);
  } // end if no key

  let lastError = null;

  for (const model of GROQ_MODELS) {
    try {
      const response = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ],
          max_tokens: maxOutputTokens,
          temperature
        }),
        signal: AbortSignal.timeout(Math.min(timeoutMs, 30000))
      });

      if (!response.ok) {
        throw new GeminiError(
          `Groq returned ${response.status}.`,
          response.status >= 500 ? 502 : response.status
        );
      } // end if not ok

      let data;

      try {
        data = await response.json();
      } catch {
        throw new GeminiError("Groq returned an invalid response.", 502);
      } // end try/catch

      const text = String(data?.choices?.[0]?.message?.content || "").trim();

      if (!text) {
        throw new GeminiError("Groq returned an empty response.", 502);
      } // end if empty

      return { text, model: `groq:${model}` };
    } catch (error) {
      lastError = error instanceof GeminiError ? error : requestError(error);
    } // end try/catch
  } // end for model

  throw lastError ?? new GeminiError("Groq could not complete the request.", 502);
} // end generateGroqText

export async function generateGeminiText({
  system,
  prompt,
  maxOutputTokens = 1600,
  temperature = 0.55,
  timeoutMs = 30000
}) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey && !process.env.GROQ_API_KEY) {
    throw new GeminiError(
      "AI generation is not configured. Add GEMINI_API_KEY to the backend environment.",
      503
    );
  } // end if no keys

  let lastError = null;

  if (apiKey) {
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    if (pass > 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }

    const deadline = Date.now() + timeoutMs;

    for (const model of modelsToTry()) {
    const remaining = deadline - Date.now();

    if (remaining < 2000) break;

    const url = `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }]
          },
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature,
            maxOutputTokens,
            topP: 0.9
          }
        }),
        signal: AbortSignal.timeout(Math.min(remaining, MAX_ATTEMPT_MS))
      });

      if (!response.ok) {
        const busy = response.status === 429 || response.status === 503;

        throw new GeminiError(
          busy
            ? "The AI service is busy. Try again in a minute."
            : "The AI service could not complete the request.",
          busy ? response.status : 502
        );
      } // end if not ok

      let data;

      try {
        data = await response.json();
      } catch {
        throw new GeminiError("The AI service returned an invalid response.", 502);
      } // end try/catch

      if (data?.promptFeedback?.blockReason) {
        throw new GeminiError(
          "The request was blocked. Remove sensitive details and try again.",
          422
        );
      } // end if blocked

      const text = partsText(data).trim();

      if (!text) {
        throw new GeminiError("The AI service returned an empty response.", 502);
      } // end if empty

      return { text, model };
    } catch (error) {
      const failure = error instanceof GeminiError ? error : requestError(error);

      // Authentication and safety blocks will not improve on another model.
      if ([401, 403, 422].includes(failure.status)) throw failure;

      lastError = failure;
    } // end try/catch
    } // end for model

    // Second pass only helps transient failures; auth and safety blocks
    // already threw above.
    if (!TRANSIENT_STATUSES.has(lastError?.status)) break;
  } // end for pass
  } // end if apiKey

  let failure =
    lastError ??
    new GeminiError("The AI service could not complete the request.", 502);

  // Groq is the cloud fallback when Gemini fails or is not configured.
  if (process.env.GROQ_API_KEY) {
    try {
      return await generateGroqText({
        system,
        prompt,
        maxOutputTokens,
        temperature,
        timeoutMs
      });
    } catch (error) {
      failure = error instanceof GeminiError ? error : requestError(error);
    }
  }

  if (OLLAMA_FALLBACK_ENABLED) {
    try {
      return await generateOllamaText({
        system,
        prompt,
        maxOutputTokens,
        timeoutMs: Math.max(timeoutMs, 60000)
      });
    } catch {
      // Local model unavailable or failed — surface the original error.
    }
  }

  throw failure;
} // end generateGeminiText
