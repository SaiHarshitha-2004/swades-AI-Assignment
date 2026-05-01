import { ClinicalExtractor } from '@test-evals/llm';
import { EvaluateService } from './evaluate.service.ts';
import fs from 'fs';
import path from 'path';

export class RunnerService {
  private extractor: ClinicalExtractor;
  private evaluator: EvaluateService;

  constructor(apiKey: string, strategy: 'zero_shot' | 'few_shot' | 'cot', model?: string) {
    this.extractor = new ClinicalExtractor({ apiKey, strategy, model });
    this.evaluator = new EvaluateService();
  }

  async runAll(dataDir: string) {
    const transcriptsDir = path.join(dataDir, 'transcripts');
    const goldDir = path.join(dataDir, 'gold');
    
    const files = fs.readdirSync(transcriptsDir).filter(f => f.endsWith('.txt'));
    
    const results = [];
    
    // Naive concurrency loop (For a robust solution, use p-limit to throttle to 5 concurrent)
    // To handle rate limiting simply without complex libraries in this minimal setup:
    for (const file of files) {
      const transcriptId = file.replace('.txt', '');
      const transcriptPath = path.join(transcriptsDir, file);
      const goldPath = path.join(goldDir, `${transcriptId}.json`);
      
      if (!fs.existsSync(goldPath)) continue;
      
      const transcript = fs.readFileSync(transcriptPath, 'utf8');
      const gold = JSON.parse(fs.readFileSync(goldPath, 'utf8'));
      
      console.log(`Processing ${transcriptId}...`);
      let extResult;
      let success = false;
      let retries = 0;
      
      while (!success && retries < 3) {
        try {
          extResult = await this.extractor.extract(transcript);
          success = true;
        } catch(e: any) {
          const errorMessage = e?.message || '';
          if (errorMessage.includes('429') || e?.status === 429) {
            console.warn(`[429 Rate Limit] Hit for ${transcriptId}. Waiting 15 seconds before retry...`);
            await new Promise(r => setTimeout(r, 15000));
            retries++;
          } else {
             console.error(`Error processing ${transcriptId}:`, e);
             break;
          }
        }
      }
      
      if (!success || !extResult) continue;
      
      const evalResult = this.evaluator.evaluate(extResult.data, gold, transcript);
      
      results.push({
        transcriptId,
        scores: evalResult.scores,
        usage: extResult.usage,
        hallucinations: evalResult.hallucinationCount
      });
      
      // Artificial delay to respect rate limit for Groq (30 RPM free tier)
      await new Promise(r => setTimeout(r, 2500));
    }
    
    return results;
  }
}
