import { pgTable, text, timestamp, integer, real, jsonb } from "drizzle-orm/pg-core";

export const runs = pgTable("runs", {
  id: text("id").primaryKey(), // We'll use crypto.randomUUID()
  strategy: text("strategy").notNull(),
  model: text("model").notNull(),
  status: text("status").notNull(), // pending, running, completed, error
  aggregateF1: real("aggregate_f1"),
  totalCost: real("total_cost"),
  totalTokensInput: integer("total_tokens_input"),
  totalTokensOutput: integer("total_tokens_output"),
  totalTokensCacheRead: integer("total_tokens_cache_read"),
  totalTokensCacheWrite: integer("total_tokens_cache_write"),
  hallucinationCount: integer("hallucination_count"),
  schemaFailureCount: integer("schema_failure_count"),
  durationMs: integer("duration_ms"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});

export const runCases = pgTable("run_cases", {
  id: text("id").primaryKey(), // crypto.randomUUID()
  runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  transcriptId: text("transcript_id").notNull(),
  prediction: jsonb("prediction"),
  gold: jsonb("gold"),
  scores: jsonb("scores"),
  promptHash: text("prompt_hash"),
  llmTrace: jsonb("llm_trace"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
