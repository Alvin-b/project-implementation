// @ts-nocheck
// Client-side definitions for the CBC extension modules (stored in cbc_records).

export const CORE_COMPETENCIES = [
  { id: 'communication', label: 'Communication & Collaboration' },
  { id: 'critical', label: 'Critical Thinking & Problem Solving' },
  { id: 'creativity', label: 'Creativity & Imagination' },
  { id: 'citizenship', label: 'Citizenship' },
  { id: 'digital', label: 'Digital Literacy' },
  { id: 'learning', label: 'Learning to Learn' },
  { id: 'selfefficacy', label: 'Self-Efficacy' },
];

export const NATIONAL_VALUES = [
  { id: 'love', label: 'Love' },
  { id: 'responsibility', label: 'Responsibility' },
  { id: 'respect', label: 'Respect' },
  { id: 'unity', label: 'Unity' },
  { id: 'peace', label: 'Peace' },
  { id: 'patriotism', label: 'Patriotism' },
  { id: 'integrity', label: 'Integrity' },
  { id: 'socialjustice', label: 'Social Justice' },
];

export const LEVELS = ['EE', 'ME', 'AE', 'BE'];
export const LEVEL_LABELS = { EE: 'Exceeding Expectations', ME: 'Meeting Expectations', AE: 'Approaching Expectations', BE: 'Below Expectations' };
export const TERMS = ['Term 1', 'Term 2', 'Term 3'];
export const ASSESSMENT_TOOLS = ['Observation schedule', 'Checklist', 'Rating scale', 'Rubric', 'Project', 'Journal', 'Oral / aural task', 'Anecdotal record', 'Portfolio'];

export interface FieldDef {
  key: string;            // 'title' | 'day' | 'term' | 'learner' | 'stream' | 'file' or a data.* key
  label: string;
  type: 'learner' | 'stream' | 'text' | 'textarea' | 'select' | 'number' | 'date' | 'term' | 'file';
  options?: string[];
  required?: boolean;
  list?: boolean;         // show in the records table
}

export interface ModuleDef {
  id: string;
  title: string;
  sub: string;
  addLabel: string;
  fields: FieldDef[];
}

const learner: FieldDef = { key: 'learner', label: 'Learner', type: 'learner', required: true, list: true };
const day = (label = 'Date'): FieldDef => ({ key: 'day', label, type: 'date', list: true });
const term: FieldDef = { key: 'term', label: 'Term', type: 'term', list: true };

export const MODULES: Record<string, ModuleDef> = {
  portfolio: {
    id: 'portfolio', title: 'Learner Portfolios', sub: 'Photos, project work and audio kept as evidence of learning per strand',
    addLabel: 'Add evidence',
    fields: [learner,
      { key: 'title', label: 'Evidence title', type: 'text', required: true, list: true },
      { key: 'subject', label: 'Learning area', type: 'text', list: true },
      { key: 'strand', label: 'Strand / sub-strand', type: 'text', list: true },
      { key: 'outcome', label: 'Specific learning outcome', type: 'textarea' },
      { key: 'tool', label: 'Evidence tool', type: 'select', options: ASSESSMENT_TOOLS, list: true },
      { key: 'competency', label: 'Competency evidenced', type: 'select', options: CORE_COMPETENCIES.map((x) => x.label), list: true },
      { key: 'value', label: 'Value evidenced', type: 'select', options: NATIONAL_VALUES.map((x) => x.label), list: true },
      day(), { key: 'note', label: 'Teacher comment', type: 'textarea' },
      { key: 'reflection', label: 'Learner reflection', type: 'textarea' },
      { key: 'nextStep', label: 'Next learning step / intervention', type: 'textarea' },
      { key: 'consent', label: 'Evidence consent', type: 'select', options: ['Not required', 'Parent/guardian consent recorded', 'Consent pending'] },
      { key: 'file', label: 'File (photo, audio, PDF — up to 5 MB)', type: 'file' }],
  },
  competencies: {
    id: 'competencies', title: 'Core Competencies', sub: 'Record evidence-based competency observations for individual learners',
    addLabel: 'Add competency evidence',
    fields: [learner,
      { key: 'subject', label: 'Learning area / context', type: 'text', required: true, list: true },
      { key: 'strand', label: 'Strand', type: 'text', list: true },
      { key: 'subStrand', label: 'Sub-strand / outcome', type: 'text', list: true },
      { key: 'competency', label: 'Core competency', type: 'select', options: CORE_COMPETENCIES.map((x) => x.label), required: true, list: true },
      { key: 'level', label: 'Performance level', type: 'select', options: LEVELS, required: true, list: true },
      { key: 'tool', label: 'Evidence tool', type: 'select', options: ASSESSMENT_TOOLS, required: true, list: true },
      { key: 'evidence', label: 'Evidence observed', type: 'textarea', required: true },
      { key: 'feedback', label: 'Feedback given', type: 'textarea' },
      { key: 'reflection', label: 'Learner reflection', type: 'textarea' },
      { key: 'nextStep', label: 'Next learning step', type: 'textarea' },
      day(), term],
  },
  values: {
    id: 'values', title: 'Values & Character', sub: 'Capture observable evidence of national values and ethical citizenship',
    addLabel: 'Add values observation',
    fields: [learner,
      { key: 'value', label: 'National value', type: 'select', options: NATIONAL_VALUES.map((x) => x.label), required: true, list: true },
      { key: 'context', label: 'Context / activity', type: 'text', required: true, list: true },
      { key: 'level', label: 'Performance level', type: 'select', options: LEVELS, required: true, list: true },
      { key: 'tool', label: 'Evidence tool', type: 'select', options: ASSESSMENT_TOOLS, required: true, list: true },
      { key: 'evidence', label: 'Evidence observed', type: 'textarea', required: true },
      { key: 'feedback', label: 'Feedback given', type: 'textarea' },
      { key: 'reflection', label: 'Learner reflection', type: 'textarea' },
      { key: 'nextStep', label: 'Next learning step', type: 'textarea' },
      day(), term],
  },
  sba: {
    id: 'sba', title: 'KNEC School-Based Assessment', sub: 'KPSEA (Grade 6) and KJSEA (Grade 9) SBA tasks and projects, exportable for the KNEC portal',
    addLabel: 'Record SBA task',
    fields: [learner,
      { key: 'assessment', label: 'Assessment', type: 'select', options: ['KPSEA (Grade 6)', 'KJSEA (Grade 9)', 'Grade 7 SBA', 'Grade 8 SBA', 'Grade 4/5 SBA'], required: true, list: true },
      { key: 'subject', label: 'Learning area', type: 'text', required: true, list: true },
      { key: 'title', label: 'Task / project', type: 'text', required: true, list: true },
      term, { key: 'score', label: 'Score (0–100)', type: 'number', required: true, list: true }],
  },
  csl: {
    id: 'csl', title: 'Community Service Learning', sub: 'Junior School CSL projects: group, activity, reflections and assessment',
    addLabel: 'Add CSL project',
    fields: [{ key: 'stream', label: 'Class', type: 'stream', required: true, list: true },
      { key: 'title', label: 'Project', type: 'text', required: true, list: true },
      { key: 'members', label: 'Group members (one per line)', type: 'textarea', list: true },
      { key: 'activity', label: 'Activities carried out', type: 'textarea' },
      { key: 'reflection', label: 'Learner reflections', type: 'textarea' },
      { key: 'level', label: 'Assessment', type: 'select', options: LEVELS, list: true }, term],
  },
  preprimary: {
    id: 'preprimary', title: 'Pre-Primary (PP1 / PP2)', sub: 'Early-years activity areas assessed through observation checklists',
    addLabel: 'Add checklist entry',
    fields: [learner,
      { key: 'area', label: 'Activity area', type: 'select', options: ['Language Activities', 'Mathematical Activities', 'Environmental Activities', 'Psychomotor & Creative Activities', 'Religious Education Activities'], required: true, list: true },
      { key: 'title', label: 'Skill observed', type: 'text', required: true, list: true },
      { key: 'rating', label: 'Observed', type: 'select', options: ['Consistently', 'Sometimes', 'Not yet'], required: true, list: true },
      term, { key: 'note', label: 'Note', type: 'textarea' }],
  },
  senior: {
    id: 'senior', title: 'Senior School Pathways', sub: 'Grades 10–12 pathway, track, subject combination and Grade 9 placement',
    addLabel: 'Record pathway',
    fields: [learner,
      { key: 'pathway', label: 'Pathway', type: 'select', options: ['STEM', 'Social Sciences', 'Arts & Sports Science'], required: true, list: true },
      { key: 'track', label: 'Track', type: 'text', list: true },
      { key: 'title', label: 'Subject combination', type: 'text', required: true, list: true },
      { key: 'placement', label: 'Placed school (from Grade 9 placement)', type: 'text', list: true },
      { key: 'status', label: 'Placement status', type: 'select', options: ['Placed', 'Reported', 'Transfer requested', 'Pending'], list: true }],
  },
  sne: {
    id: 'sne', title: 'Special Needs (IEPs)', sub: 'Individual education plans linked to the SNE curriculum designs',
    addLabel: 'New IEP',
    fields: [learner,
      { key: 'need', label: 'Area of need', type: 'select', options: ['Learning disability', 'Visual impairment', 'Hearing impairment', 'Physical disability', 'Autism', 'Intellectual disability', 'Gifted & talented', 'Other'], required: true, list: true },
      { key: 'title', label: 'Main goal', type: 'text', required: true, list: true },
      { key: 'accommodations', label: 'Accommodations & support', type: 'textarea' },
      { key: 'progress', label: 'Progress notes', type: 'textarea' },
      day('Next review'), term],
  },
  clubs: {
    id: 'clubs', title: 'Clubs, Games & PE', sub: 'Co-curricular participation and achievements',
    addLabel: 'Add activity',
    fields: [learner,
      { key: 'kind', label: 'Type', type: 'select', options: ['Club', 'Society', 'Game / Sport', 'PE', 'Music / Drama'], required: true, list: true },
      { key: 'title', label: 'Activity', type: 'text', required: true, list: true },
      { key: 'role', label: 'Role', type: 'text', list: true },
      { key: 'achievement', label: 'Achievement', type: 'text', list: true }, day()],
  },
  textbooks: {
    id: 'textbooks', title: 'Textbooks', sub: 'Books issued to learners and learner-to-book ratios',
    addLabel: 'Issue book',
    fields: [learner,
      { key: 'subject', label: 'Learning area', type: 'text', required: true, list: true },
      { key: 'title', label: 'Book title', type: 'text', required: true, list: true },
      { key: 'copy', label: 'Copy / serial no.', type: 'text', list: true },
      day('Issued on'),
      { key: 'status', label: 'Status', type: 'select', options: ['Issued', 'Returned', 'Lost'], required: true, list: true }],
  },
  capitation: {
    id: 'capitation', title: 'Capitation', sub: 'Government capitation received and spent by vote head',
    addLabel: 'Add entry',
    fields: [{ key: 'kind', label: 'Entry', type: 'select', options: ['Received', 'Spent'], required: true, list: true },
      { key: 'title', label: 'Description', type: 'text', required: true, list: true },
      { key: 'votehead', label: 'Vote head', type: 'select', options: ['Tuition', 'Operations', 'Infrastructure', 'Textbooks', 'Exams', 'Activity', 'Other'], list: true },
      { key: 'amount', label: 'Amount (KES)', type: 'number', required: true, list: true }, day(), term],
  },
  discipline: {
    id: 'discipline', title: 'Discipline', sub: 'Incidents, action taken and guardian contact',
    addLabel: 'Record incident',
    fields: [learner, day(),
      { key: 'title', label: 'Incident', type: 'text', required: true, list: true },
      { key: 'action', label: 'Action taken', type: 'textarea', list: true },
      { key: 'informed', label: 'Guardian informed', type: 'select', options: ['Yes', 'No'], list: true }],
  },
  health: {
    id: 'health', title: 'Health Records', sub: 'Sick-bay visits, conditions and referrals',
    addLabel: 'Record visit',
    fields: [learner, day(),
      { key: 'title', label: 'Complaint / condition', type: 'text', required: true, list: true },
      { key: 'treatment', label: 'Treatment / first aid', type: 'textarea', list: true },
      { key: 'referred', label: 'Referred', type: 'select', options: ['No', 'Yes — health facility', 'Yes — sent home'], list: true }],
  },
  feeding: {
    id: 'feeding', title: 'School Feeding', sub: 'Daily meals served per class',
    addLabel: 'Record meal',
    fields: [{ key: 'stream', label: 'Class', type: 'stream', required: true, list: true }, day(),
      { key: 'title', label: 'Meal', type: 'select', options: ['Breakfast', 'Porridge', 'Lunch', 'Supper'], required: true, list: true },
      { key: 'served', label: 'Learners served', type: 'number', required: true, list: true },
      { key: 'note', label: 'Notes', type: 'text', list: true }],
  },
};

export const BASE_KEYS = ['title', 'day', 'term', 'learner', 'stream', 'file'];

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
