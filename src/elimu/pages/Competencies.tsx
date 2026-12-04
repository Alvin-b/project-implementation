// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Save, Star } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import { CORE_COMPETENCIES, NATIONAL_VALUES, LEVELS, LEVEL_LABELS, TERMS, ASSESSMENT_TOOLS } from '../lib/cbc';
import { Panel, PageHeader, selectCls, labelCls, inputCls, btnPrimary, EmptyState, ErrorNote } from '../components/ui';

export default function Competencies({ ctx }: { ctx: AppCtx }) {
  const [term, setTerm] = useState(TERMS[0]);
  const [records, setRecords] = useState([]);
  const [learnerId, setLearnerId] = useState('');
  const [ratings, setRatings] = useState({});
  const [values, setValues] = useState({});
  const [comment, setComment] = useState('');
  const [activity, setActivity] = useState('');
  const [tool, setTool] = useState(ASSESSMENT_TOOLS[0]);
  const [evidence, setEvidence] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reflection, setReflection] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const learners = ctx.visibleLearners;

  const load = useCallback(async () => {
    try { const res = await api.get('/api/cbc?module=competencies'); setRecords(res.records); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Failed to load'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!learnerId && learners[0]) setLearnerId(learners[0].id); }, [learners, learnerId]);

  const current = useMemo(() => records.find((r) => r.learnerId === learnerId && r.term === term), [records, learnerId, term]);
  useEffect(() => {
    setRatings(current?.data.ratings || {}); setValues(current?.data.values || {}); setComment(current?.data.comment || '');
    setActivity(current?.data.activity || ''); setTool(current?.data.tool || ASSESSMENT_TOOLS[0]);
    setEvidence(current?.data.evidence || ''); setFeedback(current?.data.feedback || '');
    setReflection(current?.data.reflection || ''); setNextStep(current?.data.nextStep || '');
  }, [current?.id, learnerId, term]);

  const save = async () => {
    setSaving(true); setError('');
    if (!learnerId || !activity.trim() || !evidence.trim()) { setError('Learner, activity and evidence are required'); setSaving(false); return; }
    const payload = { module: 'competencies', learnerId, term, title: `Competency evidence · ${activity.trim()}`, data: { ratings, values, comment, activity, tool, evidence, feedback, reflection, nextStep, evidenceStatus: 'draft' } };
    try {
      if (current) await api.put('/api/cbc', { ...payload, id: current.id }); else await api.post('/api/cbc', payload);
      ctx.toast('Competency ratings saved'); await load();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Failed to save'); }
    finally { setSaving(false); }
  };

  const rated = new Set(records.filter((r) => r.term === term).map((r) => r.learnerId));
  const grid = (items, state, setState) => (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <span className="text-xs text-slate-200 min-w-0">{it.label}</span>
          <div className="flex gap-1 shrink-0" role="group" aria-label={it.label}>
            {LEVELS.map((lv) => (
              <button key={lv} type="button" title={LEVEL_LABELS[lv]} onClick={() => setState({ ...state, [it.id]: lv })}
                className={`w-10 py-1.5 rounded-lg text-[11px] font-bold border ${state[it.id] === lv ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'}`}>{lv}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  if (!learners.length) return <EmptyState title="No learners in this view" hint="Enrol learners or change the class filter." />;

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader title="Core Competencies & Values" sub="Rate each learner on the 7 CBC core competencies and the national values — printed on the report card" icon={<Star className="w-5 h-5" />} />
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-6">
        <Panel title="Learners">
          <label className={labelCls} htmlFor="comp-term">Term</label>
          <select id="comp-term" className={`${selectCls} mb-3`} value={term} onChange={(e) => setTerm(e.target.value)}>{TERMS.map((t) => <option key={t}>{t}</option>)}</select>
          <div className="space-y-1 max-h-[60vh] overflow-y-auto">
            {learners.map((l) => (
              <button key={l.id} onClick={() => setLearnerId(l.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs flex justify-between ${l.id === learnerId ? 'bg-indigo-600/20 text-white' : 'text-slate-300 hover:bg-slate-800'}`}>
                <span className="truncate">{l.name}</span>{rated.has(l.id) && <span className="text-emerald-400">✓</span>}
              </button>
            ))}
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Core competencies">{grid(CORE_COMPETENCIES, ratings, setRatings)}</Panel>
          <Panel title="National values">{grid(NATIONAL_VALUES, values, setValues)}</Panel>
          <Panel title="Evidence record">
            <div className="grid md:grid-cols-2 gap-3 mb-3">
              <div><label className={labelCls} htmlFor="comp-activity">Activity / context *</label><input id="comp-activity" className={inputCls} value={activity} onChange={(e) => setActivity(e.target.value)} placeholder="e.g. Group investigation or community clean-up" /></div>
              <div><label className={labelCls} htmlFor="comp-tool">Evidence tool *</label><select id="comp-tool" className={selectCls} value={tool} onChange={(e) => setTool(e.target.value)}>{ASSESSMENT_TOOLS.map((item) => <option key={item}>{item}</option>)}</select></div>
            </div>
            <label className={labelCls} htmlFor="comp-evidence">Observable evidence *</label>
            <textarea id="comp-evidence" rows={3} className={`${inputCls} mb-3`} value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="Describe what the learner did, said, created or demonstrated." />
            <div className="grid md:grid-cols-2 gap-3">
              <div><label className={labelCls} htmlFor="comp-feedback">Feedback given</label><textarea id="comp-feedback" rows={2} className={inputCls} value={feedback} onChange={(e) => setFeedback(e.target.value)} /></div>
              <div><label className={labelCls} htmlFor="comp-reflection">Learner reflection</label><textarea id="comp-reflection" rows={2} className={inputCls} value={reflection} onChange={(e) => setReflection(e.target.value)} /></div>
            </div>
            <label className={`${labelCls} mt-3`} htmlFor="comp-next">Next learning step / intervention</label>
            <textarea id="comp-next" rows={2} className={inputCls} value={nextStep} onChange={(e) => setNextStep(e.target.value)} />
          </Panel>
          <Panel title="Class teacher's comment">
            <textarea aria-label="Class teacher's comment" rows={3} className={inputCls} value={comment} onChange={(e) => setComment(e.target.value)} />
            {error && <div className="mt-3"><ErrorNote message={error} /></div>}
            <div className="flex justify-end mt-3"><button className={btnPrimary} onClick={save} disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save ratings'}</button></div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
