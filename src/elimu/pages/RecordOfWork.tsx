// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Edit, Trash2, Printer, Save, X, Link2, CheckCircle2, Undo2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import type { KicdDesign, SchemeRow } from '../lib/types';
import { STREAMS, subjectsForStream, PRIMARY_SUBJECTS, JSS_SUBJECTS, PRE_PRIMARY_SUBJECTS, curriculumGradeFor } from '../lib/curriculum';
import { escapeHtml, printDocument, textHtml } from '../lib/print';
import { selectCls, labelCls, btnPrimary, btnGhost, Panel, PageHeader, EmptyState, ErrorNote, Loading } from '../components/ui';

interface RowForm {
  stream: string;
  subjectId: string;
  term: string;
  day: string;
  week: number;
  lesson: number;
  topic: string;
  strand: string;
  subStrand: string;
  workCovered: string;
  schemeId: string;
  lessonPlanId: string;
  classSize: number;
  absences: string;
  homework: string;
  remarks: string;
}

interface RowData extends Omit<RowForm, 'schemeId' | 'lessonPlanId'> {
  id: string;
  schemeId: string;
  lessonPlanId: string;
  author: string;
  staffId: string;
  updatedAt: string;
  reviewStatus?: 'pending' | 'approved' | 'returned';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComment?: string;
}

const REVIEW_BADGE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  returned: 'bg-rose-100 text-rose-800 border-rose-300',
};
const REVIEW_LABEL: Record<string, string> = { pending: 'Awaiting sign-off', approved: 'Approved', returned: 'Returned' };

interface BookRow {
  key: string;
  record?: RowData;
  scheme?: SchemeRow;
  stream: string;
  subjectId: string;
  term: string;
  day: string;
  week: number;
  lesson: number;
  strand: string;
  subStrand: string;
  workCovered: string;
  remarks: string;
  author: string;
  schemeId: string;
}

const today = () => new Date().toISOString().slice(0, 10);
const gradeOf = (stream: string) => curriculumGradeFor(stream);
const termLabel = (term: string) => term.replace(/\s+\d{4}$/, '').toUpperCase();
const defaultTerm = () => `Term ${Math.min(3, Math.floor(new Date().getMonth() / 3) + 1)} ${new Date().getFullYear()}`;
const displayDate = (value: string) => {
  const parts = String(value || '').split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
};

const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(
  [...PRE_PRIMARY_SUBJECTS, ...PRIMARY_SUBJECTS, ...JSS_SUBJECTS].map((s) => [s.id, s.name]),
);

const subjectList = (stream: string) => {
  const list = subjectsForStream(stream);
  return list.length ? list : [...PRE_PRIMARY_SUBJECTS, ...PRIMARY_SUBJECTS, ...JSS_SUBJECTS];
};

const cell = 'border border-slate-700 px-2 py-2 align-top text-[10px] leading-snug';
const cellInput =
  'w-full bg-amber-50/60 border border-slate-300 rounded px-1.5 py-1 text-[10px] text-slate-900 focus:border-indigo-500 focus:outline-none';

export default function RecordOfWork({ ctx }: { ctx: AppCtx }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<RowData[]>([]);
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [form, setForm] = useState<RowForm | null>(null);
  const [editing, setEditing] = useState<RowData | null>(null);
  const [editingKey, setEditingKey] = useState('');
  const [filterStream, setFilterStream] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterTerm, setFilterTerm] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rowRes, schemeRes] = await Promise.all([
        api.get<{ rows: RowData[] }>('/api/recordwork'),
        api.get<{ rows: SchemeRow[] }>('/api/schemes').catch(() => ({ rows: [] as SchemeRow[] })),
      ]);
      setRows(rowRes.rows);
      setSchemes(schemeRes.rows || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load record of work');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const isReviewer = ctx.session.role === 'admin' || (ctx.session.services || []).includes('hod');
  const [reviewFilter, setReviewFilter] = useState('');
  const [reviewBusy, setReviewBusy] = useState('');
  const review = async (ids: string[], status: 'approved' | 'returned' | 'pending') => {
    if (!ids.length) return;
    let comment = '';
    if (status === 'returned') {
      comment = (window.prompt('What should the teacher correct?') || '').trim();
      if (!comment) return;
    }
    setReviewBusy(ids.length > 1 ? 'all' : ids[0]);
    try {
      const res = await api.post<{ updated: number }>('/api/pipeline/review', { ids, status, comment });
      ctx.toast(status === 'approved' ? `${res.updated} record(s) approved` : status === 'returned' ? 'Record returned to teacher' : 'Sign-off cleared');
      await load();
    } catch (err) {
      ctx.toast(err instanceof ApiError ? err.message : 'Could not update sign-off', 'err');
    } finally {
      setReviewBusy('');
    }
  };

  const filterRows = (list: RowData[]) =>
    list.filter((r) => {
      if (ctx.session.streams !== null && !ctx.session.streams.includes(r.stream)) return false;
      if (isReviewer) return true;
      return !r.staffId || r.staffId === ctx.session.staff?.id;
    });

  const termOf = useCallback(
    (row: RowData) => row.term || schemes.find((s) => s.id === row.schemeId)?.term || '',
    [schemes],
  );

  useEffect(() => {
    const first = rows[0];
    const firstScheme = schemes[0];
    const stream = first?.stream || firstScheme?.stream || ctx.session.streams?.[0] || STREAMS[0];
    setFilterStream((value) => value || stream);
    setFilterSubject((value) => value
      || first?.subjectId
      || firstScheme?.subjectId
      || subjectList(stream)[0]?.id
      || '');
    setFilterTerm((value) => value
      || (first ? termOf(first) : '')
      || firstScheme?.term
      || defaultTerm());
  }, [rows, schemes, termOf, ctx.session.streams]);

  const streamOptions = ctx.session.streams === null ? [...STREAMS] : ctx.session.streams;
  const allowedRows = useMemo(() => filterRows(rows), [rows]);
  const termOptions = useMemo(
    () => [...new Set([
      defaultTerm(),
      ...allowedRows.map(termOf),
      ...schemes.map((s) => s.term),
    ].filter(Boolean))].sort(),
    [allowedRows, schemes, termOf],
  );
  const filtered = useMemo(
    () => allowedRows.filter((row) =>
      (!filterStream || row.stream === filterStream)
      && (!filterSubject || row.subjectId === filterSubject)
      && (!filterTerm || !termOf(row) || termOf(row) === filterTerm),
    ),
    [allowedRows, filterStream, filterSubject, filterTerm, termOf],
  );

  const schemeLessons = useMemo(
    () => schemes
      .filter((s) => (!filterStream || s.stream === filterStream)
        && (!filterSubject || s.subjectId === filterSubject)
        && (!filterTerm || !s.term || s.term === filterTerm))
      .sort((a, b) => a.week - b.week || a.lesson - b.lesson),
    [schemes, filterStream, filterSubject, filterTerm],
  );

  // A record book shows the scheme lessons themselves, with the teacher's
  // date, work covered, reflection and signature added after the lesson.
  const bookRowsMemo = useMemo(() => {
    const used = new Set<string>();
    const result: BookRow[] = schemeLessons.map((scheme) => {
      const record = filtered.find((r) => r.schemeId === scheme.id)
        || filtered.find((r) => !used.has(r.id)
          && r.week === scheme.week
          && r.lesson === scheme.lesson
          && (!r.strand || r.strand === scheme.strand));
      if (record) used.add(record.id);
      return {
        key: record ? `rec:${record.id}` : `scheme:${scheme.id}`,
        record,
        scheme,
        stream: scheme.stream,
        subjectId: scheme.subjectId,
        term: record ? termOf(record) : scheme.term,
        day: record?.day || '',
        week: scheme.week,
        lesson: scheme.lesson,
        strand: record?.strand || scheme.strand,
        subStrand: record?.subStrand || scheme.subStrand,
        workCovered: record?.workCovered || scheme.outcomes,
        remarks: record?.remarks || '',
        author: record?.author || '',
        schemeId: scheme.id,
      };
    });
    for (const record of filtered) {
      if (used.has(record.id)) continue;
      result.push({
        key: `rec:${record.id}`,
        record,
        stream: record.stream,
        subjectId: record.subjectId,
        term: termOf(record),
        day: record.day,
        week: record.week,
        lesson: record.lesson,
        strand: record.strand,
        subStrand: record.subStrand,
        workCovered: record.workCovered,
        remarks: record.remarks,
        author: record.author,
        schemeId: record.schemeId,
      });
    }
    return result;
  }, [schemeLessons, filtered, termOf]);
  const bookRows = bookRowsMemo;
  const visibleRows = reviewFilter
    ? bookRows.filter((r) => r.record && (r.record.reviewStatus || 'pending') === reviewFilter)
    : bookRows;

  const enrichScheme = async (scheme: SchemeRow): Promise<SchemeRow> => {
    if (scheme.outcomes || scheme.experiences) return scheme;
    try {
      const res = await api.get<{ designs: KicdDesign[] }>(
        `/api/kicd?grade=${encodeURIComponent(gradeOf(scheme.stream))}&subject=${encodeURIComponent(scheme.subjectId)}`,
      );
      const match = (res.designs || []).find((d) =>
        String(d.strand || '').toLowerCase() === String(scheme.strand || '').toLowerCase()
        && String(d.subStrand || '').toLowerCase() === String(scheme.subStrand || '').toLowerCase(),
      );
      if (!match) return scheme;
      return {
        ...scheme,
        outcomes: (match.outcomes || []).join('\n'),
        experiences: (match.experiences || []).join('\n'),
        inquiry: (match.inquiry || []).join('\n'),
        resources: (match.resources || []).join(', '),
        assessment: (match.assessment || []).join(', '),
      };
    } catch {
      return scheme;
    }
  };

  const openRecord = (record: RowData) => {
    setEditing(record);
    setEditingKey(`rec:${record.id}`);
    setForm({
      stream: record.stream,
      subjectId: record.subjectId,
      term: termOf(record) || filterTerm || defaultTerm(),
      day: record.day,
      week: record.week,
      lesson: record.lesson,
      topic: record.topic,
      strand: record.strand,
      subStrand: record.subStrand,
      workCovered: record.workCovered,
      schemeId: record.schemeId,
      lessonPlanId: record.lessonPlanId,
      classSize: record.classSize,
      absences: record.absences,
      homework: record.homework,
      remarks: record.remarks,
    });
  };

  const openFromScheme = async (scheme: SchemeRow) => {
    const existing = rows.find((r) => r.schemeId === scheme.id);
    if (existing) {
      openRecord(existing);
      return;
    }
    const source = await enrichScheme(scheme);
    setEditing(null);
    setEditingKey(`scheme:${source.id}`);
    setForm({
      stream: source.stream,
      subjectId: source.subjectId,
      term: source.term || filterTerm || defaultTerm(),
      day: today(),
      week: source.week,
      lesson: source.lesson,
      topic: source.subStrand || source.strand || `Week ${source.week} Lesson ${source.lesson}`,
      strand: source.strand || '',
      subStrand: source.subStrand || '',
      workCovered: source.outcomes || '',
      schemeId: source.id,
      lessonPlanId: source.lessonPlanId || '',
      classSize: 0,
      absences: '',
      homework: '',
      remarks: '',
    });
  };

  const openBookRow = (row: BookRow) => {
    if (row.record) openRecord(row.record);
    else if (row.scheme) void openFromScheme(row.scheme);
  };

  // The scheme page hands over the exact lesson that was taught.
  useEffect(() => {
    if (!schemes.length) return;
    const wanted = window.localStorage.getItem('elimutrack:schemeId');
    if (!wanted) return;
    const scheme = schemes.find((s) => s.id === wanted);
    window.localStorage.removeItem('elimutrack:schemeId');
    if (scheme) void openFromScheme(scheme);
  }, [schemes, rows]);

  const clearEditor = () => {
    setForm(null);
    setEditing(null);
    setEditingKey('');
  };

  const save = async () => {
    if (!form) return;
    if (!form.stream || !form.subjectId || !form.day || !form.topic) {
      setError('Class, learning area, date and topic are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing?.id) {
        await api.put('/api/recordwork', { ...form, id: editing.id });
        ctx.toast('Record updated');
      } else {
        await api.post('/api/recordwork', form);
        ctx.toast('Record of work added');
      }
      clearEditor();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this record of work entry?')) return;
    try {
      await api.del('/api/recordwork', { id });
      ctx.toast('Record deleted');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const subjectOptions = subjectList(filterStream || streamOptions[0] || STREAMS[0]);
  const learningArea = SUBJECT_LABELS[filterSubject] || filterSubject || '—';
  const teacherName = ctx.session.staff?.name || ctx.session.user?.name || '';

  const printRecordBook = () => {
    const body = `
      <h1>${escapeHtml(`${learningArea} ${gradeOf(filterStream)} Records of Work${filterTerm ? ` - ${termLabel(filterTerm)}` : ''}`)}</h1>
      <table class="meta">
        <tr>
          <td><span class="label">SCHOOL:</span> ${textHtml(ctx.session.tenant?.name || '')}</td>
          <td><span class="label">LEARNING AREA:</span> ${textHtml(learningArea)}</td>
        </tr>
        <tr>
          <td><span class="label">NAME OF TEACHER:</span> ${textHtml(teacherName)}</td>
          <td><span class="label">GRADE:</span> ${textHtml(gradeOf(filterStream))}</td>
        </tr>
        <tr>
          <td><span class="label">TERM:</span> ${textHtml(filterTerm ? termLabel(filterTerm) : 'ALL TERMS')}</td>
          <td></td>
        </tr>
      </table>
      <table class="record-table">
        <colgroup>
          <col style="width:9%"><col style="width:7%"><col style="width:14%">
          <col style="width:16%"><col style="width:24%"><col style="width:20%"><col style="width:10%">
        </colgroup>
        <thead>
          <tr>
            <th>DATE</th><th>LESSON</th><th>STRAND</th><th>SUB-STRAND</th>
            <th>WORK COVERED</th><th>REFLECTION</th><th>SIGN</th>
          </tr>
        </thead>
        <tbody>
          ${bookRows.map((row) => `
            <tr>
              <td>${textHtml(displayDate(row.day)) || '&nbsp;'}</td>
              <td>${row.lesson ? `L${row.lesson}` : ''}${row.week ? `<br><span class="empty">Wk ${row.week}</span>` : ''}</td>
              <td>${textHtml(row.strand) || '&nbsp;'}</td>
              <td>${textHtml(row.subStrand) || '&nbsp;'}</td>
              <td>${textHtml(row.workCovered) || '&nbsp;'}</td>
              <td>${textHtml(row.remarks) || '&nbsp;'}</td>
              <td>${textHtml(row.author || (row.day ? teacherName : '')) || '&nbsp;'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    if (!printDocument(`Records of Work - ${learningArea} ${gradeOf(filterStream)}`, body,
      '@page { size: A4 landscape; margin: 10mm; } body { font-size: 10pt; }')) {
      ctx.toast('Allow pop-ups to print or save this record book as PDF', 'err');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Record of Work"
        sub="Scheme lessons listed automatically; fill the date, work covered, reflection and sign after teaching"
        icon={<Calendar className="w-5 h-5" />}
        actions={
          bookRows.length > 0 ? (
            <button className={btnGhost} onClick={printRecordBook}>
              <Printer className="w-4 h-4" /> Print / Save as PDF
            </button>
          ) : undefined
        }
      />

      {error && <ErrorNote message={error} />}

      <Panel title="Record book" icon={<Calendar className="w-4 h-4" />}>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="rw-stream">Class</label>
            <select
              id="rw-stream"
              className={selectCls}
              value={filterStream}
              onChange={(e) => {
                const stream = e.target.value;
                setFilterStream(stream);
                setFilterSubject(subjectList(stream)[0]?.id || '');
                clearEditor();
              }}
            >
              {streamOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="rw-subject">Learning area</label>
            <select
              id="rw-subject"
              className={selectCls}
              value={filterSubject}
              onChange={(e) => { setFilterSubject(e.target.value); clearEditor(); }}
            >
              {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="rw-term">Term</label>
            <select
              id="rw-term"
              className={selectCls}
              value={filterTerm}
              onChange={(e) => { setFilterTerm(e.target.value); clearEditor(); }}
            >
              <option value="">All terms</option>
              {termOptions.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="rw-review">Sign-off</label>
            <select
              id="rw-review"
              className={selectCls}
              value={reviewFilter}
              onChange={(e) => { setReviewFilter(e.target.value); clearEditor(); }}
            >
              <option value="">All lessons</option>
              <option value="pending">Awaiting sign-off</option>
              <option value="approved">Approved</option>
              <option value="returned">Returned</option>
            </select>
          </div>
        </div>
        {isReviewer && (() => {
          const pendingIds = visibleRows.filter((r) => r.record && (r.record.reviewStatus || 'pending') === 'pending' && r.record.staffId !== ctx.session.staff?.id).map((r) => r.record!.id);
          return pendingIds.length > 0 ? (
            <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <span>{pendingIds.length} recorded lesson(s) awaiting your sign-off</span>
              <button className={btnPrimary} disabled={!!reviewBusy} onClick={() => void review(pendingIds, 'approved')}>
                <CheckCircle2 className="w-3 h-3" /> {reviewBusy === 'all' ? 'Approving…' : 'Approve all shown'}
              </button>
            </div>
          ) : null;
        })()}

        {loading ? (
          <Loading label="Loading records" />
        ) : bookRows.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-6 h-6" />}
            title="No scheme lessons or records for this class"
            hint="Generate the scheme of work for this learning area; its lessons will appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white p-4 text-slate-900">
            <div className="mb-3 text-center">
              <h2 className="text-sm font-bold uppercase tracking-wide">
                {learningArea} {gradeOf(filterStream)} Records of Work{filterTerm ? ` - ${termLabel(filterTerm)}` : ''}
              </h2>
            </div>
            <div className="mb-3 grid grid-cols-1 gap-x-8 gap-y-1 text-[10px] sm:grid-cols-2">
              <p><span className="font-bold uppercase">School:</span> {ctx.session.tenant?.name || '—'}</p>
              <p><span className="font-bold uppercase">Learning Area:</span> {learningArea}</p>
              <p><span className="font-bold uppercase">Name of Teacher:</span> {teacherName || '—'}</p>
              <p><span className="font-bold uppercase">Grade:</span> {gradeOf(filterStream)}</p>
              <p><span className="font-bold uppercase">Term:</span> {filterTerm ? termLabel(filterTerm) : 'All terms'}</p>
            </div>

            <table className="w-full min-w-[1050px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-100 text-[9px] uppercase tracking-wide">
                  <th className={`${cell} w-[9%]`}>Date</th>
                  <th className={`${cell} w-[7%]`}>Lesson</th>
                  <th className={`${cell} w-[14%]`}>Strand</th>
                  <th className={`${cell} w-[16%]`}>Sub-strand</th>
                  <th className={`${cell} w-[24%]`}>Work covered</th>
                  <th className={`${cell} w-[20%]`}>Reflection</th>
                  <th className={`${cell} w-[10%]`}>Sign</th>
                  <th className="no-print border border-slate-700 px-2 py-2 w-24 text-[9px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const active = form !== null && editingKey === row.key;
                  return (
                    <tr key={row.key} className={active ? 'bg-amber-50' : 'odd:bg-slate-50'}>
                      <td className={cell}>
                        {active ? (
                          <input
                            type="date"
                            className={cellInput}
                            value={form.day}
                            onChange={(e) => setForm({ ...form, day: e.target.value })}
                          />
                        ) : displayDate(row.day)}
                      </td>
                      <td className={cell}>
                        <span className="font-semibold">{row.lesson ? `L${row.lesson}` : '—'}</span>
                        {row.week > 0 && <span className="block text-[8px] text-slate-500">Wk {row.week}</span>}
                      </td>
                      <td className={cell}>
                        {active ? (
                          <input
                            className={cellInput}
                            value={form.strand}
                            onChange={(e) => setForm({ ...form, strand: e.target.value })}
                          />
                        ) : row.strand || '—'}
                      </td>
                      <td className={cell}>
                        {active ? (
                          <input
                            className={cellInput}
                            value={form.subStrand}
                            onChange={(e) => setForm({ ...form, subStrand: e.target.value })}
                          />
                        ) : (
                          <>
                            {row.subStrand || '—'}
                            {row.schemeId && (
                              <span className="mt-1 flex items-center gap-1 text-[8px] text-emerald-700" title="From the scheme of work">
                                <Link2 className="w-2.5 h-2.5" /> scheme
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td className={cell}>
                        {active ? (
                          <textarea
                            rows={4}
                            className={cellInput}
                            value={form.workCovered}
                            onChange={(e) => setForm({ ...form, workCovered: e.target.value })}
                          />
                        ) : <span className="whitespace-pre-line">{row.workCovered || '—'}</span>}
                      </td>
                      <td className={cell}>
                        {active ? (
                          <textarea
                            rows={4}
                            className={cellInput}
                            value={form.remarks}
                            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                            placeholder="What worked, who needs help, follow-up…"
                          />
                        ) : <span className="whitespace-pre-line">{row.remarks || '—'}</span>}
                      </td>
                      <td className={cell}>
                        {row.author || (row.day ? teacherName : '') || '—'}
                        {row.record && (() => {
                          const st = row.record.reviewStatus || 'pending';
                          return (
                            <div className="mt-1 space-y-0.5">
                              <span className={`inline-block rounded border px-1 py-0.5 text-[8px] font-semibold ${REVIEW_BADGE[st]}`}>{REVIEW_LABEL[st]}</span>
                              {st !== 'pending' && row.record.reviewedBy && (
                                <span className="block text-[8px] text-slate-500">{row.record.reviewedBy}{row.record.reviewedAt ? ` · ${displayDate(row.record.reviewedAt.slice(0, 10))}` : ''}</span>
                              )}
                              {st === 'returned' && row.record.reviewComment && (
                                <span className="block text-[8px] italic text-rose-700">“{row.record.reviewComment}”</span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="no-print border border-slate-700 px-2 py-2">
                        {active ? (
                          <div className="flex flex-col gap-1">
                            <button className={btnPrimary} onClick={() => void save()} disabled={saving}>
                              <Save className="w-3 h-3" /> {saving ? 'Saving…' : 'Save'}
                            </button>
                            <button className={btnGhost} onClick={clearEditor}>
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <button className={btnGhost} onClick={() => openBookRow(row)}>
                              <Edit className="w-3 h-3" /> {row.record ? 'Edit' : 'Record'}
                            </button>
                            {row.record && isReviewer && row.record.staffId !== ctx.session.staff?.id && (
                              (row.record.reviewStatus || 'pending') === 'approved' ? (
                                <button className={btnGhost} disabled={!!reviewBusy} onClick={() => void review([row.record!.id], 'pending')}>
                                  <Undo2 className="w-3 h-3" /> Undo
                                </button>
                              ) : (
                                <>
                                  <button className={btnPrimary} disabled={!!reviewBusy} onClick={() => void review([row.record!.id], 'approved')}>
                                    <CheckCircle2 className="w-3 h-3" /> Approve
                                  </button>
                                  <button className={btnGhost} disabled={!!reviewBusy} onClick={() => void review([row.record!.id], 'returned')}>
                                    <Undo2 className="w-3 h-3" /> Return
                                  </button>
                                </>
                              )
                            )}
                            {row.record && (
                              <button className={btnGhost} onClick={() => void remove(row.record!.id)}>
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-2 text-[9px] text-slate-500">
              Lessons come from the scheme of work. Date, work covered, reflection and sign are completed after the lesson.
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}
