import { describe, expect, it } from 'vitest';
import { fitLessonCounts, orderCurriculum, parseBreakWeeks, teachingSlots, type TermCalendar } from './scheme-schedule';

const calendar: TermCalendar = { startWeek: 1, endWeek: 13, firstLesson: 1, lastLesson: 5, lessonsPerWeek: 5, breakWeeks: [] };
describe('Scheme curriculum sequence', () => {
  it('places Grade 1 Mathematics Numbers before Measurement and Geometry last', () => {
    const ordered = orderCurriculum([
      { strand: 'Geometry', subStrand: 'Lines', pageStart: 36 },
      { strand: 'Measurement', subStrand: 'Mass', pageStart: 26 },
      { strand: 'Numbers', subStrand: 'Addition', pageStart: 18 },
      { strand: 'Numbers', subStrand: 'Pre-Number Activities', pageStart: 14 },
      { strand: 'Numbers', subStrand: 'Whole Numbers', pageStart: 16 },
    ], 'math_p');
    expect(ordered.map((d) => d.subStrand)).toEqual(['Pre-Number Activities', 'Whole Numbers', 'Addition', 'Mass', 'Lines']);
  });
  it('uses numeric curriculum headings instead of alphabetical order', () => {
    expect(orderCurriculum([{ strand: '10.0 Animals', subStrand: '10.1 Food' }, { strand: '2.0 Plants', subStrand: '2.1 Seeds' }], 'env_p')[0]?.strand).toBe('2.0 Plants');
  });
});
describe('Term fitting', () => {
  it('fits 65 lessons into 13 weeks at five lessons per week without exceeding Week 13', () => {
    const slots = teachingSlots(calendar);
    expect(slots).toHaveLength(65);
    expect(slots.at(-1)).toEqual({ week: 13, lesson: 5 });
    const counts = fitLessonCounts([20, 25, 25, 20], slots.length);
    expect(counts?.reduce((a, b) => a + b, 0)).toBe(65);
    expect(counts?.every((n) => n >= 1)).toBe(true);
  });
  it('reserves Week 8 for a break without moving the final week', () => {
    const slots = teachingSlots({ ...calendar, breakWeeks: [8] });
    expect(slots).toHaveLength(60);
    expect(slots.some((s) => s.week === 8)).toBe(false);
    expect(slots.at(-1)?.week).toBe(13);
  });
  it('excludes both weeks of a two-week interruption', () => {
    expect(parseBreakWeeks('8-9')).toEqual([8, 9]);
    expect(teachingSlots({ ...calendar, breakWeeks: [8, 9] })).toHaveLength(55);
  });
  it('honours first and last lesson and skips exact occupied slots', () => {
    const slots = teachingSlots({ ...calendar, startWeek: 2, endWeek: 3, firstLesson: 3, lastLesson: 2 }, [{ week: 2, lesson: 4 }, { week: 3, lesson: 9 }]);
    expect(slots).toEqual([{ week: 2, lesson: 3 }, { week: 2, lesson: 5 }, { week: 3, lesson: 1 }, { week: 3, lesson: 2 }]);
  });
  it('recalculates capacity when weekly lessons change from three to five', () => {
    expect(teachingSlots({ ...calendar, lessonsPerWeek: 3, lastLesson: 3 })).toHaveLength(39);
    expect(teachingSlots(calendar)).toHaveLength(65);
  });
  it('refuses fitting when there is not one slot for every selected sub-strand', () => {
    expect(fitLessonCounts([4, 4, 4], 2)).toBeNull();
  });
  it('rejects reversed break ranges and a reversed teaching window', () => {
    expect(parseBreakWeeks('9-8')).toBeNull();
    expect(teachingSlots({ ...calendar, endWeek: 0 })).toEqual([]);
  });
});