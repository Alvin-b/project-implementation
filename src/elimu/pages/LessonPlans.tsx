// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Pencil, Trash2, Save, X, CalendarRange, Check, Printer } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import type { KicdDesign, LessonPlan, SchemeRow } from '../lib/types';
import { STREAMS, subjectsForStream, PRIMARY_SUBJECTS, JSS_SUBJECTS, PRE_PRIMARY_SUBJECTS, curriculumGradeFor } from '../lib/curriculum';
import { escapeHtml, printDocument, textHtml } from '../lib/print';
import {
  Panel, PageHeader, selectCls, labelCls, btnPrimary, btnGhost,
  EmptyState, ErrorNote, Badge, Modal, Loading,
} from '../components/ui';

interface Draft {
  id?: string;
  stream: string;
  subjectId: string;
  lessonDate: string;
  topic: string;
  subStrand: string;
  schemeId: string;
  term: string;
  week: number;
  lesson: number;
  strand: string;
  content: Record<string, string>;
}

const today = () => new Date().toISOString().slice(0, 10);
const gradeOf = (stream: string) => curriculumGradeFor(stream);

const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(
  [...PRE_PRIMARY_SUBJECTS, ...PRIMARY_SUBJECTS, ...JSS_SUBJECTS].map((s) => [s.id, s.name]),
);

const subjectList = (stream: string) => {
  const list = subjectsForStream(stream);
  return list.length ? list : [...PRE_PRIMARY_SUBJECTS, ...PRIMARY_SUBJECTS, ...JSS_SUBJECTS];
};

/**
 * The school's lesson-plan sample, in the exact order supplied.
 * The first four content sections are taken from the matching scheme lesson.
 */
const PLAN_SECTIONS = [
  { key: 'sec1', label: 'Specific Learning Outcomes', fromScheme: true },
  { key: 'sec3', label: 'Core Competencies', fromScheme: false },
  { key: 'sec2', label: 'Key Inquiry Question', fromScheme: true },
  { key: 'sec6', label: 'Learning Resources', fromScheme: true },
  { key: 'sec13', label: 'Organization of Learning', fromScheme: false },
  { key: 'sec7', label: 'Introduction', fromScheme: false },
  { key: 'sec8', label: 'Lesson Development', fromScheme: true },
  { key: 'sec9', label: 'Conclusion', fromScheme: false },
  { key: 'sec10', label: 'Extended Activity', fromScheme: false },
  { key: 'sec12', label: 'Reflection', fromScheme: false },
] as const;

const blankContent = (): Record<string, string> => ({
  sec1: '', sec3: '', sec2: '', sec6: '', sec13: '', sec7: '', sec8: '',
  sec9: '', sec10: '', sec12: '', metaTime: '', metaRoll: '',
});

const sectionValue = (content: Record<string, string>, key: string) => content[key] || '';

const docLabel = 'text-[10px] font-bold uppercase tracking-wide text-slate-800';
const docInput =
  'w-full min-w-0 bg-transparent border-0 border-b border-dotted border-slate-400 px-0.5 py-0.5 text-[11px] text-slate-900 focus:border-slate-700 focus:outline-none focus:bg-amber-50/60';
const docArea =
  'w-full resize-y bg-transparent border border-transparent border-b-dotted border-b-slate-400 px-0.5 py-1 text-[11px] leading-relaxed text-slate-900 focus:border-slate-300 focus:bg-amber-50/50 focus:outline-none';

const areaRows = (value: string, min = 2) =>
  Math.min(14, Math.max(min, Math.ceil((value || '').length / 92) + 1));

export default function LessonPlans({ ctx }: { ctx: AppCtx }) {
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const [pickStream, setPickStream] = useState('');
  const [pickSubject, setPickSubject] = useState('');
  const [pickTerm, setPickTerm] = useState('');
  const [selectedSchemeId, setSelectedSchemeId] = useState('');

  const streamOptions = useMemo(
    () => (ctx.session.streams === null ? [...STREAMS] : ctx.session.streams),
    [ctx.session.streams],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [planRes, schemeRes] = await Promise.all([
        api.get<{ plans: LessonPlan[] }>('/api/lesson-plans'),
        api.get<{ rows: SchemeRow[] }>('/api/schemes').catch(() => ({ rows: [] as SchemeRow[] })),
      ]);
      setPlans(planRes.plans);
      setSchemes(schemeRes.rows || []);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lesson plans');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!schemes.length) return;
    const first = schemes[0];
    setPickStream((v) => v || first.stream);
    setPickSubject((v) => v || first.subjectId);
    setPickTerm((v) => v || first.term);
  }, [schemes]);

  const schemeRows = useMemo(
    () => schemes
      .filter((s) => (!pickStream || s.stream === pickStream)
        && (!pickSubject || s.subjectId === pickSubject)
        && (!pickTerm || s.term === pickTerm))
      .sort((a, b) => a.week - b.week || a.lesson - b.lesson),
    [schemes, pickStream, pickSubject, pickTerm],
  );

  const selectedScheme = useMemo(
    () => schemeRows.find((s) => s.id === selectedSchemeId)
      || schemeRows.find((s) => !s.lessonPlanId)
      || schemeRows[0]
      || null,
    [schemeRows, selectedSchemeId],
  );

  const terms = useMemo(
    () => [...new Set(schemes.map((s) => s.term).filter(Boolean))],
    [schemes],
  );

  const enrichScheme = async (row: SchemeRow): Promise<SchemeRow> => {
    if (row.outcomes || row.experiences || row.inquiry || row.resources) return row;
    try {
      const res = await api.get<{ designs: KicdDesign[] }>(
        `/api/kicd?grade=${encodeURIComponent(gradeOf(row.stream))}&subject=${encodeURIComponent(row.subjectId)}`,
      );
      const match = (res.designs || []).find((d) =>
        String(d.strand || '').toLowerCase() === String(row.strand || '').toLowerCase()
        && String(d.subStrand || '').toLowerCase() === String(row.subStrand || '').toLowerCase(),
      );
      if (!match) return row;
      return {
        ...row,
        outcomes: (match.outcomes || []).join('\n'),
        experiences: (match.experiences || []).join('\n'),
        inquiry: (match.inquiry || []).join('\n'),
        resources: (match.resources || []).join(', '),
        assessment: (match.assessment || []).join(', '),
      };
    } catch {
      return row;
    }
  };

  const openFromScheme = async (row: SchemeRow) => {
    const source = await enrichScheme(row);
    setDraft({
      stream: source.stream,
      subjectId: source.subjectId,
      lessonDate: today(),
      topic: source.subStrand || source.strand || `Week ${source.week} Lesson ${source.lesson}`,
      subStrand: source.subStrand || '',
      schemeId: source.id,
      term: source.term,
      week: source.week,
      lesson: source.lesson,
      strand: source.strand || '',
      content: {
        ...blankContent(),
        sec1: source.outcomes || '',
        sec2: source.inquiry || '',
        sec6: source.resources || '',
        sec8: source.experiences || '',
        metaRoll: String(ctx.learners.filter((l) => l.stream === source.stream).length || ''),
      },
    });
  };

  const openPlan = (plan: LessonPlan) => {
    setDraft({
      id: plan.id,
      stream: plan.stream,
      subjectId: plan.subjectId,
      lessonDate: plan.lessonDate,
      topic: plan.topic,
      subStrand: plan.subStrand || '',
      schemeId: plan.schemeId || '',
      term: plan.term || '',
      week: plan.week || 0,
      lesson: plan.lesson || 0,
      strand: plan.strand || '',
      content: { ...blankContent(), ...plan.content },
    });
  };

  // Coming from "Plan" on a scheme row opens that exact lesson immediately.
  useEffect(() => {
    if (!schemes.length) return;
    const wanted = window.localStorage.getItem('elimutrack:schemeId');
    if (!wanted) return;
    const row = schemes.find((s) => s.id === wanted);
    window.localStorage.removeItem('elimutrack:schemeId');
    if (!row) return;
    setPickStream(row.stream);
    setPickSubject(row.subjectId);
    setPickTerm(row.term);
    setSelectedSchemeId(row.id);
    const existing = plans.find((p) => p.id === row.lessonPlanId)
      || plans.find((p) => p.schemeId === row.id);
    if (existing) openPlan(existing);
    else void openFromScheme(row);
  }, [schemes, plans]);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError('');
    try {
      if (draft.id) {
        await api.put('/api/lesson-plans', draft);
        ctx.toast('Lesson plan updated');
      } else {
        await api.post('/api/lesson-plans', draft);
        ctx.toast(draft.schemeId ? 'Lesson plan created for the scheme lesson' : 'Lesson plan stored');
      }
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saving failed');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (plan: LessonPlan) => {
    if (!window.confirm(`Delete the lesson plan "${plan.topic}"?`)) return;
    try {
      await api.del('/api/lesson-plans', { id: plan.id });
      ctx.toast('Lesson plan deleted');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const printPlan = (plan: Draft | LessonPlan) => {
    const content = 'content' in plan ? plan.content : {};
    const school = ctx.session.tenant?.name || '';
    const learningArea = SUBJECT_LABELS[plan.subjectId] || plan.subjectId;
    const body = `
      <h1>Lesson Plan</h1>
      <table class="meta">
        <tr>
          <td><span class="label">SCHOOL:</span> ${textHtml(school) || '&nbsp;'}</td>
          <td><span class="label">LEARNING AREA:</span> ${textHtml(learningArea) || '&nbsp;'}</td>
        </tr>
        <tr>
          <td><span class="label">GRADE:</span> ${textHtml(gradeOf(plan.stream)) || '&nbsp;'}</td>
          <td><span class="label">DATE:</span> ${textHtml(plan.lessonDate) || '&nbsp;'}</td>
        </tr>
        <tr>
          <td><span class="label">TIME:</span> ${textHtml(content.metaTime) || '&nbsp;'}</td>
          <td><span class="label">ROLL:</span> ${textHtml(content.metaRoll) || '&nbsp;'}</td>
        </tr>
      </table>
      <div class="line"><span class="label">STRAND:</span> ${textHtml(plan.strand) || '&nbsp;'}</div>
      <div class="line"><span class="label">SUB-STRAND:</span> ${textHtml(plan.subStrand || plan.topic) || '&nbsp;'}</div>
      ${PLAN_SECTIONS.map((section) => `
        <div class="section">
          <div class="heading">${escapeHtml(section.label)}</div>
          <div class="body">${textHtml(sectionValue(content, section.key)) || '&nbsp;'}</div>
        </div>
      `).join('')}
    `;
    if (!printDocument(`Lesson Plan - ${plan.subStrand || plan.topic}`, body)) {
      ctx.toast('Allow pop-ups to print or save this lesson plan as PDF', 'err');
    }
  };

  const printSavedPlan = (plan: LessonPlan) => printPlan(plan);

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Lesson Plans"
        sub="The KICD lesson plan sample, filled from the exact lesson in the scheme of work"
        icon={<BookOpen className="w-5 h-5" />}
      />

      {error && <ErrorNote message={error} />}

      <Panel title="Prepare from the scheme of work" icon={<CalendarRange className="w-4 h-4" />}>
        {loading ? (
          <Loading label="Loading scheme lessons" />
        ) : schemes.length === 0 ? (
          <EmptyState
            icon={<CalendarRange className="w-6 h-6" />}
            title="No scheme rows yet"
            hint="Build the scheme of work first; then the lesson you are teaching will fill the plan."
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls} htmlFor="pick-stream">Class</label>
                <select
                  id="pick-stream"
                  className={selectCls}
                  value={pickStream}
                  onChange={(e) => {
                    const stream = e.target.value;
                    setPickStream(stream);
                    setPickSubject(subjectList(stream)[0]?.id || '');
                    setSelectedSchemeId('');
                  }}
                >
                  {streamOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="pick-subject">Learning area</label>
                <select
                  id="pick-subject"
                  className={selectCls}
                  value={pickSubject}
                  onChange={(e) => { setPickSubject(e.target.value); setSelectedSchemeId(''); }}
                >
                  {subjectList(pickStream).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="pick-term">Term</label>
                <select
                  id="pick-term"
                  className={selectCls}
                  value={pickTerm}
                  onChange={(e) => { setPickTerm(e.target.value); setSelectedSchemeId(''); }}
                >
                  {terms.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {schemeRows.length === 0 ? (
              <p className="text-xs text-slate-500">No scheme lessons for that class, learning area and term.</p>
            ) : (
              <>
                <div>
                  <label className={labelCls} htmlFor="pick-lesson">Lesson on the scheme</label>
                  <select
                    id="pick-lesson"
                    className={selectCls}
                    value={selectedScheme?.id || ''}
                    onChange={(e) => setSelectedSchemeId(e.target.value)}
                  >
                    {schemeRows.map((s) => (
                      <option key={s.id} value={s.id}>
                        Wk {s.week} · L{s.lesson} — {s.strand}{s.subStrand ? ` → ${s.subStrand}` : ''}
                        {s.lessonPlanId ? ' (plan ready)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedScheme && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="bg-indigo-500/10 text-indigo-300 border-indigo-500/30">
                        Week {selectedScheme.week} · Lesson {selectedScheme.lesson}
                      </Badge>
                      <span className="text-sm font-semibold text-white">{selectedScheme.strand}</span>
                      {selectedScheme.subStrand && <span className="text-xs text-slate-300">→ {selectedScheme.subStrand}</span>}
                      {selectedScheme.lessonPlanId && (
                        <Badge tone="bg-emerald-500/10 text-emerald-300 border-emerald-500/30">Plan already prepared</Badge>
                      )}
                    </div>
                    {selectedScheme.outcomes && (
                      <p className="text-[11px] text-slate-400 whitespace-pre-line line-clamp-3">
                        {selectedScheme.outcomes}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedScheme.lessonPlanId ? (
                        <button
                          className={btnPrimary}
                          onClick={() => {
                            const existing = plans.find((p) => p.id === selectedScheme.lessonPlanId)
                              || plans.find((p) => p.schemeId === selectedScheme.id);
                            if (existing) openPlan(existing);
                            else void openFromScheme(selectedScheme);
                          }}
                        >
                          <Pencil className="w-4 h-4" /> Open this lesson plan
                        </button>
                      ) : (
                        <button className={btnPrimary} onClick={() => void openFromScheme(selectedScheme)}>
                          <Check className="w-4 h-4" /> Prepare plan for this lesson
                        </button>
                      )}
                      <span className="text-[11px] text-slate-500 self-center">
                        Outcomes, inquiry, resources and lesson development come from this row.
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Panel>

      <Panel title="Stored lesson plans" icon={<BookOpen className="w-4 h-4" />}>
        {loading ? (
          <Loading label="Loading lesson plans" />
        ) : plans.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="No lesson plans yet"
            hint="Pick a lesson from the scheme above and prepare its plan."
          />
        ) : (
          <div className="space-y-3">
            {plans.map((plan) => (
              <div key={plan.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="bg-indigo-500/10 text-indigo-300 border-indigo-500/30">{plan.stream}</Badge>
                      <Badge tone="bg-slate-500/10 text-slate-300 border-slate-500/30">
                        {SUBJECT_LABELS[plan.subjectId] || plan.subjectId}
                      </Badge>
                      {plan.week > 0 && (
                        <Badge tone="bg-amber-500/10 text-amber-300 border-amber-500/30">
                          Wk {plan.week} · L{plan.lesson}
                        </Badge>
                      )}
                      <span className="text-[11px] text-slate-500">{plan.lessonDate}</span>
                    </div>
                    <p className="text-sm font-bold text-white truncate">{plan.topic}</p>
                    {plan.subStrand && (
                      <p className="text-[11px] text-indigo-300 truncate">{plan.strand ? `${plan.strand} → ` : ''}{plan.subStrand}</p>
                    )}
                    <p className="text-[11px] text-slate-500">By {plan.author}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className={btnGhost} onClick={() => openPlan(plan)}>
                      <Pencil className="w-3.5 h-3.5" /> Open
                    </button>
                    <button className={btnGhost} onClick={() => printSavedPlan(plan)}>
                      <Printer className="w-3.5 h-3.5" /> Print / PDF
                    </button>
                    <button className={btnGhost} onClick={() => void remove(plan)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Lesson plan"
        panelClassName="max-w-5xl"
      >
        {draft && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                {draft.schemeId
                  ? `Week ${draft.week} · Lesson ${draft.lesson} — outcomes, inquiry, resources and lesson development are filled from this scheme row.`
                  : 'Write the lesson plan, then print it or save it as PDF.'}
              </p>
              <div className="flex gap-2">
                <button className={btnGhost} onClick={() => printPlan(draft)}>
                  <Printer className="w-4 h-4" /> Print / Save as PDF
                </button>
                <button className={btnPrimary} onClick={() => void save()} disabled={saving}>
                  <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save plan'}
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-white p-5 text-slate-900 shadow-inner sm:p-7">
              <h2 className="text-center text-sm font-bold uppercase tracking-wide underline">Lesson Plan</h2>

              <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
                <div className="flex items-end gap-2">
                  <span className={docLabel}>School:</span>
                  <span className="min-w-0 flex-1 border-b border-dotted border-slate-400 px-0.5 py-0.5 text-[11px]">
                    {ctx.session.tenant?.name || '—'}
                  </span>
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Learning Area:</span>
                  <span className="min-w-0 flex-1 border-b border-dotted border-slate-400 px-0.5 py-0.5 text-[11px]">
                    {SUBJECT_LABELS[draft.subjectId] || draft.subjectId}
                  </span>
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Grade:</span>
                  <span className="min-w-0 flex-1 border-b border-dotted border-slate-400 px-0.5 py-0.5 text-[11px]">
                    {gradeOf(draft.stream)}
                  </span>
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Date:</span>
                  <input
                    type="date"
                    className={docInput}
                    value={draft.lessonDate}
                    onChange={(e) => setDraft({ ...draft, lessonDate: e.target.value })}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Time:</span>
                  <input
                    className={docInput}
                    value={draft.content.metaTime || ''}
                    onChange={(e) => setDraft({ ...draft, content: { ...draft.content, metaTime: e.target.value } })}
                    placeholder="e.g. 8.20 – 8.55"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Roll:</span>
                  <input
                    className={docInput}
                    value={draft.content.metaRoll || ''}
                    onChange={(e) => setDraft({ ...draft, content: { ...draft.content, metaRoll: e.target.value } })}
                    placeholder="Number of learners"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Strand:</span>
                  <input
                    className={docInput}
                    value={draft.strand}
                    onChange={(e) => setDraft({ ...draft, strand: e.target.value })}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <span className={docLabel}>Sub-Strand:</span>
                  <input
                    className={docInput}
                    value={draft.subStrand}
                    onChange={(e) => setDraft({ ...draft, subStrand: e.target.value })}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {PLAN_SECTIONS.map((section) => {
                  const value = sectionValue(draft.content, section.key);
                  return (
                    <div key={section.key}>
                      <label className={docLabel} htmlFor={`sec-${section.key}`}>{section.label}:</label>
                      <textarea
                        id={`sec-${section.key}`}
                        className={docArea}
                        rows={areaRows(value, section.key === 'sec12' ? 3 : 2)}
                        value={value}
                        onChange={(e) =>
                          setDraft({ ...draft, content: { ...draft.content, [section.key]: e.target.value } })
                        }
                        placeholder={section.fromScheme ? 'Filled from the scheme of work' : 'Teacher’s entry'}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="no-print flex justify-end">
              <button className={btnGhost} onClick={() => setDraft(null)}>
                <X className="w-4 h-4" /> Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
