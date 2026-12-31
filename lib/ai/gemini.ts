/**
 * lib/ai/gemini.ts
 * Client partagé pour l'API Google Gemini
 */

export type CallGeminiOptions = {
  maxOutputTokens?: number;
  timeoutMs?: number;
  preferFastModel?: boolean;
  extraImages?: Array<{ label: string; dataUrl: string }>;
};

export type GeminiErrorCode =
  | "MISSING_KEY"
  | "RATE_LIMIT"
  | "OVERLOADED"
  | "MODEL_NOT_FOUND"
  | "AUTH_ERROR"
  | "TIMEOUT"
  | "MAX_TOKENS"
  | "EMPTY_RESPONSE"
  | "API_ERROR";

export type CallGeminiResult = {
  text: string | null;
  errorCode?: GeminiErrorCode;
  status?: number;
  errorDetail?: string;
};

type GeminiPart = {
  text?: string;
  thought?: boolean;
};

type GeminiPayloadResponse = {
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: GeminiPart[];
    };
  }>;
};

const DEFAULT_MODEL = "gemini-3.8-flash";
const FAST_MODEL = "gemini-3.5-flash-lite";

export async function callGeminiDetailed(
  prompt: string,
  imageBase64?: string,
  retries = 3,
  options?: CallGeminiOptions
): Promise<CallGeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY manquante");
    return { text: null, errorCode: "MISSING_KEY" };
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const baseOrder = options?.preferFastModel
    ? [FAST_MODEL, DEFAULT_MODEL]
    : [DEFAULT_MODEL, FAST_MODEL];
  const modelsToTry = configuredModel
    ? Array.from(new Set([configuredModel, ...baseOrder]))
    : baseOrder;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parts: any[] = [{ text: prompt }];

  const pushImagePart = (dataUrl: string) => {
    const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
    const mimeType = mimeMatch?.[1] || "image/jpeg";
    const base64Data = dataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: base64Data,
      },
    });
  };

  if (imageBase64) {
    if (options?.extraImages?.length) {
      parts.push({ text: "[IMAGE 0 — JOUET SCANNÉ PAR L'UTILISATEUR]" });
    }
    pushImagePart(imageBase64);
  }

  for (const extra of options?.extraImages ?? []) {
    if (!extra.dataUrl) continue;
    parts.push({ text: extra.label });
    pushImagePart(extra.dataUrl);
  }

  const payload = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.2,
      response_mime_type: "application/json",
      ...(options?.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
    },
  };

  const timeoutMs = options?.timeoutMs ?? 30000;
  let lastResult: CallGeminiResult = { text: null, errorCode: "API_ERROR" };

  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          const errMsg = errBody?.error?.message || `HTTP ${res.status}`;
          console.error(
            `[Gemini API] Erreur (${model}, essai ${attempt + 1}/${retries}):`,
            res.status,
            errMsg
          );

          if (res.status === 404) {
            lastResult = {
              text: null,
              errorCode: "MODEL_NOT_FOUND",
              status: res.status,
              errorDetail: `${model}: ${errMsg}`,
            };
            break; // Essayer directement le modèle de secours
          }

          if (res.status === 401 || res.status === 403) {
            return {
              text: null,
              errorCode: "AUTH_ERROR",
              status: res.status,
              errorDetail: errMsg,
            };
          }

          lastResult = {
            text: null,
            errorCode:
              res.status === 429
                ? "RATE_LIMIT"
                : res.status === 503 || res.status >= 500
                ? "OVERLOADED"
                : "API_ERROR",
            status: res.status,
            errorDetail: errMsg,
          };

          if (res.status === 503 || res.status === 429 || res.status >= 500) {
            if (attempt < retries - 1) {
              await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
              continue;
            }
            break; // Passer au modèle de secours si disponible
          }

          return lastResult;
        }

        const data = (await res.json()) as GeminiPayloadResponse;
        const candidate = data.candidates?.[0];
        const responseParts = candidate?.content?.parts ?? [];
        const text =
          responseParts.find(
            (p) => !p.thought && typeof p.text === "string" && p.text.trim().length > 0
          )?.text ??
          responseParts.find(
            (p) => typeof p.text === "string" && p.text.trim().length > 0
          )?.text;

        if (!text) {
          console.error(
            `[Gemini API] Réponse vide (${model}, finishReason=${candidate?.finishReason ?? "unknown"})`,
            data
          );
          lastResult = {
            text: null,
            errorCode:
              candidate?.finishReason === "MAX_TOKENS"
                ? "MAX_TOKENS"
                : "EMPTY_RESPONSE",
            errorDetail: candidate?.finishReason,
          };
          break;
        }

        return { text };
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          console.error(
            `[Gemini API] Timeout dépassé (${timeoutMs}ms, ${model}, essai ${attempt + 1}/${retries})`
          );
          lastResult = { text: null, errorCode: "TIMEOUT" };
        } else {
          console.error(
            `[Gemini API] Exception (${model}, essai ${attempt + 1}/${retries}):`,
            err
          );
          lastResult = {
            text: null,
            errorCode: "API_ERROR",
            errorDetail: err instanceof Error ? err.message : undefined,
          };
        }

        if (attempt < retries - 1) {
          await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
          continue;
        }
      }
    }
  }

  return lastResult;
}

export async function callGemini(
  prompt: string,
  imageBase64?: string,
  retries = 3,
  options?: CallGeminiOptions
): Promise<string | null> {
  const result = await callGeminiDetailed(prompt, imageBase64, retries, options);
  return result.text;
}

/**
 * Extrait et parse un JSON depuis une chaîne (même si encadré par ```json)
 */
export function parseGeminiJSON<T>(raw: string): T | null {
  try {
    // Supprimer les potentiels blocs markdown
    let cleaned = raw.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json/, "").replace(/```$/, "").trim();
    } else if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```/, "").replace(/```$/, "").trim();
    }
    return JSON.parse(cleaned) as T;
  } catch (err) {
    console.error("[Gemini API] Erreur de parsing JSON:", err, "Raw text:", raw);
    return null;
  }
}
