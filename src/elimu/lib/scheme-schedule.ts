export interface LessonSlot { week: number; lesson: number }
export interface TermCalendar {
  startWeek: number; endWeek: number; firstLesson: number; lastLesson: number;
  lessonsPerWeek: number; breakWeeks: number[];
}

export function parseBreakWeeks(text: string): number[] | null {
  if (!text.trim()) return [];
  const weeks = new Set<number>();
  for (const part of text.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) return null;
    const start = Number(match[1]), end = Number(match[2] ?? match[1]);
    if (start < 1 || end > 40 || end < start) return null;
    for (let week = start; week <= end; week++) weeks.add(week);
  }
  return [...weeks].sort((a, b) => a - b);
}

export function teachingSlots(calendar: TermCalendar, occupied: LessonSlot[] = []): LessonSlot[] {
  const { startWeek, endWeek, firstLesson, lastLesson, lessonsPerWeek, breakWeeks } = calendar;
  if (![startWeek, endWeek, firstLesson, lastLesson, lessonsPerWeek].every(Number.isInteger) ||
      startWeek < 1 || endWeek > 40 || endWeek < startWeek || lessonsPerWeek < 1 || lessonsPerWeek > 20 ||
      firstLesson < 1 || firstLesson > lessonsPerWeek || lastLesson < 1 || lastLesson > lessonsPerWeek ||
      (startWeek === endWeek && firstLesson > lastLesson)) return [];
  const used = new Set(occupied.map((s) => `${s.week}:${s.lesson}`));
  const breaks = new Set(breakWeeks);
  const slots: LessonSlot[] = [];
  for (let week = startWeek; week <= endWeek; week++) {
    if (breaks.has(week)) continue;
    for (let lesson = week === startWeek ? firstLesson : 1; lesson <= (week === endWeek ? lastLesson : lessonsPerWeek); lesson++) {
      if (!used.has(`${week}:${lesson}`)) slots.push({ week, lesson });
    }
  }
  return slots;
}

/** Explicit teacher action: retain every selected sub-strand and proportionally allocate the free slots. */
export function fitLessonCounts(suggested: number[], capacity: number): number[] | null {
  if (!Number.isInteger(capacity) || capacity < suggested.length) return null;
  if (!suggested.length) return [];
  const weights = suggested.map((n) => Math.max(1, Number.isFinite(n) ? n : 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  const remaining = capacity - weights.length;
  const shares = weights.map((n) => remaining * n / sum);
  const result = shares.map((n) => 1 + Math.floor(n));
  const order = shares.map((n, i) => ({ i, remainder: n - Math.floor(n) }))
    .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  const extra = capacity - result.reduce((a, b) => a + b, 0);
  for (const item of order.slice(0, extra)) result[item.i] = (result[item.i] ?? 1) + 1;
  return result;
}

export interface OrderedDesign { strand: string; subStrand: string; pageStart?: number | null }
const numberPrefix = (label: string) => Number(label.match(/^\s*(\d+(?:\.\d+)?)/)?.[1]) || null;
/** Source-page positions win; numbered headings and mathematics strand sequence cover older records. */
export function orderCurriculum<T extends OrderedDesign>(designs: T[], subjectId: string): T[] {
  const mathOrder = ['numbers', 'measurement', 'geometry', 'algebra', 'data handling', 'statistics and probability'];
  const maths = ['math', 'math_p', 'math_pp'].includes(subjectId);
  const strandPositions = new Map<string, number>();
  for (const d of designs) {
    if (d.pageStart && d.pageStart > 0) strandPositions.set(d.strand, Math.min(strandPositions.get(d.strand) ?? Infinity, d.pageStart));
  }
  const rank = (d: T) => strandPositions.get(d.strand) ?? numberPrefix(d.strand) ??
    (maths && mathOrder.includes(d.strand.toLowerCase()) ? 10000 + mathOrder.indexOf(d.strand.toLowerCase()) : Infinity);
  return [...designs].sort((a, b) => {
    if (a.strand !== b.strand) {
      const ar = rank(a), br = rank(b);
      return ar === br ? 0 : ar - br;
    }
    const ar = a.pageStart ?? numberPrefix(a.subStrand) ?? Infinity;
    const br = b.pageStart ?? numberPrefix(b.subStrand) ?? Infinity;
    return ar === br ? 0 : ar - br;
  });
}