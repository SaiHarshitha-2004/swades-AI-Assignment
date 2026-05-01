export * from "./schema";

export type RunStatus = "pending" | "running" | "completed" | "error";
export type Strategy = "zero_shot" | "few_shot" | "cot";

export interface FieldScores {
  chief_complaint: number;
  vitals: number;
  medications: number; // F1
  diagnoses: number; // F1
  plan: number; // F1
  follow_up: number;
}

export interface RunCaseDTO {
  id: string;
  runId: string;
  transcriptId: string;
  prediction: any;
  gold: any;
  scores: FieldScores;
  promptHash: string;
  llmTrace: any;
  error?: string;
  createdAt: string;
}

export interface RunDTO {
  id: string;
  strategy: Strategy;
  model: string;
  status: RunStatus;
  aggregateF1: number | null;
  totalCost: number | null;
  totalTokensInput: number | null;
  totalTokensOutput: number | null;
  totalTokensCacheRead: number | null;
  totalTokensCacheWrite: number | null;
  hallucinationCount: number | null;
  schemaFailureCount: number | null;
  durationMs: number | null;
  createdAt: string;
  updatedAt: string;
}
