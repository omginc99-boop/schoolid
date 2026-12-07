// Grading scale. One place to change how marks become letters, so the
// gradebook, report cards and dashboards never disagree.

export interface GradeBand {
  letter: string;
  min: number;          // inclusive percentage floor
  remark: string;
  tone: 'ok' | 'brand' | 'warn' | 'bad';
}

export const GRADE_BANDS: GradeBand[] = [
  { letter: 'A', min: 75, remark: 'Excellent', tone: 'ok' },
  { letter: 'B', min: 65, remark: 'Very good', tone: 'ok' },
  { letter: 'C', min: 55, remark: 'Good', tone: 'brand' },
  { letter: 'D', min: 45, remark: 'Fair — needs improvement', tone: 'warn' },
  { letter: 'E', min: 40, remark: 'Weak — needs support', tone: 'warn' },
  { letter: 'F', min: 0, remark: 'Did not meet the standard', tone: 'bad' },
];

export function percentage(score: number, maxScore: number): number {
  if (!maxScore) return 0;
  return Math.round((score / maxScore) * 100);
}

export function bandFor(score: number, maxScore = 100): GradeBand {
  const pct = percentage(score, maxScore);
  return GRADE_BANDS.find(b => pct >= b.min) ?? GRADE_BANDS[GRADE_BANDS.length - 1];
}

export function gradeLetter(score: number, maxScore = 100): string {
  return bandFor(score, maxScore).letter;
}

export function gradeRemark(score: number, maxScore = 100): string {
  return bandFor(score, maxScore).remark;
}

/** Ordinal for class position: 1st, 2nd, 3rd, 11th… */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}
