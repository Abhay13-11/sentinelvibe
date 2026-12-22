import { z } from 'zod';

// Strict schema matching PRD 15.4. `.strict()` prevents AI from injecting evidence/severity overrides.
export const aiOutputSchema = z
  .object({
    summary: z.string().trim().min(5).max(500),
    technical_explanation: z.string().trim().min(10).max(3000),
    potential_impact: z.string().trim().min(10).max(2000),
    remediation: z.array(z.string().trim().min(3).max(500)).min(1).max(10),
    fix_prompt: z.string().trim().min(10).max(3000),
  })
  .strict();

export function parseAndValidateAiOutput(rawText) {
  let cleaned = String(rawText || '').trim();
  // Strip optional markdown code fences if model wraps JSON
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  let parsedJson;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new Error('AI_INVALID_JSON');
  }

  const result = aiOutputSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error('AI_SCHEMA_VALIDATION_FAILED');
  }
  return result.data;
}
