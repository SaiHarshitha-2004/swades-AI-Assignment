import { ClinicalExtraction, FieldScores } from '@test-evals/shared';

// Basic fuzzy string matcher (simple token overlap)
function fuzzyMatch(a: string, b: string): number {
  if (!a || !b) return a === b ? 1 : 0;
  const tokensA = new Set(a.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/));
  const tokensB = new Set(b.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/));
  
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

// Set-based F1
function calculateSetF1(pred: any[], gold: any[], matchFn: (p: any, g: any) => boolean): number {
  if (pred.length === 0 && gold.length === 0) return 1;
  if (pred.length === 0 || gold.length === 0) return 0;
  
  let tp = 0;
  const matchedGold = new Set();
  
  for (const p of pred) {
    for (let i = 0; i < gold.length; i++) {
      if (!matchedGold.has(i) && matchFn(p, gold[i])) {
        tp++;
        matchedGold.add(i);
        break;
      }
    }
  }
  
  const precision = tp / pred.length;
  const recall = tp / gold.length;
  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

export class EvaluateService {
  public evaluate(pred: any, gold: ClinicalExtraction, transcript: string): { scores: FieldScores, hallucinationCount: number } {
    let hallucinationCount = 0;
    
    // Helper to check grounding
    const isGrounded = (val: string) => {
      if (!val) return true;
      const transcriptNorm = transcript.toLowerCase();
      const valNorm = val.toLowerCase();
      // Simple grounding: substring match or high fuzzy overlap
      return transcriptNorm.includes(valNorm) || fuzzyMatch(valNorm, transcriptNorm) > 0.1;
    };

    const ccScore = fuzzyMatch(pred.chief_complaint || '', gold.chief_complaint || '');
    if (!isGrounded(pred.chief_complaint)) hallucinationCount++;

    // Vitals
    let vitalsScore = 0;
    const vG = gold.vitals || {} as any;
    const vP = pred.vitals || {} as any;
    let vMatches = 0;
    
    if (vP.bp === vG.bp) vMatches++;
    if (vP.hr === vG.hr || Math.abs((vP.hr || 0) - (vG.hr || 0)) <= 2) vMatches++;
    if (vP.temp_f === vG.temp_f || Math.abs((vP.temp_f || 0) - (vG.temp_f || 0)) <= 0.2) vMatches++;
    if (vP.spo2 === vG.spo2 || Math.abs((vP.spo2 || 0) - (vG.spo2 || 0)) <= 1) vMatches++;
    vitalsScore = vMatches / 4;

    // Meds
    const medScore = calculateSetF1(pred.medications || [], gold.medications || [], (p, g) => {
      const nameMatch = fuzzyMatch(p.name, g.name) > 0.7;
      const pDose = (p.dose || '').replace(/\s+/g, '').toLowerCase();
      const gDose = (g.dose || '').replace(/\s+/g, '').toLowerCase();
      return nameMatch && pDose === gDose;
    });
    
    for (const m of pred.medications || []) {
      if (!isGrounded(m.name)) hallucinationCount++;
    }

    // Diagnoses
    const dxScore = calculateSetF1(pred.diagnoses || [], gold.diagnoses || [], (p, g) => {
      return fuzzyMatch(p.description, g.description) > 0.6;
    });

    // Plan
    const planScore = calculateSetF1(pred.plan || [], gold.plan || [], (p, g) => {
      return fuzzyMatch(p, g) > 0.5;
    });

    // Follow up
    let fuScore = 0;
    const fuG = gold.follow_up || {} as any;
    const fuP = pred.follow_up || {} as any;
    if (fuP.interval_days === fuG.interval_days) {
      fuScore = 0.5 + (fuzzyMatch(fuP.reason || '', fuG.reason || '') * 0.5);
    }

    return {
      scores: {
        chief_complaint: ccScore,
        vitals: vitalsScore,
        medications: medScore,
        diagnoses: dxScore,
        plan: planScore,
        follow_up: fuScore
      },
      hallucinationCount
    };
  }
}
