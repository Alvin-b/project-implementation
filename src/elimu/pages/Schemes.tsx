// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarRange, Plus, Pencil, Trash2, BookOpen, FileText, Check, Sparkles, Download, Printer,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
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
  const [breakWeeks, setBreakWeeks] = useState(0);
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
    setBreakWeeks(0);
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
    return [...map.values()].sort((a, b) =>
      curriculumOrder(a.strand, b.strand) || curriculumOrder(a.subStrand, b.subStrand),
    );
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
      map.get(d.strand)!.push(d);
    }
    return [...map.entries()]
      .map(([strand, items]) => ({
        strand,
        items: [...items].sort((a, b) => curriculumOrder(a.subStrand, b.subStrand)),
      }))
      .sort((a, b) => curriculumOrder(a.strand, b.strand));
  }, [designs]);

  useEffect(() => { setSelectedKeys(new Set()); }, [filterStream, filterSubject, filterTerm]);

  const selectedDesigns = useMemo(
    () => designs.filter((d) => selectedKeys.has(designKey(d))),
    [designs, selectedKeys],
  );

  const lessonCount = (d: KicdDesign) =>
    Math.max(1, Math.min(20, Number(d.suggestedLessons) || 1));

  const totalLessons = useMemo(
    () => selectedDesigns.reduce((n, d) => n + lessonCount(d), 0),
    [selectedDesigns],
  );
  const teachingWeeks = Math.max(0, termWeeks - breakWeeks);
  const availableLessons = teachingWeeks * lessonsPerWeek;
  const lastWeek = startWeek + Math.max(0, teachingWeeks - 1);

  const visible = useMemo(
    () => rows.filter((r) => r.stream === filterStream && r.subjectId === filterSubject && r.term === filterTerm),
    [rows, filterStream, filterSubject, filterTerm],
  );
  const occupiedLessons = visible.filter((r) => r.week >= startWeek && r.week <= lastWeek).length;
  const availableForNew = Math.max(0, availableLessons - occupiedLessons);

  const existingKeys = useMemo(
    () => new Set(visible.map((r) => `${r.strand}::${r.subStrand}`)),
    [visible],
  );
  const rowHasDetail = (r: SchemeRow) =>
    [r.outcomes, r.experiences, r.inquiry].some((value) => String(value || '').trim().length > 0);
  const existingFilledKeys = useMemo(
    () => new Set(visible.filter(rowHasDetail).map((r) => `${r.strand}::${r.subStrand}`)),
    [visible],
  );
  const existingBlankKeys = useMemo(
    () => new Set(visible.filter((r) => !rowHasDetail(r)).map((r) => `${r.strand}::${r.subStrand}`)),
    [visible],
  );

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
    const newDesigns = selectedDesigns.filter((d) => !existingFilledKeys.has(designKey(d)));
    if (!newDesigns.length) {
      ctx.toast('The selected sub-strands are already in this scheme');
      return;
    }
    const rowsToCreate: Array<Record<string, string | number>> = [];
    let week = Math.max(1, startWeek);
    let lesson = 1;
    let overflow = false;
    for (const d of newDesigns) {
      const count = lessonCount(d);
      for (let i = 0; i < count; i++) {
        if (week > lastWeek || week > 40) { overflow = true; break; }
        rowsToCreate.push({
          week,
          lesson,
          strand: d.strand,
          subStrand: d.subStrand,
          outcomes: groupedOutcomes(d),
          experiences: groupedExperiences(d),
          inquiry: (d.inquiry || []).filter(Boolean).join('\n'),
          resources: (d.resources || []).filter(Boolean).join(', '),
          assessment: (d.assessment || []).filter(Boolean).join(', '),
          remarks: '',
        });
        lesson += 1;
        if (lesson > lessonsPerWeek) { lesson = 1; week += 1; }
      }
      if (overflow) break;
    }
    if (totalLessons > availableForNew) {
      ctx.toast(`The selected content needs ${totalLessons} lessons, but only ${availableForNew} free lessons remain in this teaching window. Reduce the scope or increase the teaching weeks.`);
      return;
    }
    if (!rowsToCreate.length) {
      ctx.toast('No free weeks left from the selected start week');
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const res = await api.post<{ created: number; skipped: number; repaired?: number }>('/api/schemes/bulk', {
        stream: filterStream,
        subjectId: filterSubject,
        term: filterTerm,
        rows: rowsToCreate,
      });
      const parts: string[] = [];
      if (res.created) parts.push(`${res.created} lesson${res.created === 1 ? '' : 's'} added`);
      if (res.repaired) parts.push(`${res.repaired} existing blank row${res.repaired === 1 ? '' : 's'} filled`);
      if (!parts.length) parts.push('Nothing new to add');
      if (res.skipped) parts.push(`${res.skipped} occupied slot${res.skipped === 1 ? '' : 's'} skipped`);
      if (overflow) parts.push('some content did not fit before week 40');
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
          <button className={btnGhost} onClick={openNew}>
            <Plus className="w-4 h-4" /> Add one row manually
          </button>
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
              onChange={(e) => setLessonsPerWeek(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <p className="mt-1 text-[10px] text-slate-500">
              {recommendedLessons ? `KICD recommends ${recommendedLessons} for ${grade} ${subjectName(filterSubject)}` : 'No verified KICD default for this learning area; choose your timetable value.'}
            </p>
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-weeks">Teaching weeks</label>
            <input id="sc-weeks" type="number" min={1} max={40} className={inputCls} value={termWeeks} onChange={(e) => setTermWeeks(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sc-break-weeks">Break weeks</label>
            <input id="sc-break-weeks" type="number" min={0} max={termWeeks - 1} className={inputCls} value={breakWeeks} onChange={(e) => setBreakWeeks(Math.max(0, Math.min(Math.max(0, termWeeks - 1), Number(e.target.value) || 0)))} />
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
        <p className="mt-3 text-[11px] text-slate-500">
          Weekly allocation is prefilled from the verified KICD timetable where available, but you can override it for your school. Break weeks are removed from capacity; selected content must fit before it can be generated.
        </p>
        <div className={`mt-3 rounded-xl border px-3 py-2 text-xs ${totalLessons > availableForNew ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200'}`}>
          <strong>{availableForNew}</strong> free lessons ({teachingWeeks} teaching weeks × {lessonsPerWeek}; {occupiedLessons} already occupied) · <strong>{totalLessons}</strong> selected · {totalLessons > availableForNew ? `${totalLessons - availableForNew} lessons over capacity` : `${availableForNew - totalLessons} lessons remaining`} · ending by Week {lastWeek}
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
                <button
                  className={btnGhost}
                  onClick={() => setSelectedKeys(new Set(designs.map(designKey)))}
                >
                  Select all
                </button>
                <button className={btnGhost} onClick={() => setSelectedKeys(new Set())}>
                  Clear
                </button>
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
              {selectedDesigns.length > 0 && (
                <div className="max-h-28 overflow-y-auto text-[10px] text-slate-400 sm:max-w-md">
                  <p className="mb-1 font-semibold text-slate-300">Placement preview</p>
                  {selectedDesigns.slice(0, 6).map((d) => <div key={designKey(d)}>{d.subStrand}: {lessonCount(d)} lesson{lessonCount(d) === 1 ? '' : 's'}</div>)}
                  {selectedDesigns.length > 6 && <div>…and {selectedDesigns.length - 6} more</div>}
                </div>
              )}
              <button
                className={btnPrimary}
                onClick={() => void generateScheme()}
                disabled={generating || selectedDesigns.length === 0 || totalLessons > availableForNew}
              >
                <Sparkles className="w-4 h-4" />
                {generating ? 'Building scheme…' : 'Generate scheme of work'}
              </button>
            </div>
          </div>
        )}
      </Panel>

      <Panel
        title={`3. ${schemeTitle}`}
        icon={<FileText className="w-4 h-4" />}
        right={visible.length > 0 ? (
          <div className="flex flex-wrap gap-2 no-print">
            <button className={btnGhost} onClick={downloadScheme}>
              <Download className="w-3.5 h-3.5" /> Download Word
            </button>
            <button className={btnGhost} onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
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
                            <button className={btnGhost} onClick={() => prepareLessonPlan(row)} title="Prepare lesson plan">
                              <BookOpen className="w-3 h-3" /> {row.lessonPlanId ? 'Open plan' : 'Plan'}
                            </button>
                            <button className={btnGhost} onClick={() => recordLesson(row)} title="Record work">
                              <FileText className="w-3 h-3" /> {row.recordOfWorkId ? 'Edit R.O.W' : 'Record'}
                            </button>
                            <button className={btnGhost} onClick={() => openEdit(row)}>
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button className={btnGhost} onClick={() => void remove(row)}>
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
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

            <button className={`${btnPrimary} w-full justify-center`} onClick={() => void save()} disabled={saving}>
              <Check className="w-4 h-4" /> {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add to scheme'}
            </button>
          </div>
        )}
      </Modal>
    </div>
    </>
  );
}
