// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Download, Paperclip, Pencil } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import { STREAMS } from '../lib/curriculum';
import { MODULES, BASE_KEYS, TERMS, fileToBase64 } from '../lib/cbc';
import { Panel, PageHeader, Modal, inputCls, selectCls, labelCls, btnPrimary, btnGhost, EmptyState, ErrorNote, Badge, StatCard } from '../components/ui';

const valueOf = (rec, key) => {
  if (key === 'learner') return rec.learnerName || '';
  if (key === 'stream') return rec.stream;
  if (BASE_KEYS.includes(key)) return rec[key] || '';
  return rec.data?.[key] ?? '';
};

export default function CbcModule({ ctx, module, icon }: { ctx: AppCtx; module: string; icon?: any }) {
  const def = MODULES[module];
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<any>({});
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const streamOptions = ctx.session.streams === null ? [...STREAMS] : ctx.session.streams;
  const learnerOptions = ctx.visibleLearners.length ? ctx.visibleLearners : ctx.learners;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get(`/api/cbc?module=${module}`);
      setRecords(res.records);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Failed to load records'); }
    finally { setLoading(false); }
  }, [module]);
  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => records.filter((r) => ctx.stream === 'All Streams' || r.stream === ctx.stream), [records, ctx.stream]);

  const startNew = () => {
    setDraft({ day: new Date().toISOString().slice(0, 10), term: TERMS[0], stream: ctx.stream !== 'All Streams' ? ctx.stream : streamOptions[0] });
    setFile(null); setError(''); setOpen(true);
  };
  const startEdit = (r) => {
    setDraft({ id: r.id, learner: r.learnerId, stream: r.stream, title: r.title, day: r.day, term: r.term, ...r.data });
    setFile(null); setError(''); setOpen(true);
  };

  const save = async () => {
    for (const f of def.fields) {
      if (f.required && f.type !== 'file' && String(draft[f.key] ?? '').trim() === '') { setError(`${f.label} is required`); return; }
    }
    const data = {};
    for (const f of def.fields) if (!BASE_KEYS.includes(f.key)) data[f.key] = draft[f.key] ?? '';
    const payload: any = { module, id: draft.id, learnerId: draft.learner, stream: draft.stream, title: draft.title || '', day: draft.day || '', term: draft.term || '', data };
    if (file) {
      if (file.size > 5 * 1024 * 1024) { setError('Files must be 5 MB or smaller'); return; }
      payload.file = { name: file.name, type: file.type, base64: await fileToBase64(file) };
    }
    setSaving(true); setError('');
    try {
      if (draft.id) await api.put('/api/cbc', payload); else await api.post('/api/cbc', payload);
      setOpen(false); ctx.toast('Saved'); await load();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Failed to save'); }
    finally { setSaving(false); }
  };

  const remove = async (r) => {
    if (!window.confirm('Delete this record?')) return;
    try { await api.del('/api/cbc', { module, id: r.id }); ctx.toast('Deleted'); await load(); }
    catch (e) { ctx.toast(e instanceof ApiError ? e.message : 'Failed to delete', 'err'); }
  };

  const openFile = async (r) => {
    try { const res = await api.get(`/api/cbc/file?id=${encodeURIComponent(r.id)}`); window.open(res.url, '_blank', 'noopener'); }
    catch (e) { ctx.toast(e instanceof ApiError ? e.message : 'Could not open file', 'err'); }
  };

  const listFields = def.fields.filter((f) => f.list);
  const summary = moduleSummary(module, visible);

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader title={def.title} sub={def.sub} icon={icon}
        actions={<>
          {module === 'sba' && <a className={btnGhost} href="/api/cbc/sba.csv"><Download className="w-4 h-4" /> KNEC CSV</a>}
          <button className={btnPrimary} onClick={startNew}><Plus className="w-4 h-4" /> {def.addLabel}</button>
        </>} />
      {summary && <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{summary.map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={icon} foot={s.foot} />)}</div>}
      {error && !open && <ErrorNote message={error} />}
      <Panel title={`${visible.length} record${visible.length === 1 ? '' : 's'}`} icon={icon}>
        {loading ? <p className="text-xs text-slate-400">Loading…</p> : visible.length === 0 ? (
          <EmptyState title="Nothing recorded yet" hint={`Use “${def.addLabel}” to add the first entry.`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 uppercase text-[10px] tracking-wider">
                <tr>{listFields.map((f) => <th key={f.key} className="py-2 pr-3">{f.label.replace(/ \(.*\)$/, '')}</th>)}
                  {module === 'sba' && <th className="py-2 pr-3">Level</th>}<th className="py-2 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {visible.map((r) => (
                  <tr key={r.id} className="text-slate-200 align-top">
                    {listFields.map((f) => <td key={f.key} className="py-2 pr-3 whitespace-pre-line max-w-xs">{String(valueOf(r, f.key))}</td>)}
                    {module === 'sba' && <td className="py-2 pr-3"><Badge>{r.data.level}</Badge></td>}
                    <td className="py-2 text-right whitespace-nowrap">
                      {r.data?.file && <button className="text-indigo-300 hover:text-white mr-3" onClick={() => openFile(r)} aria-label="Open file"><Paperclip className="w-4 h-4 inline" /></button>}
                      <button className="text-slate-400 hover:text-white mr-3" onClick={() => startEdit(r)} aria-label="Edit"><Pencil className="w-4 h-4 inline" /></button>
                      <button className="text-rose-400 hover:text-rose-300" onClick={() => remove(r)} aria-label="Delete"><Trash2 className="w-4 h-4 inline" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title={draft.id ? 'Edit record' : def.addLabel}>
        <div className="space-y-3">
          {def.fields.map((f) => {
            const id = `cbc-${f.key}`;
            const set = (v) => setDraft({ ...draft, [f.key]: v });
            const v = draft[f.key] ?? '';
            if ((f.type === 'learner' || f.type === 'stream') && draft.id) return null;
            return (
              <div key={f.key}>
                <label htmlFor={id} className={labelCls}>{f.label}{f.required ? ' *' : ''}</label>
                {f.type === 'learner' ? (
                  <select id={id} className={selectCls} value={v} onChange={(e) => set(e.target.value)}>
                    <option value="">Choose learner…</option>
                    {learnerOptions.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.stream}</option>)}
                  </select>
                ) : f.type === 'stream' ? (
                  <select id={id} className={selectCls} value={v} onChange={(e) => set(e.target.value)}>
                    {streamOptions.map((s) => <option key={s}>{s}</option>)}
                  </select>
                ) : f.type === 'select' || f.type === 'term' ? (
                  <select id={id} className={selectCls} value={v} onChange={(e) => set(e.target.value)}>
                    <option value="">—</option>
                    {(f.options || TERMS).map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea id={id} rows={3} className={inputCls} value={v} onChange={(e) => set(e.target.value)} />
                ) : f.type === 'file' ? (
                  <>
                    <input id={id} type="file" accept="image/*,audio/*,video/*,application/pdf" className="text-xs text-slate-300" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    {draft.file?.name && !file && <p className="text-[11px] text-slate-500 mt-1">Current: {draft.file.name}</p>}
                  </>
                ) : (
                  <input id={id} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} className={inputCls} value={v} onChange={(e) => set(e.target.value)} />
                )}
              </div>
            );
          })}
          {error && <ErrorNote message={error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button className={btnGhost} onClick={() => setOpen(false)}>Cancel</button>
            <button className={btnPrimary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function moduleSummary(module, rows) {
  if (module === 'capitation') {
    const sum = (k) => rows.filter((r) => r.data.kind === k).reduce((a, r) => a + Number(r.data.amount || 0), 0);
    const inn = sum('Received'), out = sum('Spent');
    const fmt = (n) => `KES ${n.toLocaleString()}`;
    return [{ label: 'Received', value: fmt(inn) }, { label: 'Spent', value: fmt(out) }, { label: 'Balance', value: fmt(inn - out) }];
  }
  if (module === 'textbooks') {
    const out = rows.filter((r) => r.data.status === 'Issued');
    const learners = new Set(out.map((r) => r.learnerId)).size;
    const bySubject = {};
    out.forEach((r) => { const s = r.data.subject || '—'; bySubject[s] = (bySubject[s] || 0) + 1; });
    const lost = rows.filter((r) => r.data.status === 'Lost').length;
    return [
      { label: 'Books out', value: out.length },
      { label: 'Learners with books', value: learners },
      { label: 'Lost', value: lost },
      { label: 'Ratio (learners : book)', value: out.length ? `1 : ${(out.length / Math.max(1, learners)).toFixed(1)}` : '—', foot: Object.entries(bySubject).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(' · ') },
    ];
  }
  if (module === 'feeding') {
    const today = new Date().toISOString().slice(0, 10);
    const t = rows.filter((r) => r.day === today).reduce((a, r) => a + Number(r.data.served || 0), 0);
    return [{ label: 'Served today', value: t }, { label: 'Meals logged', value: rows.length }];
  }
  return null;
}
