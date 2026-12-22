import { AIProvider } from './aiProvider.js';
import { buildSanitizedFindingPayload } from './promptBuilder.js';
import { parseAndValidateAiOutput } from './outputSchema.js';

export class GeminiProvider extends AIProvider {
  constructor({ config = {}, fetchImpl = globalThis.fetch, logger } = {}) {
    super();
    this._apiKey = config.GEMINI_API_KEY || '';
    this._model = config.GEMINI_MODEL || 'gemini-3.8-flash';
    this._timeoutMs = config.GEMINI_TIMEOUT_MS || 20_000;
    this._maxRetries = config.GEMINI_MAX_RETRIES ?? 2;
    this._retryBaseDelayMs = config.GEMINI_RETRY_DELAY_MS ?? 500;
    this._baseUrl = config.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
    this._fetch = fetchImpl;
    this._logger = logger;
  }

  get name() {
    return 'gemini';
  }

  get model() {
    return this._model;
  }

  isConfigured() {
    return Boolean(this._apiKey && this._apiKey.trim().length > 0);
  }

  async analyzeFinding(finding) {
    if (!this.isConfigured()) {
      const err = new Error('Gemini API key is not configured.');
      err.code = 'AI_NOT_CONFIGURED';
      throw err;
    }

    const { systemInstruction, userPrompt } = buildSanitizedFindingPayload(finding);
    // API key is sent in header (NOT URL query string) so it cannot leak into logs or proxies
    const endpoint = `${this._baseUrl}/models/${encodeURIComponent(this._model)}:generateContent`;

    const requestBody = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        maxOutputTokens: 1200,
      },
    };

    let lastError = null;
    for (let attempt = 0; attempt <= this._maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this._timeoutMs);

      try {
        const res = await this._fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this._apiKey,
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });

        if (res.status === 429 || res.status >= 500) {
          const code = res.status === 429 ? 'AI_RATE_LIMITED' : 'AI_PROVIDER_ERROR';
          lastError = Object.assign(new Error(code), { code, status: res.status });
          if (attempt < this._maxRetries) {
            const delay = this._retryBaseDelayMs * 2 ** attempt;
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }
          throw lastError;
        }

        if (!res.ok) {
          throw Object.assign(new Error('AI_REQUEST_REJECTED'), { code: 'AI_REQUEST_REJECTED', status: res.status });
        }

        const data = await res.json();
        const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!candidateText) {
          throw Object.assign(new Error('AI_EMPTY_RESPONSE'), { code: 'AI_EMPTY_RESPONSE' });
        }

        return parseAndValidateAiOutput(candidateText);
      } catch (err) {
        if (err.name === 'AbortError') {
          lastError = Object.assign(new Error('AI_TIMEOUT'), { code: 'AI_TIMEOUT' });
        } else {
          lastError = err;
        }
        const retryable = ['AI_RATE_LIMITED', 'AI_PROVIDER_ERROR', 'AI_TIMEOUT'].includes(lastError.code);
        if (!retryable || attempt >= this._maxRetries) {
          this._logger?.warn({ code: lastError.code || lastError.message, attempt }, 'Gemini analysis failed');
          throw lastError;
        }
        const delay = this._retryBaseDelayMs * 2 ** attempt;
        await new Promise((r) => setTimeout(r, delay));
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError || new Error('AI_FAILED');
  }
}

export function createGeminiProvider(options) {
  return new GeminiProvider(options);
}
