export type Status = 'new' | 'learning' | 'known' | 'review';
export type Card = { id: string; q: string; a: string; status: Status; due: number; streak: number; reviews: { at: number; rating: Rating }[]; wrong?: string[]; explanation?: string; page?: number; statement?: string; falseStatement?: string; points?: string[]; term?: string; importance?: 'core' | 'supporting'; topic?: string };
export type Rating = 'Again' | 'Hard' | 'Good' | 'Easy';
export type Attempt = { at: number; score: number; total: number; seconds: number; missed?: string[] };
export type Deck = { cards: Card[]; attempts: Attempt[]; hash?: string; terms?: Card[]; solve?: Card[]; explain?: Card[] };
export type Question = { id: string; q: string; a: string; choices: string[]; explanation?: string; page?: number; points?: string[] };

// Palitan dito ang mga pagitan (araw). Sunod-sunod na tamang sagot = mas mahaba.
export const INTERVALS = { Again: [0], Hard: [1], Good: [3, 7, 14], Easy: [7, 14] };

export type QuizType = 'Multiple' | 'True/False' | 'Mixed' | 'Identification' | 'Solve' | 'Explain';
export const newCard = (q: string, a: string): Card =>
  ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2), q, a, status: 'new', due: 0, streak: 0, reviews: [] });

export function rate(c: Card, rating: Rating, now = Date.now()): Card {
  const streak = rating === 'Good' || rating === 'Easy' ? c.streak + 1 : 0;
  const steps = INTERVALS[rating];
  const days = steps[Math.min(Math.max(streak - 1, 0), steps.length - 1)];
  const status: Status = rating === 'Again' ? 'review' : rating === 'Hard' ? 'learning' : 'known';
  return { ...c, streak, status, due: now + days * 86_400_000, reviews: [...c.reviews, { at: now, rating }] };
}

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Multiple choice mula sa sariling cards; ang maling choices ay sagot ng ibang cards. */
export function buildQuiz(cards: Card[], items: number, choices: number, type: QuizType = 'Multiple'): Question[] {
  if (type === 'Identification') {
    const left = shuffle(cards).slice(0, items), out: Question[] = [];
    while (left.length) { // iwas magkasunod na parehong sagot
      const i = left.findIndex(c => c.a !== out.at(-1)?.a);
      const [c] = left.splice(Math.max(i, 0), 1);
      out.push({ id: c.id, q: c.q, a: c.a, choices: [], page: c.page });
    }
    return out;
  }
  if (type === 'Explain') return shuffle(cards).slice(0, items).map(c => ({ id: c.id, q: c.q, a: c.a, choices: [], page: c.page, points: c.points }));
  const answers = [...new Set(cards.map(c => c.a))];
  const usable = type === 'True/False' ? cards.filter(c => c.statement && c.falseStatement) : cards.filter(c => c.wrong?.length || answers.length > 1);
  return shuffle(usable).slice(0, items).map((c, i) => {
    const others = shuffle(c.wrong?.length ? c.wrong : answers.filter(a => a !== c.a));
    const base = { id: c.id, page: c.page };
    if ((type === 'True/False' || (type === 'Mixed' && i % 2)) && c.statement && c.falseStatement) {
      const truth = Math.random() < 0.5;
      // True/False words follow the lesson's language
      const fil = (c.statement.match(/\b(ang|ng|mga|sa|ay)\b/gi)?.length ?? 0) >= 2;
      const [yes, no] = fil ? ['Tama', 'Mali'] : ['True', 'False'];
      return { ...base, q: truth ? c.statement : c.falseStatement, a: truth ? yes : no, choices: [yes, no],
        explanation: truth ? c.explanation : `${c.statement} ${c.explanation ?? ''}` };
    }
    return { ...base, q: c.q, a: c.a, explanation: c.explanation, choices: shuffle([c.a, ...others.slice(0, choices - 1)]) };
  });
}

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim().replace(/\.$/, '').trim();

/** Mahigpit: eksaktong spelling ng term o ng acronym nito. Malaki o maliit na letra lang ang pinapalampas. */
export function matches(typed: string, answer: string) {
  const t = plain(typed);
  const names = [answer];
  const m = answer.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (m) names.push(m[1], m[2]);
  return !!t && names.map(plain).includes(t);
}
