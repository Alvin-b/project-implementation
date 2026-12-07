// @ts-nocheck
import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Smartphone, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AppCtx } from '../lib/context';
import { PageHeader, Panel, Loading, EmptyState, ErrorNote, inputCls, labelCls, btnPrimary, btnGhost, Badge } from '../components/ui';

const example = JSON.stringify({
  stream: 'Grade 1 Alpha', subjectId: 'math_p', term: 'Term 1 2027', save: false, fitToTerm: true,
  calendar: { startWeek: 1, endWeek: 13, lessonsPerWeek: 5, firstLesson: 1, lastLesson: 5, breakWeeks: [8] },
  selections: [{ strand: 'Numbers', subStrand: 'Whole Numbers' }],
}, null, 2);

export default function ApiAccess({ ctx }: { ctx: AppCtx }) {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState('Mobile app');
  const [issued, setIssued] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const res = await api.get('/api/integrations/keys'); setKeys(res.keys); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load API keys'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const copy = async (value, message) => {
    try { await navigator.clipboard.writeText(value); ctx.toast(message); }
    catch { setError('Could not copy automatically. Select the text and copy it.'); }
  };
  const issue = async () => {
    setBusy(true); setError('');
    try { const res = await api.post('/api/integrations/keys', { name }); setIssued(res); setName('Mobile app'); await load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not create the key'); }
    finally { setBusy(false); }
  };
  const revoke = async (id) => {
    if (!window.confirm('Revoke this key? Any mobile app or backend using it will stop working.')) return;
    try { await api.del('/api/integrations/keys', { id }); ctx.toast('API key revoked'); await load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not revoke the key'); }
  };
  const origin = window.location.origin;
  return <div className="space-y-6 animate-fadeIn">
    <PageHeader title="Mobile & Backend API" sub="Issue a private school key, then generate or read schemes from your mobile app or another backend" icon={<Smartphone className="w-5 h-5" />} />
    {error && <ErrorNote message={error} />}
    <Panel title="Create a school access key">
      <div className="grid md:grid-cols-[minmax(0,1fr)_auto] gap-3 items-end">
        <div><label htmlFor="api-key-name" className={labelCls}>Key name</label><input id="api-key-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></div>
        <button className={btnPrimary} disabled={busy || !name.trim()} onClick={issue}><Plus className="w-4 h-4" />{busy ? 'Creating…' : 'Create key'}</button>
      </div>
      <p className="text-[11px] text-slate-500 mt-3">Each key can read curriculum, preview and save schemes for this school only. Keep it in the mobile app’s secure storage or on your backend—not in public source code.</p>
    </Panel>
    {issued && <Panel title="Copy this key now">
      <p className="text-xs text-amber-300 mb-3">For security, the full key is shown only once.</p>
      <code className="block break-all bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-emerald-300">{issued.key}</code>
      <button className={`${btnGhost} mt-3`} onClick={() => copy(issued.key, 'API key copied')}><Copy className="w-4 h-4" />Copy key</button>
    </Panel>}
    <Panel title="Issued keys">
      {loading ? <Loading /> : keys.length === 0 ? <EmptyState title="No API keys yet" hint="Create one for your mobile app or backend integration." /> : <div className="space-y-2">{keys.map((key) => <div key={key.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 py-3 last:border-0">
        <div><p className="text-xs font-semibold text-slate-200">{key.name}</p><p className="text-[11px] text-slate-500"><code>{key.prefix}…</code> · Created {key.createdAt}{key.lastUsedAt ? ` · Last used ${key.lastUsedAt}` : ''}</p></div>
        <div className="flex items-center gap-2">{key.revokedAt ? <Badge>Revoked</Badge> : <><Badge>Active</Badge><button className="text-rose-400 p-2" aria-label={`Revoke ${key.name}`} onClick={() => revoke(key.id)}><Trash2 className="w-4 h-4" /></button></>}</div>
      </div>)}</div>}
    </Panel>
    <Panel title="Endpoints">
      <div className="space-y-3 text-xs text-slate-300">
        <p>Send every request with <code>Authorization: Bearer YOUR_SCHOOL_KEY</code> and <code>Content-Type: application/json</code>.</p>
        {[['GET', '/api/public/v1/curriculum?grade=Grade%201&subject=math_p', 'Ordered curriculum strands and sub-strands'], ['POST', '/api/public/v1/schemes/generate', 'Preview by default; set save: true to store the rows'], ['GET', '/api/public/v1/schemes?stream=Grade%201%20Alpha&subjectId=math_p&term=Term%201%202027', 'Read a saved scheme in week and lesson order']].map(([method, path, note]) => <div key={path} className="bg-slate-950 border border-slate-800 rounded-xl p-3"><p><strong>{method}</strong> <code className="break-all">{origin}{path}</code></p><p className="text-slate-500 mt-1">{note}</p></div>)}
        <div><div className="flex items-center justify-between gap-3 mb-2"><h4 className="font-semibold">Generation request example</h4><button className={btnGhost} onClick={() => copy(example, 'Request example copied')}><Copy className="w-3 h-3" />Copy JSON</button></div><pre className="overflow-x-auto bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-300">{example}</pre></div>
        <p className="text-slate-500">Leave <code>selections</code> empty to include the whole learning area. <code>fitToTerm: true</code> proportionally allocates every free teaching slot while skipping breaks and existing lessons. Preview calls do not change school data.</p>
      </div>
    </Panel>
  </div>;
}
