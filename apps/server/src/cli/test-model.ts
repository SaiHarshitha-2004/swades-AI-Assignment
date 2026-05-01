import { GoogleGenerativeAI } from '@google/generative-ai';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), 'apps/server/.env') });

async function test() {
  const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
  const models = ['gemini-1.5-flash-8b', 'gemini-2.0-flash-lite-preview-02-05', 'gemini-1.5-flash'];
  for (const m of models) {
    try {
      const model = ai.getGenerativeModel({ model: m });
      await model.generateContent('hello');
      console.log('SUCCESS:', m);
    } catch(e: any) {
      console.error('FAIL:', m, e.message);
    }
  }
}

test();
