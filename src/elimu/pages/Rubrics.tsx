// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, ClipboardList, Clock3,
  ListChecks, Users, XCircle,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import {
  Badge, EmptyState, ErrorNote, Loading, PageHeader, Panel,
  btnGhost, labelCls, selectCls,
} from '../components/ui';
import { STREAMS } from '../lib/curriculum';
import type {
  RubricIndicator, RubricLearnerResponse, RubricLearnerStatus,
  RubricListResponse, RubricStrand, RubricSubject,
} from '../lib/types';

const LEVELS = ['EE', 'ME', 'AE', 'BE'] as const;
type Level = (typeof LEVELS)[number];

const LEVEL_LABEL: Record<Level, string> = {
  EE: 'Exceeds Expectations',
  ME: 'Meets Expectations',
  AE: 'Approaches Expectations',
  BE: 'Below Expectations',
};

function countLevels(levels: Record<string, Level>) {
  const counts: Record<Level, number> = { EE: 0, ME: 0, AE: 0, BE: 0 };
  for (const level of Object.values(levels)) if (counts[level] !== undefined) counts[level] += 1;
  return counts;
}

function statusBadge(status: RubricLearnerStatus['status']) {
  if (status === 'complete') return <Badge tone="bg-emerald-500/10 text-emerald-300 border-emerald-500/30">Complete</Badge>;
  if (status === 'partial') return <Badge tone="bg-rose-500/10 text-rose-300 border-rose-500/30">Partial</Badge>;
  return <Badge tone="bg-slate-800 text-slate-400 border-slate-700">Not started</Badge>;
}

function learnerRowTone(status: RubricLearnerStatus['status']) {
  if (status === 'complete') return 'border-emerald-500/40 bg-emerald-500/[0.06]';
  if (status === 'partial') return 'border-rose-500/40 bg-rose-500/[0.06]';
  return 'border-slate-800 bg-slate-950';
}

export default function RubricsPage({ ctx }: { ctx: AppCtx }) {
  const streams = useMemo(() => {
    if (ctx.session.streams !== null) return ctx.session.streams;
    // Administrators can see every class in the school, including custom
    // streams (PP1, Grade 10, "8A") that are not in the built-in list.
    return [...new Set([
      ...STREAMS,
      ...ctx.learners.map((l) => l.stream).filter(Boolean),
    ])].sort();
  }, [ctx.session.streams, ctx.learners]);
  const initialLearner = ctx.learners.find((l) => l.id === ctx.selectedLearnerId);
  const [cls, setCls] = useState(initialLearner?.stream || streams[0] || '');
  const [subjects, setSubjects] = useState<RubricSubject[]>([]);
  const [subject, setSubject] = useState('');
  const [strands, setStrands] = useState<RubricStrand[]>([]);
  const [strand, setStrand] = useState('');
  const [subStrand, setSubStrand] = useState('');
  const [openLearner, setOpenLearner] = useState(ctx.selectedLearnerId || '');
  const [list, setList] = useState<RubricListResponse | null>(null);
  const [detail, setDetail] = useState<RubricLearnerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const localLearners = useMemo(
    () => ctx.learners.filter((l) => !cls || l.stream === cls),
    [ctx.learners, cls],
  );

  /* Subject options are the rubric catalog for this class, not the marksbook
     subject list: upper-primary science/social studies have rubrics too. */
  useEffect(() => {
    let cancelled = false;
    setSubjects([]);
    setSubject('');
    setStrands([]);
    setStrand('');
    setSubStrand('');
    setList(null);
    setDetail(null);
    if (!cls) return;
    void (async () => {
      try {
        const res = await api.get<{ subjects: RubricSubject[] }>(
          `/api/rubrics/options?stream=${encodeURIComponent(cls)}`,
        );
        if (cancelled) return;
        setSubjects(res.subjects);
        const preferred =
          res.subjects.find((s) => s.name === 'Mathematics' && s.completeIndicators > 0) ||
          res.subjects.find((s) => s.completeIndicators > 0) ||
          res.subjects[0];
        if (preferred) setSubject(preferred.key);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load rubrics');
      }
    })();
    return () => { cancelled = true; };
  }, [cls]);

  useEffect(() => {
    let cancelled = false;
    setStrands([]);
    setStrand('');
    setSubStrand('');
    setList(null);
    setDetail(null);
    if (!cls || !subject) return;
    void (async () => {
      try {
        const res = await api.get<{ strands: RubricStrand[] }>(
          `/api/rubrics/strands?stream=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subject)}`,
        );
        if (cancelled) return;
        setStrands(res.strands);
        const first = res.strands.find((s) => s.subStrands.some((x) => x.scheduled && x.completeIndicators > 0))
          || res.strands.find((s) => s.subStrands.some((x) => x.scheduled))
          || res.strands.find((s) => s.subStrands.some((x) => x.completeIndicators > 0))
          || res.strands[0];
        const firstSub = first?.subStrands.find((x) => x.scheduled && x.completeIndicators > 0)
          || first?.subStrands.find((x) => x.scheduled)
          || first?.subStrands.find((x) => x.completeIndicators > 0)
          || first?.subStrands[0];
        setStrand(first?.name || '');
        setSubStrand(firstSub?.name || '');
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load strands');
      }
    })();
    return () => { cancelled = true; };
  }, [cls, subject]);

  const currentStrand = strands.find((s) => s.name === strand);
  const subStrandOptions = currentStrand?.subStrands || [];

  const chooseStrand = (value: string) => {
    const group = strands.find((s) => s.name === value);
    const preferred = group?.subStrands.find((x) => x.scheduled && x.completeIndicators > 0)
      || group?.subStrands.find((x) => x.scheduled)
      || group?.subStrands.find((x) => x.completeIndicators > 0)
      || group?.subStrands[0];
    setStrand(value);
    setSubStrand(preferred?.name || '');
    setOpenLearner('');
    setDetail(null);
  };

  const load = useCallback(async () => {
    if (!cls || !subject || !strand) return;
    setLoading(true);
    setError('');
    try {
      const query =
        `/api/rubrics?stream=${encodeURIComponent(cls)}` +
        `&subject=${encodeURIComponent(subject)}` +
        `&strand=${encodeURIComponent(strand)}` +
        (subStrand ? `&subStrand=${encodeURIComponent(subStrand)}` : '');
      const res = await api.get<RubricListResponse>(query);
      setList(res);
      if (openLearner && res.available) {
        const one = await api.get<RubricLearnerResponse>(
          `/api/rubrics/learner?learnerId=${encodeURIComponent(openLearner)}` +
          `&stream=${encodeURIComponent(cls)}` +
          `&subject=${encodeURIComponent(subject)}` +
          `&strand=${encodeURIComponent(strand)}` +
          (subStrand ? `&subStrand=${encodeURIComponent(subStrand)}` : ''),
        );
        setDetail(one);
      } else {
        setDetail(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the rubric');
      setList(null);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [cls, subject, strand, subStrand, openLearner]);

  useEffect(() => { void load(); }, [load]);

  const openDetail = (learnerId: string) => {
    ctx.setSelectedLearnerId(learnerId);
    setOpenLearner(learnerId);
  };

  const backToList = () => {
    setOpenLearner('');
    ctx.setSelectedLearnerId('');
    setDetail(null);
  };

  const chooseLevel = async (indicator: RubricIndicator, level: Level) => {
    if (!detail || !detail.available || !indicator.complete || savingId !== null) return;
    const key = String(indicator.id);
    const previousLevel = detail.levels[key];
    const nextLevel = previousLevel === level ? '' : level;
    const nextLevels = { ...detail.levels };
    if (nextLevel) nextLevels[key] = nextLevel;
    else delete nextLevels[key];
    const counts = countLevels(nextLevels);
    const assessed = Object.keys(nextLevels).length;

    setSavingId(indicator.id);
    setError('');
    setDetail({ ...detail, levels: nextLevels });
    setList((prev) => prev ? {
      ...prev,
      learners: prev.learners.map((l) => l.id !== detail.learner.id ? l : {
        ...l,
        assessed,
        status: assessed >= detail.matrix.length ? 'complete' : assessed ? 'partial' : 'none',
        counts,
      }),
    } : prev);
    try {
      await api.put('/api/rubrics/assessment', {
        learnerId: detail.learner.id,
        rubricId: indicator.id,
        level: nextLevel,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save that assessment');
      setDetail({ ...detail, levels: { ...detail.levels } });
      await load();
    } finally {
      setSavingId(null);
    }
  };

  const activeSubject = subjects.find((s) => s.key === subject);
  const source = detail?.source || list?.source;
  const sourcePage = source?.page ? ` · source page ${source.page}` : '';
  const timing = detail?.timing || list?.timing;

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title={detail ? `Rubric · ${detail.learner.name}` : 'Rubric Assessment'}
        sub={detail
          ? `${detail.subject.name} · ${detail.strand}${detail.subStrand ? ` → ${detail.subStrand}` : ''}`
          : 'Assess each learner against the strand/sub-strand rubric, and see who is complete, partial or not started'}
        icon={<ClipboardList className="w-5 h-5" />}
        actions={detail ? (
          <button className={btnGhost} onClick={backToList}>
            <ArrowLeft className="w-4 h-4" /> Back to class list
          </button>
        ) : undefined}
      />

      {error && <ErrorNote message={error} />}

      <Panel title="Choose the assessment rubric" icon={<ListChecks className="w-4 h-4" />}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Class</label>
            <select
              className={selectCls}
              value={cls}
              onChange={(e) => {
                setCls(e.target.value);
                setOpenLearner('');
                ctx.setSelectedLearnerId('');
              }}
            >
              {streams.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <p className="text-[10px] text-slate-500 mt-1.5">
              {ctx.session.streams === null
                ? 'All school classes are available.'
                : `Showing your assigned classes (${streams.length}). An administrator can add more in Staff & Access → Edit access.`}
            </p>
          </div>
          <div>
            <label className={labelCls}>Learning Area</label>
            <select
              className={selectCls}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setOpenLearner('');
                ctx.setSelectedLearnerId('');
              }}
              disabled={!subjects.length}
            >
              {subjects.length === 0 && <option value="">No rubric for this class</option>}
              {subjects.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Strand</label>
            <select
              className={selectCls}
              value={strand}
              onChange={(e) => chooseStrand(e.target.value)}
              disabled={!strands.length}
            >
              {strands.length === 0 && <option value="">No strand</option>}
              {strands.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Sub-strand</label>
            <select
              className={selectCls}
              value={subStrand}
              onChange={(e) => {
                setSubStrand(e.target.value);
                setOpenLearner('');
                ctx.setSelectedLearnerId('');
              }}
              disabled={!strand}
            >
              <option value="">Whole strand</option>
              {subStrandOptions.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}{s.slot
                    ? ` · ${s.slot.lessonDate || `W${s.slot.week} L${s.slot.lesson}`}`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-4 text-[11px] text-slate-500">
          {activeSubject && (
            <span>
              {activeSubject.indicators} indicators · {activeSubject.strands} strands
            </span>
          )}
          {timing?.summary && (
            <span className="inline-flex items-center gap-1 text-indigo-300">
              <Clock3 className="w-3 h-3" /> {timing.summary}
            </span>
          )}
        </div>
      </Panel>

      {loading ? (
        <Loading label="Loading learners and rubric" />
      ) : detail ? (
        <LearnerRubric
          detail={detail}
          savingId={savingId}
          onChoose={chooseLevel}
          sourcePage={sourcePage}
        />
      ) : list?.available ? (
        <Panel
          title={`${list.learners.length} learners · ${list.matrix.length} indicators`}
          icon={<Users className="w-4 h-4" />}
          right={<Badge tone={list.complete
            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
            : 'bg-amber-500/10 text-amber-300 border-amber-500/30'}>
            {list.complete ? '4-level rubric' : 'Source descriptors incomplete'}
          </Badge>}
        >
          <div className="mb-4 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[11px] text-amber-200/90">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Rubric mappings are extracted from the KICD designs and are
                <strong> awaiting curriculum review</strong>{sourcePage}. Check the source page before
                using a level for a formal report.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {list.learners.map((learner) => (
              <div
                key={learner.id}
                className={`rounded-2xl border p-4 transition-all ${learnerRowTone(learner.status)}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      className="text-sm font-semibold text-white hover:text-indigo-300 underline-offset-4 hover:underline text-left"
                      onClick={() => openDetail(learner.id)}
                    >
                      {learner.name}
                    </button>
                    <div className="text-[10px] text-slate-500 mt-1">
                      {learner.stream} · {learner.assessed}/{learner.total} indicators assessed
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {LEVELS.map((level) => (
                      <span
                        key={level}
                        className={`text-[10px] font-bold border rounded-lg px-2 py-1 ${
                          level === 'EE' ? 'text-emerald-300 border-emerald-500/25 bg-emerald-500/10'
                            : level === 'ME' ? 'text-sky-300 border-sky-500/25 bg-sky-500/10'
                              : level === 'AE' ? 'text-amber-300 border-amber-500/25 bg-amber-500/10'
                                : 'text-rose-300 border-rose-500/25 bg-rose-500/10'
                        }`}
                      >
                        {level} {learner.counts[level]}
                      </span>
                    ))}
                    {statusBadge(learner.status)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ) : (
        <Panel title={`${localLearners.length} learners`} icon={<Users className="w-4 h-4" />}>
          <div className="mb-4 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-[11px] text-slate-400">
            {list?.message || 'No assessment rubric is available for this selection yet. The learner list is still shown.'}
          </div>
          {localLearners.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="No learners in this class"
              hint="Enrol learners first from the Learners page."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {localLearners.map((learner) => (
                <div key={learner.id} className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                  <div className="text-sm font-semibold text-slate-200">{learner.name}</div>
                  <div className="text-[10px] text-slate-500 mt-1">{learner.admissionNo} · {learner.stream}</div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

function LearnerRubric({
  detail, savingId, onChoose, sourcePage,
}: {
  detail: RubricLearnerResponse;
  savingId: number | null;
  onChoose: (indicator: RubricIndicator, level: Level) => void;
  sourcePage: string;
}) {
  const counts = countLevels(detail.levels);
  const assessed = Object.keys(detail.levels).length;
  const status = assessed >= detail.matrix.length ? 'complete' : assessed ? 'partial' : 'none';
  const overall = LEVELS.map((l) => `${l} ${counts[l]}`).join(' · ');

  return (
    <div className="space-y-4">
      <Panel title="Assessment summary" icon={<CheckCircle2 className="w-4 h-4" />}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">{detail.learner.name}</div>
            <div className="text-[11px] text-slate-400 mt-1">
              {detail.subject.name} · {detail.strand}{detail.subStrand ? ` → ${detail.subStrand}` : ''}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {LEVELS.map((level) => (
              <span key={level} className={`text-[11px] font-bold rounded-xl border px-2.5 py-1 ${
                level === 'EE' ? 'text-emerald-300 border-emerald-500/25 bg-emerald-500/10'
                  : level === 'ME' ? 'text-sky-300 border-sky-500/25 bg-sky-500/10'
                    : level === 'AE' ? 'text-amber-300 border-amber-500/25 bg-amber-500/10'
                      : 'text-rose-300 border-rose-500/25 bg-rose-500/10'
              }`}>
                {level} {counts[level]}
              </span>
            ))}
            <Badge tone={status === 'complete'
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : status === 'partial'
                ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'}>
              {status === 'complete' ? 'Complete' : status === 'partial' ? 'Partial' : 'Not started'}
            </Badge>
          </div>
        </div>
        <div className="mt-3 text-[11px] text-slate-400">
          {assessed}/{detail.matrix.length} indicators assessed · {overall}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[11px] text-amber-200/90">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Source extraction is awaiting curriculum review{sourcePage}. The four levels are
            categorical descriptors, not a numeric score.
          </p>
        </div>
        {!detail.complete && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] p-3 text-[11px] text-rose-200">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>Some indicators have missing source descriptors. Those rows are disabled until the source is reviewed.</p>
          </div>
        )}
        {detail.timing?.summary && (
          <div className="mt-3 flex items-center gap-2 text-[11px] text-indigo-300">
            <Clock3 className="w-3.5 h-3.5" /> Scheduled: {detail.timing.summary}
          </div>
        )}
      </Panel>

      <Panel title="Click the cell that matches the learner" icon={<ClipboardList className="w-4 h-4" />}>
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="p-3 text-[10px] uppercase tracking-wider text-slate-400 w-[26%]">Indicator</th>
                {LEVELS.map((level) => (
                  <th key={level} className="p-3 text-[10px] uppercase tracking-wider text-slate-400">
                    <div className="font-bold text-slate-200">{level}</div>
                    <div className="normal-case font-normal text-[10px] mt-0.5">{LEVEL_LABEL[level]}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detail.matrix.map((indicator) => {
                const chosen = detail.levels[String(indicator.id)];
                return (
                  <tr key={indicator.id} className="border-b border-slate-800/80 align-top">
                    <td className="p-3 text-xs text-slate-200 leading-relaxed">
                      {indicator.indicator}
                      {!indicator.complete && (
                        <div className="text-[10px] text-rose-400 mt-1">Incomplete source descriptors</div>
                      )}
                    </td>
                    {LEVELS.map((level) => {
                      const selected = chosen === level;
                      const disabled = !indicator.complete || savingId !== null;
                      return (
                        <td key={level} className="p-2">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onChoose(indicator, level)}
                            aria-pressed={selected}
                            title={indicator[level] || 'No descriptor in source'}
                            className={`w-full h-full min-h-[72px] rounded-xl border p-2.5 text-left text-[11px] leading-relaxed transition-all ${
                              selected
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-[0_0_0_1px_rgba(52,211,153,0.25)]'
                                : indicator.complete
                                  ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-indigo-500/50 hover:text-slate-200'
                                  : 'bg-slate-950/50 border-slate-900 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {indicator[level] || '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-slate-500 mt-3">
          Click a chosen cell again to clear it. Green cells are the levels selected for this learner.
        </p>
      </Panel>
    </div>
  );
}
