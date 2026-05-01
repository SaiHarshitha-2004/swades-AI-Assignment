import Groq from 'groq-sdk';
import { clinicalExtractionSchema } from '@test-evals/shared';
import crypto from 'crypto';

export interface ExtractorConfig {
  apiKey: string;
  strategy: 'zero_shot' | 'few_shot' | 'cot';
  model?: string;
}

export interface ExtractionResult {
  data: any;
  raw: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheRead: number;
    cacheWrite: number;
  };
  attempts: number;
  trace: any[];
  schemaValid: boolean;
  promptHash: string;
}

const SYSTEM_PROMPTS = {
  zero_shot: "You are an expert clinical extractor. Extract the requested fields from the transcript into the precise JSON schema provided.",
  few_shot: "You are an expert clinical extractor. Extract the fields into JSON.\nExample:\nTranscript: Patient complains of headache.\nOutput: {\"chief_complaint\": \"headache\", ...}",
  cot: "You are an expert clinical extractor. Before outputting the JSON, think step by step about each field. Then provide the final JSON using the schema."
};

function getPromptHash(systemPrompt: string, transcript: string): string {
  return crypto.createHash('sha256').update(systemPrompt + transcript).digest('hex');
}

export class ClinicalExtractor {
  private groq: Groq;
  private strategy: string;
  private model: string;

  constructor(config: ExtractorConfig) {
    this.groq = new Groq({ apiKey: config.apiKey });
    this.strategy = config.strategy;
    this.model = config.model || 'llama-3.3-70b-versatile';
  }

  async extract(transcript: string): Promise<ExtractionResult> {
    const systemPrompt = SYSTEM_PROMPTS[this.strategy as keyof typeof SYSTEM_PROMPTS];
    const promptHash = getPromptHash(systemPrompt, transcript);

    let trace = [];
    let attempts = 0;
    let maxAttempts = 3;
    let schemaValid = false;
    let finalData = null;
    let rawOutput = '';

    const extractionSchema = {
      type: "object",
      properties: {
        chief_complaint: { type: "string" },
        vitals: {
          type: "object",
          properties: {
            bp: { type: ["string", "null"] },
            hr: { type: ["number", "null"] },
            temp_f: { type: ["number", "null"] },
            spo2: { type: ["number", "null"] }
          }
        },
        medications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              dose: { type: ["string", "null"] },
              frequency: { type: ["string", "null"] },
              route: { type: ["string", "null"] }
            }
          }
        },
        diagnoses: {
          type: "array",
          items: {
            type: "object",
            properties: {
              description: { type: "string" },
              icd10: { type: "string" }
            }
          }
        },
        plan: { type: "array", items: { type: "string" } },
        follow_up: {
          type: "object",
          properties: {
            interval_days: { type: ["number", "null"] },
            reason: { type: ["string", "null"] }
          }
        }
      },
      required: ['chief_complaint', 'vitals', 'medications', 'diagnoses', 'plan', 'follow_up']
    };

    const fullSystemPrompt = `${systemPrompt}\n\nYou must strictly output a JSON object matching this schema:\n${JSON.stringify(extractionSchema, null, 2)}`;

    let messages: any[] = [
      { role: "system", content: fullSystemPrompt },
      { role: "user", content: `Transcript:\n${transcript}` }
    ];

    let totalInput = 0;
    let totalOutput = 0;

    while (attempts < maxAttempts && !schemaValid) {
      attempts++;

      const response = await this.groq.chat.completions.create({
        messages: messages,
        model: this.model,
        response_format: { type: "json_object" }
      });

      const text = response.choices[0].message.content || '{}';

      totalInput += response.usage?.prompt_tokens || 0;
      totalOutput += response.usage?.completion_tokens || 0;

      rawOutput = text;

      trace.push({
        attempt: attempts,
        request: messages[messages.length - 1].content,
        response: text
      });

      let parsedJson;
      try {
        parsedJson = JSON.parse(text);
      } catch (e) {
        messages.push({ role: "assistant", content: text });
        messages.push({ role: "user", content: "The output is not valid JSON. Please provide a valid JSON object." });
        continue;
      }

      const parsed = clinicalExtractionSchema.safeParse(parsedJson);
      if (parsed.success) {
        schemaValid = true;
        finalData = parsed.data;
      } else {
        messages.push({ role: "assistant", content: text });
        messages.push({ role: "user", content: `JSON schema validation failed. Errors: ${parsed.error.message}. Please fix these and return a valid JSON.` });
      }
    }

    return {
      data: finalData || JSON.parse(rawOutput || "{}"),
      raw: rawOutput,
      usage: { inputTokens: totalInput, outputTokens: totalOutput, cacheRead: 0, cacheWrite: 0 },
      attempts,
      trace,
      schemaValid,
      promptHash
    };
  }
}
