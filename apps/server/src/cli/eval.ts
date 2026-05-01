import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(process.cwd(), 'apps/server/.env') });
import { RunnerService } from '../services/runner.service.ts';

async function main() {
  const args = process.argv.slice(2);
  let strategy = 'zero_shot';
  let model = 'llama-3.3-70b-versatile';
  
  for (const arg of args) {
    if (arg.startsWith('--strategy=')) strategy = arg.split('=')[1];
    if (arg.startsWith('--model=')) model = arg.split('=')[1];
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error("GROQ_API_KEY environment variable is missing.");
    process.exit(1);
  }

  const runner = new RunnerService(apiKey, strategy as any, model);
  
  const dataDir = path.join(process.cwd(), 'data');
  console.log(`Starting eval with strategy=${strategy}, model=${model}`);
  
  const results = await runner.runAll(dataDir);
  
  console.log("=== EVALUATION RESULTS ===");
  console.table(results.map(r => ({
    Transcript: r.transcriptId,
    ...r.scores,
    Hallucinations: r.hallucinations
  })));
}

main().catch(console.error);
