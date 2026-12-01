/** Samosa Lens: on-device writing and data intelligence. Nothing leaves the browser. */
const STOP = new Set('a an the and or but if then else of to in on at by for with from as is are was were be been being it its this that these those i you he she we they them his her our their my your me us not no yes do does did have has had will would can could should may might must shall so than too very just also into over under about after before between through during without within up down out off again further once here there when where why how all any both each few more most other some such only own same s t don now what which who whom am rather etc via per'.split(' '));
const POSITIVE = new Set('good great excellent amazing awesome happy love like best better success successful improve improved improvement benefit win wins winning positive strong growth gain gains effective easy clear helpful thanks thank grateful excited delighted brilliant perfect fast secure safe reliable innovative opportunity achieve achieved progress efficient wonderful pleased'.split(' '));
const NEGATIVE = new Set('bad poor terrible awful hate dislike worst worse fail failed failure problem problems issue issues risk risks loss losses negative weak decline difficult hard slow broken bug bugs error errors delay delayed concern concerns unfortunately sad angry confusing complex expensive threat danger crisis wrong missing'.split(' '));

export interface TextInsights {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  readingMinutes: number;
  speakingMinutes: number;
  avgSentence: number;
  readingEase: number;
  gradeLabel: string;
  clarity: number;
  longSentences: string[];
  keywords: { word: string; count: number }[];
  tone: { label: 'Positive' | 'Neutral' | 'Critical'; score: number };
  adverbs: number;
  passive: number;
  uniqueWords: number;
}

const syllables = (word: string) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
};

export function splitSentences(text: string): string[] {
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9"'“(])/).map(s => s.trim()).filter(s => s.split(' ').length > 1 || /[.!?]$/.test(s));
}

export function analyzeText(text: string): TextInsights {
  const words = text.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const sentences = splitSentences(text);
  const paragraphs = text.split(/\n\s*\n|\n/).filter(p => p.trim()).length;
  const syl = words.reduce((sum, w) => sum + syllables(w), 0);
  const sentenceCount = Math.max(1, sentences.length);
  const wordCount = words.length;
  const ease = wordCount ? 206.835 - 1.015 * (wordCount / sentenceCount) - 84.6 * (syl / wordCount) : 0;
  const readingEase = Math.max(0, Math.min(100, Math.round(ease)));
  const gradeLabel = !wordCount ? '—' : readingEase >= 80 ? 'Very easy' : readingEase >= 65 ? 'Easy' : readingEase >= 50 ? 'Standard' : readingEase >= 30 ? 'Difficult' : 'Very difficult';
  const freq = new Map<string, number>();
  let pos = 0; let neg = 0; let adverbs = 0;
  for (const raw of words) {
    const w = raw.toLowerCase();
    if (POSITIVE.has(w)) pos++;
    if (NEGATIVE.has(w)) neg++;
    if (w.length > 4 && w.endsWith('ly') && !['only', 'early', 'family', 'reply', 'apply', 'supply', 'daily', 'july'].includes(w)) adverbs++;
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const passive = (text.match(/\b(am|is|are|was|were|be|been|being)\s+\w+(ed|en)\b/gi) ?? []).length;
  const longSentences = sentences.filter(s => s.split(/\s+/).length > 28);
  const avgSentence = wordCount ? wordCount / sentenceCount : 0;
  const toneScore = wordCount ? (pos - neg) / Math.max(1, pos + neg) : 0;
  const clarity = !wordCount ? 0 : Math.round(Math.max(0, Math.min(100,
    readingEase * 0.55 + 45 - Math.max(0, avgSentence - 20) * 1.6 - (longSentences.length / sentenceCount) * 30 - (passive / sentenceCount) * 12 - (adverbs / Math.max(1, wordCount)) * 120)));
  return {
    words: wordCount,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    sentences: sentences.length,
    paragraphs,
    readingMinutes: wordCount / 238,
    speakingMinutes: wordCount / 140,
    avgSentence,
    readingEase,
    gradeLabel,
    clarity,
    longSentences,
    keywords: [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, count]) => ({ word, count })),
    tone: { label: toneScore > 0.2 ? 'Positive' : toneScore < -0.2 ? 'Critical' : 'Neutral', score: toneScore },
    adverbs,
    passive,
    uniqueWords: new Set(words.map(w => w.toLowerCase())).size,
  };
}

/** Extractive summary: scores sentences by keyword frequency and keeps original order. */
export function summarize(text: string, count = 3): string[] {
  const sentences = splitSentences(text);
  if (sentences.length <= count) return sentences;
  const freq = new Map<string, number>();
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}'-]+/gu) ?? []) if (!STOP.has(w) && w.length > 2) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sentences.map((s, i) => {
    const ws = s.toLowerCase().match(/[\p{L}\p{N}'-]+/gu) ?? [];
    const score = ws.reduce((sum, w) => sum + (freq.get(w) ?? 0), 0) / Math.max(4, ws.length) + (i === 0 ? 0.6 : 0);
    return { s, i, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.i - b.i).map(x => x.s);
}

export const formatMinutes = (m: number) => (m < 1 ? `${Math.max(0, Math.round(m * 60))} sec` : `${Math.round(m)} min`);

export interface ColumnProfile {
  index: number;
  header: string;
  kind: 'number' | 'text' | 'date' | 'empty' | 'mixed';
  filled: number;
  unique: number;
  sum?: number;
  avg?: number;
  min?: number;
  max?: number;
  top?: { value: string; count: number }[];
}

export function profileColumns(rows: string[][], headerRow = true): ColumnProfile[] {
  if (!rows.length) return [];
  const width = Math.max(...rows.map(r => r.length));
  const body = headerRow ? rows.slice(1) : rows;
  return Array.from({ length: width }, (_, c) => {
    const values = body.map(r => (r[c] ?? '').trim()).filter(Boolean);
    const nums = values.map(v => Number(v.replace(/[,$€£₹%]/g, ''))).filter(n => Number.isFinite(n));
    const dates = values.filter(v => /^\d{4}-\d{2}-\d{2}/.test(v) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(v));
    const kind: ColumnProfile['kind'] = !values.length ? 'empty' : nums.length === values.length ? 'number' : dates.length === values.length ? 'date' : nums.length > values.length / 2 ? 'mixed' : 'text';
    const counts = new Map<string, number>();
    values.forEach(v => counts.set(v, (counts.get(v) ?? 0) + 1));
    const profile: ColumnProfile = { index: c, header: headerRow ? (rows[0][c] || `Column ${c + 1}`) : `Column ${c + 1}`, kind, filled: values.length, unique: counts.size };
    if (nums.length && (kind === 'number' || kind === 'mixed')) {
      profile.sum = nums.reduce((a, b) => a + b, 0);
      profile.avg = profile.sum / nums.length;
      profile.min = Math.min(...nums);
      profile.max = Math.max(...nums);
    } else profile.top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([value, count]) => ({ value, count }));
    return profile;
  });
}
