export interface LessonSlot { week: number; lesson: number }
export interface TermCalendar {
  startWeek: number; endWeek: number; firstLesson: number; lastLesson: number;
  lessonsPerWeek: number; breakWeeks: number[];
  /** CAT / exam weeks: no curriculum lessons; one assessment row is placed in lesson 1. */
  examWeeks?: ExamWeek[];
}
export interface ExamWeek { week: number; label: string }

/** "7: CAT 1, 12: End-term exam" or "7, 12" -> exam weeks; null when unreadable. */
export function parseExamWeeks(text: string): ExamWeek[] | null {
  if (!text.trim()) return [];
  const out = new Map<number, string>();
  for (const part of text.split(',')) {
    const match = part.trim().match(/^(\d+)\s*(?::\s*(.+))?$/);
    if (!match) return null;
    const week = Number(match[1]);
    if (week < 1 || week > 40) return null;
    out.set(week, (match[2] || '').trim().slice(0, 60) || `Assessment (CAT) week`);
  }
  return [...out].sort((a, b) => a[0] - b[0]).map(([week, label]) => ({ week, label }));
}

/** The assessment rows a calendar's exam weeks add to the scheme (inside the teaching window, not on breaks). */
export function examSlots(calendar: TermCalendar): Array<LessonSlot & { label: string }> {
  const breaks = new Set(calendar.breakWeeks);
  return (calendar.examWeeks || [])
    .filter((e) => e.week >= calendar.startWeek && e.week <= calendar.endWeek && !breaks.has(e.week))
    .map((e) => ({ week: e.week, lesson: 1, label: e.label }));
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
  const breaks = new Set([...breakWeeks, ...(calendar.examWeeks || []).map((e) => e.week)]);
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

export interface PaceRow { id: string; week: number; lesson: number; strand?: string; subStrand?: string }
export interface PaceResult { moves: Array<{ id: string; week: number; lesson: number }>; carriedOver: number }
/**
 * "We lost time": every lesson not yet taught, from the given week onward, moves forward by
 * `lostLessons` teaching slots, in order. Taught lessons never move. Lessons pushed past the
 * end of the term are carried over into the weeks after it (flagged by `carriedOver`).
 */
export function adjustPace(rows: PaceRow[], taughtIds: Set<string>, calendar: TermCalendar, lostLessons: number, fromWeek: number): PaceResult | null {
  if (!Number.isInteger(lostLessons) || lostLessons < 1 || lostLessons > 200) return null;
  const pos = (r: { week: number; lesson: number }) => r.week * 100 + (r.lesson || 1);
  const sorted = [...rows].sort((a, b) => pos(a) - pos(b));
  const fixed = sorted.filter((r) => taughtIds.has(r.id) || r.week < fromWeek);
  const moving = sorted.filter((r) => !taughtIds.has(r.id) && r.week >= fromWeek);
  if (!moving.length) return { moves: [], carriedOver: 0 };
  const exam = new Set(examSlots(calendar).map((e) => `${e.week}:${e.lesson}`));
  const fixedKeys = new Set(fixed.map((r) => `${r.week}:${r.lesson || 1}`));
  const firstPos = pos(moving[0]!);
  let slots = teachingSlots({ ...calendar, examWeeks: calendar.examWeeks })
    .filter((s) => pos(s) >= firstPos && !fixedKeys.has(`${s.week}:${s.lesson}`) && !exam.has(`${s.week}:${s.lesson}`));
  const need = moving.length + lostLessons;
  let carriedOver = 0;
  // Carry-over weeks after the term end, so no lesson is ever dropped.
  for (let week = calendar.endWeek + 1; slots.length < need && week <= 60; week++) {
    for (let lesson = 1; lesson <= calendar.lessonsPerWeek && slots.length < need; lesson++) slots.push({ week, lesson });
  }
  const moves = moving.map((r, i) => {
    const slot = slots[i + lostLessons]!;
    if (slot.week > calendar.endWeek) carriedOver++;
    return { id: r.id, week: slot.week, lesson: slot.lesson };
  });
  return { moves, carriedOver };
}

export interface AssessmentSource { strand: string; subStrand: string; outcomes?: string; inquiry?: string; assessment?: string }
export interface GeneratedAssessment {
  strand: string; subStrand: string;
  questions: string[];
  rubric: { level: 'EE' | 'ME' | 'AE' | 'BE'; descriptor: string }[];
  methods: string;
}
const bullets = (t?: string) => String(t || '').split(/\n|•/).map((l) => l.replace(/^[-*\s]+/, '').trim())
  .filter((l) => l && !/^by the end of the|^the learner is guided/i.test(l)).map((l) => l.replace(/[.;]+$/, ''));
/** Formative assessment built only from sub-strands that have been taught (deduplicated, curriculum order kept). */
export function buildAssessment(taught: AssessmentSource[]): GeneratedAssessment[] {
  const seen = new Map<string, GeneratedAssessment>();
  for (const row of taught) {
    const key = `${row.strand}::${row.subStrand}`.toLowerCase();
    if (seen.has(key) || /^assessment$/i.test(row.strand)) continue;
    const outcomes = bullets(row.outcomes).map((o) => o.replace(/^[a-z]\)\s*/i, ''));
    const inquiry = bullets(row.inquiry);
    const skill = (outcomes[0] || `demonstrate understanding of ${row.subStrand}`).replace(/^(to )/i, '');
    const lower = skill.charAt(0).toLowerCase() + skill.slice(1);
    seen.set(key, {
      strand: row.strand, subStrand: row.subStrand,
      questions: [
        ...inquiry.map((q) => (q.endsWith('?') ? q : `${q}?`)),
        ...outcomes.slice(0, 4).map((o) => `Show how you can ${o.charAt(0).toLowerCase() + o.slice(1)}.`),
      ].slice(0, 6),
      rubric: [
        { level: 'EE', descriptor: `Consistently and independently ${lower}, and applies it in new situations.` },
        { level: 'ME', descriptor: `Correctly ${lower} with minimal support.` },
        { level: 'AE', descriptor: `Partially ${lower}; needs some guidance.` },
        { level: 'BE', descriptor: `Is not yet able to ${lower} even with support.` },
      ],
      methods: row.assessment?.trim() || 'Oral questions, observation, written exercise',
    });
  }
  return [...seen.values()];
}
