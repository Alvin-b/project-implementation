// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { Users, UserPlus, Eye, Award, Search, Sparkles, X, GraduationCap, ClipboardCheck, Medal } from 'lucide-react';
import { api, ApiError, planSpec, PLAN_LIMIT_CODES } from '../lib/api';
import type { AppCtx } from '../lib/context';
import type { NewLearnerInput } from '../lib/types';
import { STREAMS, GRADES, gradeLevelForStream } from '../lib/curriculum';
import {
  Panel, PageHeader, inputCls, labelCls, btnPrimary, btnGhost, Modal,
  EmptyState, ErrorNote, Badge,
} from '../components/ui';

const EMPTY: any = {
  name: '', gender: 'Male', stream: 'Grade 7 Eta', gradeLevel: 'Grade 7',
  admissionNo: '', nemisUpi: '', knecNo: '', guardianPhone: '',
  boarding: false, admissionFeePaid: false,
};

export default function LearnersPage({ ctx }: { ctx: AppCtx }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<NewLearnerInput>(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [gradeFilter, setGradeFilter] = useState('All grades');
  const [demoLearners, setDemoLearners] = useState<any[]>([]);
  const [portfolioLearner, setPortfolioLearner] = useState<any | null>(null);
  const [portfolio, setPortfolio] = useState<any>({ loading: false, marks: [], attendance: [], observations: [], records: [] });
  const spec = planSpec(ctx.session.tenant?.plan);

  const atLimit = ctx.learners.length >= spec.maxLearners;

  const demoStorageKey = `elimu-demo-learners-v1:${ctx.session.tenant?.id || 'local'}`;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(demoStorageKey);
      setDemoLearners(stored ? JSON.parse(stored) : []);
    } catch { setDemoLearners([]); }
  }, [demoStorageKey]);

  useEffect(() => {
    try {
      if (demoLearners.length) window.localStorage.setItem(demoStorageKey, JSON.stringify(demoLearners));
      else window.localStorage.removeItem(demoStorageKey);
    } catch { /* Keep the app usable if browser storage is unavailable. */ }
  }, [demoLearners, demoStorageKey]);

  const roster = useMemo(() => {
    const q = ctx.query.trim().toLowerCase();
    const demos = demoLearners.filter((l) => {
      if (ctx.stream !== 'All Streams' && l.stream !== ctx.stream) return false;
      return !q || l.name.toLowerCase().includes(q) || l.admissionNo.toLowerCase().includes(q);
    });
    return [...ctx.visibleLearners, ...demos].filter((l) => gradeFilter === 'All grades' || l.gradeLevel === gradeFilter);
  }, [ctx.visibleLearners, ctx.query, ctx.stream, demoLearners, gradeFilter]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof ctx.visibleLearners>();
    for (const l of roster) {
      map.set(l.stream, [...(map.get(l.stream) || []), l]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [roster]);

  const generateDemoLearners = () => {
    const firstNames = ['Amani', 'Baraka', 'Chebet', 'Dayo', 'Esi', 'Faraji', 'Halima', 'Imani', 'Jabari', 'Kamau', 'Lulu', 'Malaika', 'Nia', 'Ochieng', 'Pendo', 'Rehema', 'Sanaa', 'Taji', 'Wanjiku', 'Zuri'];
    const familyNames = ['Achieng', 'Adhiambo', 'Kamau', 'Kiptoo', 'Mutua', 'Mwangi', 'Njoroge', 'Odhiambo', 'Omondi', 'Wanjiru'];
    const cohort = Array.from({ length: 2000 }, (_, i) => {
      const gradeLevel = GRADES[i % GRADES.length];
      const stream = STREAMS.find((s) => gradeLevelForStream(s) === gradeLevel) || STREAMS[i % STREAMS.length];
      const n = i + 1;
      return {
        id: `demo-${n}`, isDemo: true, name: `${firstNames[i % firstNames.length]} ${familyNames[Math.floor(i / firstNames.length) % familyNames.length]} ${String(n).padStart(4, '0')}`,
        gender: i % 2 ? 'Female' : 'Male', stream, gradeLevel, admissionNo: `DEMO-${String(n).padStart(5, '0')}`,
        nemisUpi: '', knecNo: '', guardianPhone: '', feeTotal: 0, feePaid: 0, feeBalance: 0, attendancePct: 82 + (i % 19),
        demoTests: [{ title: 'Demo Mathematics CAT 1', subject: 'Mathematics', score: 55 + (i % 46), day: '2026-10-14' }, { title: 'Demo English CAT 1', subject: 'English', score: 50 + ((i * 3) % 51), day: '2026-11-06' }],
        demoAchievements: [{ title: i % 2 ? 'Reading progress award' : 'Teamwork recognition', day: '2026-11-20', detail: 'Synthetic demonstration record — not a real learner achievement.' }],
      };
    });
    setDemoLearners(cohort);
    setGradeFilter('All grades');
    ctx.toast('Generated 2,000 local demo learners. They are not sent to the school database.');
  };

  useEffect(() => {
    if (!portfolioLearner) return;
    if (portfolioLearner.isDemo) {
      setPortfolio({ loading: false, marks: portfolioLearner.demoTests || [], attendance: [], observations: [], records: portfolioLearner.demoAchievements || [], demo: true });
      return;
    }
    let cancelled = false;
    setPortfolio({ loading: true, marks: [], attendance: [], observations: [], records: [], demo: false });
    const id = encodeURIComponent(portfolioLearner.id);
    Promise.allSettled([
      api.get(`/api/marks?learner=${id}`),
      api.get('/api/attendance'),
      api.get('/api/observations'),
      ...['portfolio', 'competencies', 'values', 'sba', 'clubs'].map((module) => api.get(`/api/cbc?module=${module}&learnerId=${id}`)),
    ]).then((results: any[]) => {
      if (cancelled) return;
      const [marks, attendance, observations, ...modules] = results;
      const records = modules.flatMap((r: any) => r.status === 'fulfilled' ? (r.value.records || []) : []);
      setPortfolio({ loading: false,
        marks: marks.status === 'fulfilled' ? marks.value.marks || [] : [],
        attendance: attendance.status === 'fulfilled' ? (attendance.value.records || []).filter((x: any) => x.learnerId === portfolioLearner.id) : [],
        observations: observations.status === 'fulfilled' ? (observations.value.observations || []).filter((x: any) => x.learnerId === portfolioLearner.id) : [],
        records, demo: false });
    });
    return () => { cancelled = true; };
  }, [portfolioLearner]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.admissionNo.trim()) {
      setError('Learner name and admission number are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post('/api/learners', form);
      await ctx.reloadLearners();
      setForm(EMPTY);
      setOpen(false);
      ctx.toast(`${form.name} enrolled`);
    } catch (err) {
      if (err instanceof ApiError && err.code === PLAN_LIMIT_CODES.LEARNER_LIMIT) {
        setError(`Your ${spec.name} plan allows up to ${spec.maxLearners} learners. Upgrade to enrol more.`);
      } else {
        setError(err instanceof ApiError ? err.message : 'Failed to enrol learner');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Learners"
        sub={`${ctx.learners.length} enrolled · plan capacity ${spec.maxLearners >= 100000 ? 'unlimited' : spec.maxLearners}`}
        icon={<Users className="w-4 h-4" />}
        actions={<div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={generateDemoLearners} title="Generate an isolated local demo cohort"><Sparkles className="w-4 h-4" /> Generate 2,000 demo learners</button>
          {demoLearners.length > 0 && <button className={btnGhost} onClick={() => setDemoLearners([])}>Clear demo cohort</button>}
          <button className={btnPrimary} onClick={() => { setError(''); setOpen(true); }} disabled={atLimit} title={atLimit ? 'Plan limit reached' : 'Enrol a new learner'}>
            <UserPlus className="w-4 h-4" /> Enrol New Learner
          </button>
        </div>}
      />

      {atLimit && (
        <ErrorNote
          message={`Plan limit reached: ${spec.name} includes up to ${spec.maxLearners} learners. Open Plan & Billing to upgrade.`}
        />
      )}

      <Panel
        title="Enrolment roster"
        icon={<Users className="w-4 h-4 text-indigo-400" />}
        right={
          <div className="flex flex-wrap gap-2">
            <select className={inputCls + ' w-40'} aria-label="Filter by grade" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
              <option>All grades</option>{GRADES.map((grade) => <option key={grade}>{grade}</option>)}
            </select>
            <div className="relative"><Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className={inputCls + ' pl-8 w-56'} placeholder="Filter by name or adm no…" value={ctx.query} onChange={(e) => ctx.setQuery(e.target.value)} />
            </div>
          </div>
        }
      >
        {roster.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title={ctx.learners.length === 0 && demoLearners.length === 0 ? 'No learners enrolled yet' : 'No learners match your filters'}
            hint={ctx.learners.length === 0 && demoLearners.length === 0 ? 'Enrol your first learner or generate a local demo cohort.' : 'Clear the search, grade, or stream filters.'}
          />
        ) : (
          <div className="space-y-6">
            {groups.map(([stream, list]) => (
              <div key={stream} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">{stream}</h4>
                  <span className="text-[11px] text-slate-500">{list.length} learners</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {list.map((l) => (
                    <div
                      key={l.id}
                      className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex justify-between items-start gap-3 hover:border-indigo-500/40 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {l.name.slice(0, 1)}
                          </span>
                          <button
                            type="button"
                            title="Open learner portfolio"
                            onClick={() => setPortfolioLearner(l)}
                            className="text-xs font-semibold text-white truncate text-left hover:text-indigo-300 underline-offset-4 hover:underline"
                          >
                            {l.name}{l.isDemo && <span className="ml-2 rounded bg-fuchsia-500/10 px-1.5 py-0.5 text-[9px] text-fuchsia-300">DEMO</span>}
                          </button>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-1.5 truncate">
                          {l.admissionNo} · {l.nemisUpi}
                        </div>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <Badge tone="bg-slate-950 text-slate-400 border-slate-800">{l.gradeLevel}</Badge>
                          {!l.isDemo && <Badge tone={l.feeBalance > 0 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'}>
                            {l.feeBalance > 0 ? `Bal ${l.feeBalance.toLocaleString()}` : 'Fees clear'}
                          </Badge>}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <button
                          title="View portfolio"
                          onClick={() => setPortfolioLearner(l)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-300 hover:border-indigo-500/50 transition-all"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title="View saved achievements and marks"
                          onClick={() => setPortfolioLearner(l)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-300 hover:border-indigo-500/50 transition-all"
                        >
                          <Award className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {demoLearners.length > 0 && <p className="text-xs text-fuchsia-300">Demo cohort: {demoLearners.length.toLocaleString()} synthetic learners stored only in this browser. They are never sent to the school server.</p>}

      <Modal open={!!portfolioLearner} onClose={() => setPortfolioLearner(null)} title={portfolioLearner ? `${portfolioLearner.name} · Learner portfolio` : 'Learner portfolio'}>
        {portfolioLearner && <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400"><GraduationCap className="h-4 w-4" />{portfolioLearner.gradeLevel} · {portfolioLearner.stream} · Admission {portfolioLearner.admissionNo}
            {portfolio.demo && <Badge tone="bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/30">Synthetic demo profile</Badge>}
          </div>
          {portfolio.loading ? <p className="py-8 text-center text-sm text-slate-400">Loading portfolio…</p> : <>
            <section><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><ClipboardCheck className="h-4 w-4 text-indigo-300" />Saved test / assessment results</h3>
              {(portfolio.demo ? portfolio.marks : portfolio.marks).length ? <div className="space-y-2">{(portfolio.demo ? portfolio.marks : portfolio.marks).map((m: any, i: number) => <div key={m.id || `${m.subjectId}-${i}`} className="flex justify-between rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"><span>{m.title || m.subjectId || m.subject} · {m.day || m.term || ''}</span><strong>{m.score}% {m.rubric ? `· ${m.rubric}` : ''}</strong></div>)}</div> : <p className="text-xs text-slate-500">No saved marks found for this learner.</p>}
            </section>
            <section><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><Medal className="h-4 w-4 text-amber-300" />Achievements and portfolio evidence</h3>
              {portfolio.records.length ? <div className="space-y-2">{portfolio.records.map((r: any, i: number) => <article key={r.id || i} className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"><div className="flex justify-between gap-3"><strong>{r.title || r.data?.achievement || r.data?.competency || r.data?.value || r.data?.activity || r.module}</strong><span className="text-slate-500">{r.day || r.createdAt || ''}</span></div><p className="mt-1 text-slate-400">{r.data?.evidence || r.data?.note || r.data?.reflection || r.data?.achievement || r.data?.comment || ''}</p><span className="mt-1 inline-block text-[10px] uppercase text-indigo-300">{r.module || 'achievement'}</span></article>)}</div> : <p className="text-xs text-slate-500">No achievement or portfolio evidence has been saved yet.</p>}
              {portfolio.observations.map((o: any) => <article key={o.id} className="mt-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"><strong>Teacher observation · {o.day}</strong><p className="mt-1 text-slate-400">{o.note}</p></article>)}
            </section>
            {!portfolio.demo && <p className="text-[11px] text-slate-500">Marks shown reflect the current saved score per learning area. Full test-by-test history requires the assessment-history backend enhancement.</p>}
          </>}
        </div>}
      </Modal>

      <Modal open={open} onClose={() => setOpen(false)} title="Enrol New Learner">
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Full name *</label>
              <input
                className={inputCls}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Amina Wanjiku Mohamed"
              />
            </div>
            <div>
              <label className={labelCls}>Gender</label>
              <select className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option>Male</option>
                <option>Female</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Stream</label>
              <select
                className={inputCls}
                value={form.stream}
                onChange={(e) =>
                  setForm({
                    ...form,
                    stream: e.target.value,
                    gradeLevel: gradeLevelForStream(e.target.value),
                  })
                }
              >
                {STREAMS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Admission No *</label>
              <input
                className={inputCls}
                value={form.admissionNo}
                onChange={(e) => setForm({ ...form, admissionNo: e.target.value })}
                placeholder="e.g. 7051"
              />
            </div>
            <div>
              <label className={labelCls}>NEMIS UPI</label>
              <input
                className={inputCls}
                value={form.nemisUpi}
                onChange={(e) => setForm({ ...form, nemisUpi: e.target.value })}
                placeholder="NEM-xxxx"
              />
            </div>
            <div>
              <label className={labelCls}>KNEC No</label>
              <input
                className={inputCls}
                value={form.knecNo}
                onChange={(e) => setForm({ ...form, knecNo: e.target.value })}
                placeholder="KNC-2026-xxxx"
              />
            </div>
            <div>
              <label className={labelCls}>Guardian phone</label>
              <input
                className={inputCls}
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                placeholder="+2547…"
              />
            </div>
            <div className="col-span-2 flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={(form as any).boarding || false}
                  onChange={(e) => setForm({ ...form, boarding: e.target.checked } as any)}
                  className="rounded border-slate-700"
                />
                Boarding student
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={(form as any).admissionFeePaid || false}
                  onChange={(e) => setForm({ ...form, admissionFeePaid: e.target.checked } as any)}
                  className="rounded border-slate-700"
                />
                Admission fee paid
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className={btnPrimary} disabled={saving}>
              {saving ? 'Enrolling…' : 'Enrol learner'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
