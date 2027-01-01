import { clock, examAt, type Class, type Exam } from './schedule';
import { same } from './subjects';

/** Mas mababa ang rank, mas kailangan ngayon: exam ngayon, exam bukas, klase ngayon, klase bukas, exam sa loob ng 7 araw, may review. */
export function urgency(name: string, due: number, classes: Class[], exams: Exam[], now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = (d: Date) => Math.floor((d.getTime() - midnight) / 86_400_000);
  const exam = exams.filter(e => same(e.subject, name) && examAt(e) > now).sort((a, b) => +examAt(a) - +examAt(b))[0];
  const examIn = exam ? days(examAt(exam)) : 99;
  const today = classes.filter(c => same(c.subject, name) && c.day === now.getDay() && c.end > now.toTimeString().slice(0, 5)).sort((a, b) => a.start.localeCompare(b.start))[0];
  // Susunod na klase sa loob ng 7 araw (0 = ngayong araw, 1 = bukas, ...)
  const ahead = (c: Class) => (c.day - now.getDay() + 7) % 7;
  const next = classes.filter(c => same(c.subject, name) && ahead(c) > 0).sort((a, b) => ahead(a) - ahead(b) || a.start.localeCompare(b.start))[0];
  const at = (t: string) => Number(t.replace(':', ''));
  if (exam && examIn === 0) return { rank: 0, at: +examAt(exam), label: `${exam.type} today` };
  if (exam && examIn === 1) return { rank: 1, at: +examAt(exam), label: `${exam.type} tomorrow` };
  if (today) return { rank: 2, at: at(today.start), label: `Class at ${clock(today.start)}` };
  if (next) return { rank: 3, at: ahead(next) * 10000 + at(next.start), label: ahead(next) === 1 ? 'Class tomorrow' : `Class in ${ahead(next)} days` };
  if (exam && examIn <= 7) return { rank: 4, at: +examAt(exam), label: `${exam.type} in ${examIn} days` };
  return due ? { rank: 5, at: -due, label: '' } : { rank: 6, at: 0, label: '' };
}
