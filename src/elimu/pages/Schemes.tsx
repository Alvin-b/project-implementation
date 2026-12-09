// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarRange, Plus, Pencil, Trash2, BookOpen, FileText, Check, Sparkles, Download, Printer,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { Button } from '@/components/ui/button';
import { fitLessonCounts, orderCurriculum, parseBreakWeeks, teachingSlots } from '../lib/scheme-schedule';
import type { AppCtx } from '../lib/context';
import type { KicdDesign, SchemeRow } from '../lib/types';
import { STREAMS, subjectsForStream, SUBJECT_BY_ID, curriculumGradeFor, recommendedLessonsPerWeek } from '../lib/curriculum';
import {
  Panel, PageHeader, inputCls, selectCls, labelCls, btnPrimary, btnGhost,
  EmptyState, ErrorNote, Badge, Modal, Loading,
} from '../components/ui';

const defaultTerm = () => {
  const d = new Date();
  return `Term ${Math.min(3, Math.floor(d.getMonth() / 3) + 1)} ${d.getFullYear()}`;
};

const termLabel = (term: string) => term.replace(/\s+\d{4}$/, '').toUpperCase();

const gradeOf = (stream: string) => curriculumGradeFor(stream);
const normGrade = (g: string) => String(g || '').replace(/Grade\s*/i, 'Grade ').trim();
const canonicalStrand = (s: string) => {
  const label = String(s || '').trim().replace(/\s+/g, ' ');
  return label.toLowerCase() === 'measurements' ? 'Measurement' : label;
};
const designKey = (d: { strand: string; subStrand: string }) =>
  `${canonicalStrand(d.strand).toLowerCase()}::${String(d.subStrand || '').trim().toLowerCase()}`;
const hasSchemeContent = (d: KicdDesign) =>
  !!d && [d.outcomes, d.experiences].every((list) =>
    (list || []).some((item) => String(item).trim().length > 0),
  );
const detailScore = (d: KicdDesign) =>
  (d.outcomes || []).length * 3 + (d.experiences || []).length * 2 + (d.inquiry || []).length;
const curriculumCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const curriculumOrder = (a: string, b: string) => curriculumCollator.compare(String(a || ''), String(b || ''));


interface Draft {
  id?: string;
  stream: string;
  subjectId: string;
  term: string;
  week: number;
  lesson: number;
  strand: string;
  subStrand: string;
  outcomes: string;
  experiences: string;
  inquiry: string;
  resources: string;
  assessment: string;
  remarks: string;
}

export default function Schemes({ ctx }: { ctx: AppCtx }) {
  const streams = useMemo(
    () => (ctx.session.streams === null ? [...STREAMS] : ctx.session.streams),
    [ctx.session.streams],
  );

  const [rows, setRows] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStream, setFilterStream] = useState(streams[0] || STREAMS[0]);
  const [filterSubject, setFilterSubject] = useState(
    subjectsForStream(streams[0] || STREAMS[0])[0]?.id || '',
  );
  const [filterTerm, setFilterTerm] = useState(defaultTerm());
  const [lessonsPerWeek, setLessonsPerWeek] = useState(1);
  const [termWeeks, setTermWeeks] = useState(13);
  const [breakText, setBreakText] = useState('');
  const [firstLesson, setFirstLesson] = useState(1);
  const [lastLesson, setLastLesson] = useState(5);
  const [allocatedCounts, setAllocatedCounts] = useState<Record<string, number>>({});
  const [startWeek, setStartWeek] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const [apiDesigns, setApiDesigns] = useState<KicdDesign[]>([]);
  const [designsLoading, setDesignsLoading] = useState(false);
  const [staticCurriculum, setStaticCurriculum] = useState<Array<Record<string, any>>>([]);

  useEffect(() => {
    fetch('/cbc-curriculum.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        const records = Array.isArray(payload) ? payload : payload?.records;
        if (Array.isArray(records)) setStaticCurriculum(records);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ rows: SchemeRow[] }>('/api/schemes');
      setRows(res.rows);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load schemes of work');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const terms = useMemo(() => {
    const year = new Date().getFullYear();
    const standard = [1, 2, 3].flatMap((n) => [`Term ${n} ${year}`, `Term ${n} ${year + 1}`]);
    return [...new Set([defaultTerm(), ...standard, ...rows.map((r) => r.term)])]
      .filter(Boolean)
      .sort();
  }, [rows]);

  const subjects = subjectsForStream(filterStream);
  const subjectName = (id: string) => SUBJECT_BY_ID[id]?.name || id;
  const grade = gradeOf(filterStream);
  const recommendedLessons = recommendedLessonsPerWeek(grade, filterSubject);
  const scopeReady = !!filterStream && !!filterSubject && !!filterTerm;

  useEffect(() => {
    setLessonsPerWeek(recommendedLessons ?? 1);
    setTermWeeks(13);
    setBreakText('');
    setFirstLesson(1);
    setLastLesson(recommendedLessons ?? 1);
    setAllocatedCounts({});
    setStartWeek(1);
  }, [filterStream, filterSubject, recommendedLessons]);

  /* The API is seeded from the same bundle; the static asset is merged in so a
   * tenant whose D1 seed is still partial still sees every strand. */
  const subjectAliases = (id: string) => {
    const out = new Set<string>();
    const raw = String(id || '').trim().toLowerCase();
    if (!raw) return out;
    out.add(raw);
    const bare = raw.replace(/_p$/, '');
    out.add(bare);
    out.add(`${bare}_p`);
    const map: Record<string, string[]> = {
      math: ['math_p', 'mathematics'],
      mathematics: ['math_p', 'math'],
      math_pp: ['math_p', 'mathematics', 'mathematical_activities'],
      lang_pp: ['eng_p', 'english', 'english_activities', 'language_activities'],
      eng: ['eng_p', 'english', 'english_activities'],
      english: ['eng_p', 'eng', 'english_activities'],
      kis: ['kis_p', 'kiswahili', 'ksl'],
      kiswahili: ['kis_p', 'kis', 'ksl'],
      env: ['env_p', 'environmental', 'environmental_activities'],
      env_pp: ['env_p', 'environmental', 'environmental_activities'],
      crt: ['crt_p', 'arts', 'creative', 'creative_arts'],
      psy_pp: ['crt_p', 'arts', 'creative', 'creative_arts'],
      rel: ['rel_p', 'reled', 'cre', 'religious'],
      rel_pp: ['rel_p', 'reled', 'cre', 'religious', 'religious_education'],
      religious: ['rel_p', 'reled', 'cre'],
    };
    for (const key of [raw, bare]) for (const alt of map[key] || []) out.add(alt);
    return out;
  };

  const parseList = (v: any): string[] => {
    if (Array.isArray(v)) return v.filter(Boolean);
    if (typeof v === 'string') {
      try {
        const parsed = JSON.parse(v);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      } catch { return []; }
    }
    return [];
  };

  const buildStaticDesigns = useCallback((gradeName: string, subjectId: string): KicdDesign[] => {
    const aliases = subjectAliases(subjectId);
    const wanted = normGrade(gradeName);
    return staticCurriculum
      .filter((r) => normGrade(r?.grade) === wanted)
      .filter((r) => aliases.has(String(r?.subject_id || r?.subjectId || '').toLowerCase()))
      .map((r) => ({
        id: String(r?.id || ''),
        category: (r?.category === 'sne' ? 'sne' : 'regular') as 'regular' | 'sne',
        level: String(r?.level || ''),
        grade: String(r?.grade || ''),
        subjectId: String(r?.subject_id || r?.subjectId || ''),
        strand: String(r?.strand || ''),
        subStrand: String(r?.sub_strand || r?.subStrand || ''),
        outcomes: parseList(r?.outcomes),
        experiences: parseList(r?.experiences),
        competencies: parseList(r?.competencies),
        standards: parseList(r?.standards),
        inquiry: parseList(r?.inquiry),
        resources: parseList(r?.resources),
        assessment: parseList(r?.assessment),
        inclusive: String(r?.inclusive || ''),
        origin: (r?.origin === 'kicd' ? 'kicd' : r?.origin === 'sample' ? 'sample' : 'school') as 'kicd' | 'school' | 'sample',
        status: (r?.status === 'disabled' ? 'disabled' : 'active') as 'active' | 'disabled',
        sourceUrl: String(r?.source_url || r?.sourceUrl || ''),
        sourceTitle: String(r?.source_title || r?.sourceTitle || ''),
        versionLabel: String(r?.version_label || r?.versionLabel || ''),
        versionDate: String(r?.version_date || r?.versionDate || ''),
        lastCheckedAt: String(r?.last_checked_at || r?.lastCheckedAt || ''),
        suggestedLessons: r?.suggested_lessons == null ? null : Number(r.suggested_lessons),
        pageStart: r?.page_start == null ? null : Number(r.page_start),
      }));
  }, [staticCurriculum]);

  useEffect(() => {
    let cancelled = false;
    if (!scopeReady) {
      setApiDesigns([]);
      return;
    }
    setDesignsLoading(true);
    api.get<{ designs: KicdDesign[] }>(
      `/api/kicd?grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(filterSubject)}`,
    )
      .then((r) => { if (!cancelled) setApiDesigns(r.designs || []); })
      .catch(() => { if (!cancelled) setApiDesigns([]); })
      .finally(() => { if (!cancelled) setDesignsLoading(false); });
    return () => { cancelled = true; };
  }, [scopeReady, grade, filterSubject]);

  const allDesigns = useMemo(() => {
    const map = new Map<string, KicdDesign>();
    for (const raw of [...apiDesigns, ...buildStaticDesigns(grade, filterSubject)]) {
      if (!raw?.strand || !raw.subStrand || raw.status === 'disabled') continue;
      const d = { ...raw, strand: canonicalStrand(raw.strand) };
      const key = designKey(d);
      const existing = map.get(key);
      // An empty "Measurement / Mass" skeleton must never hide the complete
      // "Mass" record. Keep the record with the most curriculum detail.
      if (!existing || detailScore(d) > detailScore(existing)) map.set(key, d);
    }
    const sourcePositions = new Map(buildStaticDesigns(grade, filterSubject).map((d) => [designKey(d), d.pageStart]));
    return orderCurriculum([...map.values()].map((d) => ({ ...d, pageStart: sourcePositions.get(designKey(d)) ?? d.pageStart })), filterSubject);
  }, [apiDesigns, buildStaticDesigns, grade, filterSubject]);

  // Never offer a sub-strand that would create an empty LEARNING EXPERIENCES
  // (or specific outcome) cell. The complete records stay visible in KICD Designs.
  const designs = useMemo(() => allDesigns.filter(hasSchemeContent), [allDesigns]);
  const hiddenSkeletons = useMemo(() => allDesigns.filter((d) => !hasSchemeContent(d)), [allDesigns]);
  const hiddenSkeletonCount = hiddenSkeletons.length;

  const strandGroups = useMemo(() => {
    const map = new Map<string, KicdDesign[]>();
    for (const d of designs) {
      if (!map.has(d.strand)) map.set(d.strand, []);
      map.get(d.strand)?.push(d);
    }
    return [...map.entries()]
      .map(([strand, items]) => ({
        strand,
        items,
      }));
  }, [designs]);

  useEffect(() => { setSelectedKeys(new Set()); }, [filterStream, filterSubject, filterTerm]);

  const selectedDesigns = useMemo(
    () => designs.filter((d) => selectedKeys.has(designKey(d))),
    [designs, selectedKeys],
  );

  const suggestedCount = (d: KicdDesign) => Math.max(1, Math.round(Number(d.suggestedLessons) || 1));
  const lessonCount = (d: KicdDesign) => allocatedCounts[designKey(d)] ?? suggestedCount(d);
  const visible = useMemo(
    () => rows.filter((r) => r.stream === filterStream && r.subjectId === filterSubject && r.term === filterTerm),
    [rows, filterStream, filterSubject, filterTerm],
  );
  const existingKeys = new Set(visible.map(designKey));
  const rowHasDetail = (r: SchemeRow) => [r.outcomes, r.experiences, r.inquiry].some((v) => String(v || '').trim());
  const existingFilledKeys = new Set(visible.filter(rowHasDetail).map(designKey));
  const existingBlankKeys = new Set(visible.filter((r) => !rowHasDetail(r)).map(designKey));
  const newDesigns = selectedDesigns.filter((d) => !existingFilledKeys.has(designKey(d)) && !existingBlankKeys.has(designKey(d)));
  const repairDesigns = selectedDesigns.filter((d) => !existingFilledKeys.has(designKey(d)) && existingBlankKeys.has(designKey(d)));
  const totalLessons = newDesigns.reduce((n, d) => n + lessonCount(d), 0);
  const lastWeek = Math.min(40, startWeek + termWeeks - 1);
  const breakWeeks = parseBreakWeeks(breakText);
  const calendar = { startWeek, endWeek: lastWeek, firstLesson, lastLesson, lessonsPerWeek, breakWeeks: breakWeeks ?? [] };
  const allSlots = teachingSlots(calendar);
  const freeSlots = teachingSlots(calendar, visible.map((r) => ({ week: r.week, lesson: r.lesson || 1 })));
  const availableLessons = allSlots.length;
  const availableForNew = breakWeeks === null ? 0 : freeSlots.length;
  const occupiedLessons = availableLessons - freeSlots.length;
  const teachingWeeks = new Set(allSlots.map((s) => s.week)).size;
  const calendarError = breakWeeks === null ? 'Enter break week numbers or ranges, such as 8 or 8-9.' :
    !allSlots.length ? 'The teaching window has no lessons. Check the start, end and breaks.' : '';
  let previewCursor = 0;
  const placements = newDesigns.map((d) => {
    const count = lessonCount(d);
    const slots = freeSlots.slice(previewCursor, previewCursor + count);
    previewCursor += count;
    return { design: d, count, slots, overflow: count - slots.length };
  });
  const fitToTerm = () => {
    const counts = fitLessonCounts(newDesigns.map(suggestedCount), availableForNew);
    if (!counts) { ctx.toast('There must be at least one free lesson for every selected sub-strand.', 'err'); return; }
    setAllocatedCounts(Object.fromEntries(newDesigns.map((d, i) => [designKey(d), counts[i]])));
  };

  const toggleGroup = (group: { strand: string; items: KicdDesign[] }) => {
    const keys = group.items.map(designKey);
    const all = keys.every((k) => selectedKeys.has(k));
    const next = new Set(selectedKeys);
    for (const k of keys) {
      if (all) next.delete(k); else next.add(k);
    }
    setSelectedKeys(next);
  };

  const toggleDesign = (d: KicdDesign) => {
    const key = designKey(d);
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key); else next.add(key);
    setSelectedKeys(next);
  };

  const groupedOutcomes = (d: KicdDesign) => {
    const lines = (d.outcomes || []).map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return '';
    const hasStem = lines.some((l) => /^by the end/i.test(l));
    return `${hasStem ? '' : 'By the end of the lesson the learner should be able to:\n'}${lines.map((l) => `• ${l}`).join('\n')}`;
  };

  const groupedExperiences = (d: KicdDesign) => {
    const lines = (d.experiences || []).map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return '';
    const hasStem = lines.some((l) => /^the learner is guided/i.test(l));
    return `${hasStem ? '' : 'The learner is guided to:\n'}${lines.map((l) => `• ${l}`).join('\n')}`;
  };

  const generateScheme = async () => {
    if (!scopeReady) return;
    if (!selectedDesigns.length) {
      ctx.toast('Select at least one strand or sub-strand first');
      return;
    }
    if (calendarError) { ctx.toast(calendarError, 'err'); return; }
    if (!newDesigns.length && !repairDesigns.length) {
      ctx.toast('The selected sub-strands are already in this scheme'); return;
    }
    if (totalLessons > availableForNew) {
      ctx.toast(`${totalLessons - availableForNew} lessons do not fit. Adjust allocated lessons or use Fit to term.`, 'err'); return;
    }
    const contentFor = (d) => ({
      strand: d.strand, subStrand: d.subStrand, outcomes: groupedOutcomes(d), experiences: groupedExperiences(d),
      inquiry: (d.inquiry || []).filter(Boolean).join('\n'), resources: (d.resources || []).filter(Boolean).join(', '),
      assessment: (d.assessment || []).filter(Boolean).join(', '), remarks: '',
    });
    const rowsToCreate = placements.flatMap(({ design, slots }) => slots.map((slot) => ({ ...slot, ...contentFor(design) })));
    const repairRows = repairDesigns.flatMap((d) => {
      const existing = visible.find((r) => designKey(r) === designKey(d) && !rowHasDetail(r));
      return existing ? [{ week: existing.week, lesson: existing.lesson || 1, ...contentFor(d) }] : [];
    });
    setGenerating(true);
    setError('');
    try {
      const res = await api.post<{ created: number; skipped: number; repaired?: number }>('/api/schemes/bulk', {
        stream: filterStream,
        subjectId: filterSubject,
        term: filterTerm,
        rows: rowsToCreate,
        repairRows,
        calendar,
      });
      const parts: string[] = [];
      if (res.created) parts.push(`${res.created} lesson${res.created === 1 ? '' : 's'} added`);
      if (res.repaired) parts.push(`${res.repaired} existing blank row${res.repaired === 1 ? '' : 's'} filled`);
      if (!parts.length) parts.push('Nothing new to add');
      if (res.skipped) parts.push(`${res.skipped} occupied slot${res.skipped === 1 ? '' : 's'} skipped`);

      ctx.toast(parts.join(' · '));
      setSelectedKeys(new Set());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the scheme');
    } finally {
      setGenerating(false);
    }
  };

  const nextFreeSlot = (stream: string, subjectId: string, term: string) => {
    const used = new Set(
      rows.filter((r) => r.stream === stream && r.subjectId === subjectId && r.term === term)
        .map((r) => `${r.week}:${r.lesson || 1}`),
    );
    for (let week = 1; week <= 40; week++) {
      for (let lesson = 1; lesson <= 20; lesson++) {
        if (!used.has(`${week}:${lesson}`)) return { week, lesson };
      }
    }
    return { week: 1, lesson: 1 };
  };

  const openNew = () => {
    const slot = nextFreeSlot(filterStream, filterSubject, filterTerm);
    setModalError('');
    setDraft({
      stream: filterStream, subjectId: filterSubject, term: filterTerm,
      week: slot.week, lesson: slot.lesson,
      strand: '', subStrand: '', outcomes: '', experiences: '',
      inquiry: '', resources: '', assessment: '', remarks: '',
    });
  };

  const openEdit = (row: SchemeRow) => {
    setModalError('');
    setDraft({
      id: row.id, stream: row.stream, subjectId: row.subjectId, term: row.term,
      week: row.week, lesson: row.lesson || 1, strand: row.strand, subStrand: row.subStrand,
      outcomes: row.outcomes, experiences: row.experiences, inquiry: row.inquiry,
      resources: row.resources, assessment: row.assessment, remarks: row.remarks,
    });
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setModalError('');
    setError('');
    try {
      if (draft.id) {
        await api.put('/api/schemes', draft);
        ctx.toast('Scheme row updated');
      } else {
        await api.post('/api/schemes', draft);
        ctx.toast('Scheme row added');
      }
      setDraft(null);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Saving failed';
      setModalError(message);
      if (err instanceof ApiError && (err.code === 'DUPLICATE_WEEK' || err.code === 'DUPLICATE_LESSON') && !draft.id) {
        const slot = nextFreeSlot(draft.stream, draft.subjectId, draft.term);
        setDraft({ ...draft, week: slot.week, lesson: slot.lesson });
        setModalError(`${message} — moved to Week ${slot.week}, Lesson ${slot.lesson}; press Save again.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: SchemeRow) => {
    if (!window.confirm(`Delete week ${row.week}, lesson ${row.lesson || 1} for ${row.stream}?`)) return;
    try {
      await api.del('/api/schemes', { id: row.id });
      ctx.toast('Scheme row deleted');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const prepareLessonPlan = (row: SchemeRow) => {
    try { window.localStorage.setItem('elimutrack:schemeId', row.id); } catch {}
    ctx.navigate('lessonplans');
  };

  const recordLesson = (row: SchemeRow) => {
    try { window.localStorage.setItem('elimutrack:schemeId', row.id); } catch {}
    ctx.navigate('recordwork');
  };

  const [pipelineBusy, setPipelineBusy] = useState('');

  // One click: build the lesson plan from this scheme lesson (KICD outcomes,
  // inquiry question, resources and experiences), or log it as taught.
  const runPipeline = async (row: SchemeRow, step: 'plan' | 'taught') => {
    setPipelineBusy(`${step}:${row.id}`);
    try {
      await api.post(`/api/pipeline/${step}`, { schemeId: row.id });
      ctx.toast(step === 'plan'
        ? `Lesson plan ready for Week ${row.week}, Lesson ${row.lesson || 1}`
        : `Week ${row.week}, Lesson ${row.lesson || 1} marked as taught`, 'ok');
      await load();
    } catch (e) {
      ctx.toast(e instanceof ApiError ? e.message : 'Could not complete that step', 'err');
    } finally {
      setPipelineBusy('');
    }
  };

  const planAll = async () => {
    const pending = visible.filter((r) => !r.lessonPlanId);
    if (!pending.length) return;
    setPipelineBusy('plan:all');
    let made = 0;
    try {
      for (const row of pending) {
        await api.post('/api/pipeline/plan', { schemeId: row.id });
        made++;
      }
      ctx.toast(`${made} lesson plan${made === 1 ? '' : 's'} prepared from the scheme`, 'ok');
    } catch (e) {
      ctx.toast(`${made} prepared; then: ${e instanceof ApiError ? e.message : 'an error occurred'}`, 'err');
    } finally {
      setPipelineBusy('');
      await load();
    }
  };

  const schoolName = ctx.session.tenant?.name || 'SCHOOL NAME';
  const teacherName = ctx.session.staff?.name || ctx.session.user?.name || "TEACHER'S NAME";
  const schemeTitle = `${grade} ${subjectName(filterSubject)} schemes of work ${termLabel(filterTerm)}`;

  const sortedVisible = [...visible].sort((a, b) => a.week - b.week || (a.lesson || 1) - (b.lesson || 1));

  const downloadScheme = () => {
    const esc = (value: unknown) => String(value ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
    const head = [
      'WK', 'LSN', 'STRAND', 'SUB-STRAND', 'SPECIFIC LEARNING OUTCOME',
      'LEARNING EXPERIENCES', 'KEY INQUIRY QUESTION', 'LEARNING RESOURCES',
      'ASSESSMENT METHODS', 'REFL.',
    ];
    const body = sortedVisible.map((row) => [
      row.week, row.lesson || 1, row.strand, row.subStrand, row.outcomes,
      row.experiences, row.inquiry, row.resources, row.assessment, row.remarks,
    ].map((cell) => `<td>${esc(cell)}</td>`).join('')).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: landscape; margin: 10mm; }
      body { font-family: Arial, sans-serif; color: #000; }
      h2 { text-align: center; font-size: 14px; text-transform: uppercase; margin: 0 0 8px; }
      .meta { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 8px; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      th, td { border: 1px solid #000; padding: 3px; font-size: 8px; vertical-align: top; }
      th { background: #eee; font-weight: bold; text-align: left; }
    </style></head><body>
      <h2>${esc(schemeTitle)}</h2>
      <div class="meta"><span><strong>SCHOOL NAME:</strong> ${esc(schoolName)}</span><span><strong>TEACHER'S NAME:</strong> ${esc(teacherName)}</span></div>
      <table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
    </body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${schemeTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #scheme-print-area, #scheme-print-area * { visibility: visible !important; }
          #scheme-print-area { position: absolute; left: 0; top: 0; width: 100%; }
          #scheme-print-area table { min-width: 0 !important; width: 100% !important; border-collapse: collapse !important; }
          #scheme-print-area th, #scheme-print-area td {
            border: 1px solid #000 !important;
            background: #fff !important;
            color: #000 !important;
            font-size: 8px !important;
          }
          #scheme-print-area .scheme-doc-header { background: #fff !important; color: #000 !important; border: 0 !important; }
          .no-print { display: none !important; }
          @page { size: landscape; margin: 10mm; }
        }
      `}</style>
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Schemes of Work"
        sub="Choose the class, learning area and term, then select the strands you will cover"
        icon={<CalendarRange className="w-5 h-5" />}
        actions={
          <Button className={btnGhost} onClick={openNew}>
            <Plus className="w-4 h-4" /> Add one row manually
          </Button>
        }
      />

      {error && <ErrorNote message={error} />}

      <Panel title="1. Class, learning area and term" icon={<CalendarRange className="w-4 h-4" />}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <div>
            <label className={labelCls} htmlFor="sc-class">Grade / class</label>
            <select
              id="sc-class"
              className={selectCls}
              value={filterStream}
              onChange={(e) => {
                const stream = e.target.value;
                setFilterStream(stream);
                const nextSubjects = subjectsForStream(stream);
                if (!nextSubjects.some((s) => s.id === filterSubject)) {
                  setFilterSubject(nextSubjects[0]?.id || '');
                }
              }}
            >
              {streams.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-learning-area">Learning area</label>
            <select
              id="sc-learning-area"
              className={selectCls}
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
            >
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-term">Term</label>
            <select
              id="sc-term"
              className={selectCls}
              value={filterTerm}
              onChange={(e) => setFilterTerm(e.target.value)}
            >
              {terms.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-lpw">Lessons per week</label>
            <select
              id="sc-lpw"
              className={selectCls}
              value={lessonsPerWeek}
              onChange={(e) => { const n = Number(e.target.value); setLessonsPerWeek(n); setFirstLesson(Math.min(firstLesson, n)); setLastLesson(n); }}
            >
              {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <p className="mt-1 text-[10px] text-slate-500">
              {recommendedLessons ? `KICD recommends ${recommendedLessons} for ${grade} ${subjectName(filterSubject)}` : 'No verified KICD default for this learning area; choose your timetable value.'}
            </p>
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-weeks">Term length (weeks)</label>
            <input id="sc-weeks" type="number" min={1} max={40} className={inputCls} value={termWeeks} onChange={(e) => setTermWeeks(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-break-weeks">Break week positions</label>
            <input id="sc-break-weeks" className={inputCls} value={breakText} placeholder="e.g. 8, 12-13" onChange={(e) => setBreakText(e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-start">Start week</label>
            <input
              id="sc-start"
              type="number"
              min={1}
              max={40}
              className={inputCls}
              value={startWeek}
              onChange={(e) => setStartWeek(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
            />
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="sc-first-lesson">First teaching lesson</label><input id="sc-first-lesson" type="number" min={1} max={lessonsPerWeek} className={inputCls} value={firstLesson} onChange={(e) => setFirstLesson(Math.max(1, Math.min(lessonsPerWeek, Number(e.target.value) || 1)))} /></div>
          <div><label className={labelCls} htmlFor="sc-last-lesson">Last lesson in Week {lastWeek}</label><input id="sc-last-lesson" type="number" min={1} max={lessonsPerWeek} className={inputCls} value={lastLesson} onChange={(e) => setLastLesson(Math.max(1, Math.min(lessonsPerWeek, Number(e.target.value) || 1)))} /></div>
        </div>
        {calendarError && <ErrorNote message={calendarError} />}
        <p className="mt-3 text-[11px] text-slate-500">
          Weekly allocation is prefilled from the verified KICD timetable where available, but you can override it for your school. The initial term length is 13 weeks; set your school's actual term window. Breaks reserve their week positions.
        </p>
        <div className={`mt-3 rounded-xl border px-3 py-2 text-xs ${totalLessons > availableForNew ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200'}`}>
          <strong>{availableForNew}</strong> free lessons ({teachingWeeks} teaching weeks; {occupiedLessons} already occupied) · <strong>{totalLessons}</strong> selected · {totalLessons > availableForNew ? `${totalLessons - availableForNew} lessons over capacity` : `${availableForNew - totalLessons} lessons remaining`} · ending by Week {lastWeek}
        </div>
      </Panel>

      <Panel title="2. Select the strands to cover this term" icon={<BookOpen className="w-4 h-4" />}>
        {!scopeReady ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="Choose a class, learning area and term"
            hint="The strand list comes from the KICD curriculum design for that exact grade and subject."
          />
        ) : designsLoading ? (
          <Loading label={`Loading strands for ${grade} ${subjectName(filterSubject)}`} />
        ) : strandGroups.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="No curriculum strands found"
            hint={`There is no strand data for ${grade} ${subjectName(filterSubject)}. You can still add a row manually.`}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                {strandGroups.length} strand{strandGroups.length === 1 ? '' : 's'} · {designs.length} sub-strand{designs.length === 1 ? '' : 's'} for {grade} · {subjectName(filterSubject)}
              </p>
              <div className="flex gap-2">
                <Button
                  className={btnGhost}
                  onClick={() => setSelectedKeys(new Set(designs.map(designKey)))}
                >
                  Select all
                </Button>
                <Button className={btnGhost} onClick={() => setSelectedKeys(new Set())}>
                  Clear
                </Button>
              </div>
            </div>
            {hiddenSkeletonCount > 0 && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200">
                {hiddenSkeletonCount} curriculum entr{hiddenSkeletonCount === 1 ? 'y has' : 'ies have'} incomplete outcomes or learning experiences in the database, so {hiddenSkeletonCount === 1 ? 'it is' : 'they are'} hidden from this scheme builder to prevent blank LEARNING EXPERIENCES cells: {hiddenSkeletons.slice(0, 4).map((d) => `${d.subStrand} (${d.strand})`).join(', ')}{hiddenSkeletons.length > 4 ? ` and ${hiddenSkeletons.length - 4} more` : ''}. Add the missing curriculum detail in KICD Designs to make {hiddenSkeletonCount === 1 ? 'it' : 'them'} selectable.
              </p>
            )}

            {strandGroups.map((group) => {
              const keys = group.items.map(designKey);
              const allSelected = keys.every((k) => selectedKeys.has(k));
              const someSelected = keys.some((k) => selectedKeys.has(k));
              return (
                <div key={group.strand} className="rounded-2xl border border-slate-700 bg-slate-950 p-4">
                  <label className="flex cursor-pointer flex-wrap items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-indigo-500"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                      onChange={() => toggleGroup(group)}
                    />
                    <span className="text-sm font-semibold text-white">Strand: {group.strand}</span>
                    <Badge tone="bg-slate-500/10 text-slate-300 border-slate-500/30">
                      {group.items.length} sub-strand{group.items.length === 1 ? '' : 's'}
                    </Badge>
                  </label>
                  <div className="mt-3 grid gap-2 md:grid-cols-2">
                    {group.items.map((d) => {
                      const checked = selectedKeys.has(designKey(d));
                      return (
                        <label
                          key={designKey(d)}
                          className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors ${
                            checked
                              ? 'border-indigo-500/60 bg-indigo-500/5'
                              : 'border-slate-800 bg-slate-900/40 hover:border-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-500"
                            checked={checked}
                            onChange={() => toggleDesign(d)}
                          />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-slate-100">{d.subStrand}</span>
                            <span className="mt-1 block text-[10px] text-slate-500">
                              {lessonCount(d)} lesson{lessonCount(d) === 1 ? '' : 's'} suggested
                              {existingFilledKeys.has(designKey(d))
                                ? ' · already in scheme'
                                : existingBlankKeys.has(designKey(d))
                                  ? ' · will fill existing blank row(s)'
                                  : ''}
                            </span>
                            {d.outcomes?.length > 0 && (
                              <span className="mt-1 block line-clamp-2 text-[10px] leading-relaxed text-slate-400">
                                {d.outcomes.slice(0, 2).join('; ')}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-col gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-white">{selectedDesigns.length}</span> sub-strand{selectedDesigns.length === 1 ? '' : 's'} selected
                {' · '}
                <span className="font-semibold text-white">{totalLessons}</span> lesson{totalLessons === 1 ? '' : 's'}
                {existingKeys.size > 0 && (
                  <span className="text-slate-500">
                    {selectedDesigns.filter((d) => existingFilledKeys.has(designKey(d))).length > 0 && (
                      <> · {selectedDesigns.filter((d) => existingFilledKeys.has(designKey(d))).length} already in the scheme</>
                    )}
                    {selectedDesigns.filter((d) => existingBlankKeys.has(designKey(d))).length > 0 && (
                      <> · {selectedDesigns.filter((d) => existingBlankKeys.has(designKey(d))).length} will fill existing blank rows</>
                    )}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={fitToTerm} disabled={!newDesigns.length || !!calendarError || availableForNew < newDesigns.length}>Fit to term</Button>
                <Button variant="ghost" onClick={() => setAllocatedCounts({})} disabled={!Object.keys(allocatedCounts).length}>Reset suggested counts</Button>
              </div>
              <Button
                className={btnPrimary}
                onClick={() => void generateScheme()}
                disabled={generating || loading || designsLoading || !!calendarError || selectedDesigns.length === 0 || totalLessons > availableForNew}
              >
                <Sparkles className="w-4 h-4" />
                {generating ? 'Building scheme…' : 'Generate scheme of work'}
              </Button>
            </div>
            {placements.length > 0 && <div className="space-y-3">
              <h3 className="text-sm font-semibold">Lesson allocation</h3>
              {placements.map(({ design: d, count, slots, overflow }) => <div key={designKey(d)} className="grid gap-2 border-b border-border py-3 sm:grid-cols-[1fr_100px_1fr]">
                <div className="text-xs"><strong>{d.strand} / {d.subStrand}</strong><div className="text-muted-foreground">{suggestedCount(d)} suggested</div></div>
                <div><label className={labelCls} htmlFor={`allocation-${d.id}`}>Allocated lessons</label><input id={`allocation-${d.id}`} type="number" min={1} max={800} className={inputCls} value={count} onChange={(e) => setAllocatedCounts({ ...allocatedCounts, [designKey(d)]: Math.max(1, Math.min(800, Math.round(Number(e.target.value) || 1))) })} /></div>
                <div className="text-xs">{slots.length ? `Week ${slots[0].week} Lesson ${slots[0].lesson} – Week ${slots.at(-1).week} Lesson ${slots.at(-1).lesson}` : 'No free slot'}{overflow > 0 && <div className="text-destructive">{overflow} unallocated lessons</div>}</div>
              </div>)}
            </div>}
          </div>
        )}
      </Panel>

      <Panel
        title={`3. ${schemeTitle}`}
        icon={<FileText className="w-4 h-4" />}
        right={visible.length > 0 ? (
          <div className="flex flex-wrap gap-2 no-print">
            <Button className={btnGhost} onClick={downloadScheme}>
              <Download className="w-3.5 h-3.5" /> Download Word
            </Button>
            <Button className={btnGhost} onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
          </div>
        ) : undefined}
      >
        {loading ? (
          <Loading label="Loading scheme" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<CalendarRange className="w-6 h-6" />}
            title="Nothing in this scheme yet"
            hint="Select the strands above and generate the scheme, or add one row manually."
          />
        ) : (
          <div id="scheme-print-area" className="space-y-3">
            <div className="scheme-doc-header rounded-xl border border-slate-700 bg-white px-4 py-3 text-slate-900">
              <h2 className="text-center text-sm font-bold uppercase tracking-wide">
                {grade} {subjectName(filterSubject)} schemes of work {termLabel(filterTerm)}
              </h2>
              <div className="mt-2 grid gap-1 text-[11px] sm:grid-cols-2">
                <div><span className="font-semibold">SCHOOL NAME: </span>{schoolName}</div>
                <div><span className="font-semibold">TEACHER&apos;S NAME: </span>{teacherName}</div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-700">
              <table className="w-full min-w-[1180px] border-collapse text-[10px] leading-snug">
                <thead>
                  <tr className="bg-slate-900 text-slate-300">
                    <th className="border border-slate-700 px-2 py-2 text-center font-semibold">WK</th>
                    <th className="border border-slate-700 px-2 py-2 text-center font-semibold">LSN</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">STRAND</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">SUB-STRAND</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">SPECIFIC LEARNING OUTCOME</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">LEARNING EXPERIENCES</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">KEY INQUIRY QUESTION</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">LEARNING RESOURCES</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">ASSESSMENT METHODS</th>
                    <th className="border border-slate-700 px-2 py-2 text-left font-semibold">REFL.</th>
                    <th className="no-print border border-slate-700 px-2 py-2 text-center font-semibold">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedVisible.map((row) => (
                      <tr key={row.id} className="align-top even:bg-slate-900/30">
                        <td className="border border-slate-700 px-2 py-2 text-center font-semibold text-slate-200">{row.week}</td>
                        <td className="border border-slate-700 px-2 py-2 text-center text-slate-300">{row.lesson || 1}</td>
                        <td className="border border-slate-700 px-2 py-2 font-medium text-slate-200">{row.strand}</td>
                        <td className="border border-slate-700 px-2 py-2 text-slate-300">{row.subStrand}</td>
                        <td className="border border-slate-700 px-2 py-2 whitespace-pre-line text-slate-300">{row.outcomes}</td>
                        <td className="border border-slate-700 px-2 py-2 whitespace-pre-line text-slate-300">{row.experiences}</td>
                        <td className="border border-slate-700 px-2 py-2 whitespace-pre-line text-slate-300">{row.inquiry}</td>
                        <td className="border border-slate-700 px-2 py-2 text-slate-300">{row.resources}</td>
                        <td className="border border-slate-700 px-2 py-2 text-slate-300">{row.assessment}</td>
                        <td className="border border-slate-700 px-2 py-2 whitespace-pre-line text-slate-300">{row.remarks}</td>
                        <td className="no-print border border-slate-700 px-2 py-2">
                          <div className="flex flex-col gap-1">
                            {!row.lessonPlanId && (
                              <Button className={btnGhost} disabled={!!pipelineBusy} onClick={() => void runPipeline(row, 'plan')} title="Build the lesson plan from this scheme lesson">
                                <Sparkles className="w-3 h-3" /> {pipelineBusy === `plan:${row.id}` ? 'Preparing…' : 'Auto plan'}
                              </Button>
                            )}
                            {!row.recordOfWorkId && (
                              <Button className={btnGhost} disabled={!!pipelineBusy} onClick={() => void runPipeline(row, 'taught')} title="Log this lesson in the record of work as taught today">
                                <Check className="w-3 h-3" /> {pipelineBusy === `taught:${row.id}` ? 'Saving…' : 'Mark taught'}
                              </Button>
                            )}
                            <Button className={btnGhost} onClick={() => prepareLessonPlan(row)} title="Prepare lesson plan">
                              <BookOpen className="w-3 h-3" /> {row.lessonPlanId ? 'Open plan' : 'Plan'}
                            </Button>
                            <Button className={btnGhost} onClick={() => recordLesson(row)} title="Record work">
                              <FileText className="w-3 h-3" /> {row.recordOfWorkId ? 'Edit R.O.W' : 'Record'}
                            </Button>
                            <Button className={btnGhost} onClick={() => openEdit(row)}>
                              <Pencil className="w-3 h-3" /> Edit
                            </Button>
                            <Button className={btnGhost} onClick={() => void remove(row)}>
                              <Trash2 className="w-3 h-3" /> Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="no-print flex flex-wrap gap-2 text-[10px] text-slate-500">
              <span>{visible.length} row{visible.length === 1 ? '' : 's'}</span>
              <span>·</span>
              <span>{visible.filter((r) => r.lessonPlanId).length} with lesson plans</span>
              <span>·</span>
              <span>{visible.filter((r) => r.recordOfWorkId).length} recorded as taught</span>
              {visible.some((r) => !r.lessonPlanId) && (
                <Button className={`${btnGhost} no-print`} disabled={!!pipelineBusy} onClick={() => void planAll()}>
                  <Sparkles className="w-3 h-3" /> {pipelineBusy === 'plan:all' ? 'Preparing plans…' : 'Auto-plan all lessons'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Modal
        open={!!draft}
        onClose={() => { setDraft(null); setModalError(''); }}
        title={draft?.id ? 'Edit scheme row' : 'New scheme row'}
      >
        {draft && (
          <div className="space-y-4">
            {modalError && <ErrorNote message={modalError} />}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="sc-stream">Class</label>
                <select
                  id="sc-stream"
                  className={selectCls}
                  value={draft.stream}
                  onChange={(e) => {
                    const stream = e.target.value;
                    const next = subjectsForStream(stream);
                    const subjectId = next.some((s) => s.id === draft.subjectId) ? draft.subjectId : next[0]?.id || '';
                    setDraft({ ...draft, stream, subjectId });
                  }}
                >
                  {streams.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="sc-subject">Learning area</label>
                <select
                  id="sc-subject"
                  className={selectCls}
                  value={draft.subjectId}
                  onChange={(e) => setDraft({ ...draft, subjectId: e.target.value })}
                >
                  {subjectsForStream(draft.stream).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="sc-term">Term</label>
                <input id="sc-term" className={inputCls} value={draft.term}
                  onChange={(e) => setDraft({ ...draft, term: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls} htmlFor="sc-week">Week</label>
                  <input id="sc-week" type="number" min={1} max={40} className={inputCls} value={draft.week}
                    onChange={(e) => setDraft({ ...draft, week: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="sc-lsn">LSN</label>
                  <input id="sc-lsn" type="number" min={1} max={20} className={inputCls} value={draft.lesson}
                    onChange={(e) => setDraft({ ...draft, lesson: Number(e.target.value) })} />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {([
                ['strand', 'Strand'],
                ['subStrand', 'Sub-strand'],
                ['outcomes', 'Specific learning outcome'],
                ['experiences', 'Learning experiences'],
                ['inquiry', 'Key inquiry question'],
                ['resources', 'Learning resources'],
                ['assessment', 'Assessment methods'],
                ['remarks', 'Reflection (Refl.)'],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <label className={labelCls} htmlFor={`sc-${key}`}>{label}</label>
                  <textarea
                    id={`sc-${key}`}
                    className={`${inputCls} min-h-[60px] leading-relaxed`}
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>

            <Button className={`${btnPrimary} w-full justify-center`} onClick={() => void save()} disabled={saving}>
              <Check className="w-4 h-4" /> {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add to scheme'}
            </Button>
          </div>
        )}
      </Modal>
    </div>
    </>
  );
}
