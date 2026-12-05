// @ts-nocheck
export interface Subject {
  id: string;
  name: string;
  code: string;
  level: 'Pre-Primary' | 'Primary' | 'JSS';
}

export const PRE_PRIMARY_SUBJECTS: Subject[] = [
  { id: 'lang_pp', name: 'Language Activities', code: 'PPA001', level: 'Pre-Primary' },
  { id: 'math_pp', name: 'Mathematical Activities', code: 'PPA002', level: 'Pre-Primary' },
  { id: 'env_pp', name: 'Environmental Activities', code: 'PPA003', level: 'Pre-Primary' },
  { id: 'psy_pp', name: 'Psychomotor & Creative Activities', code: 'PPA004', level: 'Pre-Primary' },
  { id: 'rel_pp', name: 'Religious Education Activities', code: 'PPA005', level: 'Pre-Primary' },
];

export const PRIMARY_SUBJECTS: Subject[] = [
  { id: 'math_p', name: 'Mathematics', code: 'MAT001', level: 'Primary' },
  { id: 'eng_p', name: 'English Language', code: 'ENG002', level: 'Primary' },
  { id: 'kis_p', name: 'Kiswahili / KSL', code: 'KIS003', level: 'Primary' },
  { id: 'env_p', name: 'Environmental Activities', code: 'ENV004', level: 'Primary' },
  { id: 'rel_p', name: 'Religious Education', code: 'CRE005', level: 'Primary' },
  { id: 'crt_p', name: 'Creative Arts & Movement', code: 'CAM006', level: 'Primary' },
];

export const JSS_SUBJECTS: Subject[] = [
  { id: 'eng', name: 'English Language', code: 'ENG101', level: 'JSS' },
  { id: 'kis', name: 'Kiswahili', code: 'KIS102', level: 'JSS' },
  { id: 'math', name: 'Mathematics', code: 'MAT103', level: 'JSS' },
  { id: 'isci', name: 'Integrated Science', code: 'SCI104', level: 'JSS' },
  { id: 'sost', name: 'Social Studies', code: 'SST105', level: 'JSS' },
  { id: 'agri', name: 'Agriculture & Nutrition', code: 'AGN106', level: 'JSS' },
  { id: 'ptech', name: 'Pre-Technical Studies', code: 'PTS107', level: 'JSS' },
  { id: 'arts', name: 'Creative Arts & Sports', code: 'CAS108', level: 'JSS' },
  { id: 'reled', name: 'Religious Education (CRE)', code: 'CRE109', level: 'JSS' },
];

export const STREAMS = [
  'PP1 Alpha', 'PP2 Beta',
  'Grade 1 Alpha', 'Grade 2 Beta', 'Grade 3 Gamma',
  'Grade 4 Delta', 'Grade 5 Epsilon', 'Grade 6 Zeta',
  'Grade 7 Eta', 'Grade 8 Theta', 'Grade 9 Iota',
  'Grade 10 Alpha', 'Grade 11 Beta', 'Grade 12 Gamma',
] as const;

export const GRADES = [
  'Pre-Primary 1', 'Pre-Primary 2',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
  'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
] as const;

export const PRIMARY_GRADES = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'];

export const PRE_PRIMARY_GRADES = ['Pre-Primary 1', 'Pre-Primary 2'];

export function curriculumGradeFor(value: string): string {
  const text = String(value || '').trim();
  const pp = text.match(/^PP\s*([12])(?:\s|$)/i) || text.match(/^Pre[- ]?Primary\s*([12])(?:\s|$)/i);
  if (pp) return `Pre-Primary ${pp[1]}`;
  const grade = text.match(/^Grade\s*(\d+)/i);
  return grade ? `Grade ${grade[1]}` : text;
}

export const GRADE_MILESTONES: Record<string, { stage: string; assessment: string; focus: string }> = {
  'Grade 1': { stage: 'Lower Primary', assessment: 'Formative Qualitative Assessment', focus: 'Foundational Literacy, Numeracy & Social Skills' },
  'Grade 2': { stage: 'Lower Primary', assessment: 'Internal School-Based Assessment', focus: 'Consolidation of Basic Literacy & Numeracy' },
  'Grade 3': { stage: 'Lower Primary', assessment: 'KEYA Early Years Progress Monitoring', focus: 'Early Years Foundation & Environment Literacy' },
  'Grade 4': { stage: 'Upper Primary', assessment: 'SBA Portfolio & Project Rubrics', focus: 'Introduction to Agriculture, Science & Digital Literacy' },
  'Grade 5': { stage: 'Upper Primary', assessment: 'Continuous Assessment Tests (CATs)', focus: 'Problem Solving, Crafts & Practical Projects' },
  'Grade 6': { stage: 'Upper Primary', assessment: 'KPSEA National & School Evaluation', focus: 'Primary Level Summary & Practical Inquiry' },
  'Grade 7': { stage: 'Junior Secondary', assessment: 'JSS School-Based Assessment', focus: 'Pre-Technical Studies & Integrated Sciences' },
  'Grade 8': { stage: 'Junior Secondary', assessment: 'JSS Formative Continuous Assessment', focus: 'Career Exploration, STEM & Creative Arts' },
  'Grade 9': { stage: 'Junior Secondary', assessment: 'KJSEA Comprehensive Assessment', focus: 'Senior High Pathway Selection & Career Profiling' },
};

export function subjectsForGrade(gradeLevel: string): Subject[] {
  const grade = curriculumGradeFor(gradeLevel);
  if (PRE_PRIMARY_GRADES.includes(grade)) return PRE_PRIMARY_SUBJECTS;
  // Senior combinations are recorded per learner in Senior Pathways, not guessed from the junior-school list.
  if (/^Grade (10|11|12)$/.test(grade)) return [];
  return PRIMARY_GRADES.includes(grade) ? PRIMARY_SUBJECTS : JSS_SUBJECTS;
}

export function subjectsForStream(stream: string): Subject[] {
  return subjectsForGrade(curriculumGradeFor(stream));
}

/** KNEC competency rubric bands: EE / ME / AE / BE -> 4 / 3 / 2 / 1 points. */
export function rubricFor(score: number): { rubric: string; points: number } {
  if (score >= 80) return { rubric: 'EE', points: 4 };
  if (score >= 60) return { rubric: 'ME', points: 3 };
  if (score >= 40) return { rubric: 'AE', points: 2 };
  return { rubric: 'BE', points: 1 };
}

export const RUBRIC_LABELS: Record<string, string> = {
  EE: 'Exceeding Expectation',
  ME: 'Meeting Expectation',
  AE: 'Approaching Expectation',
  BE: 'Below Expectation',
};

export function gradeLevelForStream(stream: string): string {
  return curriculumGradeFor(stream);
}

/** Last 10 weekdays as ISO days (the current term register). */
export function termDays(): { iso: string; label: string }[] {
  const days: { iso: string; label: string }[] = [];
  const cursor = new Date();
  while (days.length < 10) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      const iso = cursor.toISOString().slice(0, 10);
      days.push({
        iso,
        label: cursor.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit' }),
      });
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return days.reverse();
}

export const PATHWAY_RULES: { id: string; name: string; subjects: string[]; blurb: string }[] = [
  {
    id: 'stem',
    name: 'STEM Pathway',
    subjects: ['math', 'isci', 'agri', 'ptech', 'math_p', 'env_p'],
    blurb: 'Recommended based on strong performance in Mathematics, Integrated Science, and Agriculture.',
  },
  {
    id: 'social',
    name: 'Social Sciences',
    subjects: ['sost', 'kis', 'eng', 'reled', 'kis_p', 'eng_p', 'rel_p'],
    blurb: 'Solid aptitude in Social Studies, Languages, and Religious Education.',
  },
  {
    id: 'arts',
    name: 'Arts & Sports Science',
    subjects: ['arts', 'crt_p', 'eng_p', 'kis_p'],
    blurb: 'Good creativity in Creative Arts and Sports activities.',
  },
];
export const SUBJECT_BY_ID = Object.fromEntries([...PRE_PRIMARY_SUBJECTS, ...PRIMARY_SUBJECTS, ...JSS_SUBJECTS].map(s => [s.id, s]));

/**
 * Verified weekly learning-area allocations from the published KICD/Ministry
 * designs. Null means the current subject mapping does not have a verified
 * allocation in the sources loaded for this app, so the teacher must choose.
 */
export const KICD_WEEKLY_LESSONS: Record<string, Record<string, number>> = {
  'Pre-Primary 1': { lang_pp: 5, math_pp: 5, env_pp: 5, psy_pp: 8, rel_pp: 1 },
  'Pre-Primary 2': { lang_pp: 5, math_pp: 5, env_pp: 5, psy_pp: 8, rel_pp: 1 },
  'Grade 1': { eng_p: 3, kis_p: 3, math_p: 5, env_p: 5, rel_p: 3, crt_p: 8 },
  'Grade 2': { eng_p: 3, kis_p: 3, math_p: 5, env_p: 5, rel_p: 3, crt_p: 8 },
  'Grade 3': { eng_p: 3, kis_p: 3, math_p: 5, env_p: 5, rel_p: 3, crt_p: 8 },
  // Upper-primary mapping: Creative Arts & Movement combines PHE, Art/Craft
  // and Music in the current ElimuTrack subject model (5 + 2 + 1).
  'Grade 4': { eng_p: 4, kis_p: 4, math_p: 5, env_p: 4, rel_p: 3, crt_p: 8 },
  'Grade 5': { eng_p: 4, kis_p: 4, math_p: 5, env_p: 4, rel_p: 3, crt_p: 8 },
  'Grade 6': { eng_p: 4, kis_p: 4, math_p: 5, env_p: 4, rel_p: 3, crt_p: 8 },
  'Grade 7': { eng: 5, kis: 4, math: 5, isci: 4, sost: 3, agri: 3, ptech: 4, reled: 3 },
  'Grade 8': { eng: 5, kis: 4, math: 5, isci: 4, sost: 3, agri: 3, ptech: 4, reled: 3 },
  'Grade 9': { eng: 5, kis: 4, math: 5, isci: 4, sost: 3, agri: 3, ptech: 4, reled: 3 },
};

export function recommendedLessonsPerWeek(grade: string, subjectId: string): number | null {
  return KICD_WEEKLY_LESSONS[curriculumGradeFor(grade)]?.[subjectId] ?? null;
}
