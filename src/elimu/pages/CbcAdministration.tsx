// @ts-nocheck
import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Download, Printer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '../lib/api';
import { printDocument, escapeHtml } from '../lib/print';
import { PageHeader, Panel, inputCls, labelCls, ErrorNote, Loading, EmptyState } from '../components/ui';

export default function CbcAdministration({ ctx, mode }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState('');
  const [learnerId, setLearnerId] = useState('');
  const [issued, setIssued] = useState(null);
  const load = useCallback(async () => {
    if (mode === 'kemis') return;
    setLoading(true); setError('');
    try { const res = await api.get(mode === 'tpad' ? `/api/tpad?from=${from}` : '/api/parent-links'); setItems(res.teachers || res.links || []); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [mode, from]);
  useEffect(() => { void load(); }, [load]);
  const learner = ctx.learners.find((l) => l.id === learnerId) || ctx.visibleLearners[0];
  const issue = async () => {
    if (!learner) return;
    if (items.some((i) => i.learnerId === learner.id) && !window.confirm('Replace this learner’s existing parent code? The old code will stop working.')) return;
    setLoading(true); setError('');
    try { const res = await api.post('/api/parent-links', { learnerId: learner.id }); setIssued({ code: res.code, name: learner.name }); await load(); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  const revoke = async (id) => {
    if (!window.confirm('Revoke parent access for this learner?')) return;
    try { await api.del('/api/parent-links', { learnerId: id }); setIssued(null); await load(); }
    catch (e) { setError(e.message); }
  };
  const transfer = () => {
    if (!learner) return;
    const school = escapeHtml(ctx.session.tenant.name);
    printDocument('Learner transfer letter', `<h1>${school}</h1><h2>Learner Transfer Letter</h2><p>Date: ${new Date().toISOString().slice(0, 10)}</p><p>To the receiving Head Teacher,</p><p>This letter confirms that <strong>${escapeHtml(learner.name)}</strong>, Admission No. ${escapeHtml(learner.admissionNo)}, UPI ${escapeHtml(learner.nemisUpi || 'Not recorded')}, attended ${school} in ${escapeHtml(learner.stream)}.</p><p>Receiving school: _____________________________________</p><p>Reason for transfer: __________________________________</p><p>Effective date: _______________________________________</p><p>Head Teacher: __________________ Signature: __________________</p><p>School stamp: _________________________________________</p>`);
  };
  const titles = { parentlinks: 'Parent Access Codes', tpad: 'Teacher TPAD Evidence', kemis: 'Learner Exports & Transfers' };
  return <div className="space-y-6">
    <PageHeader title={titles[mode]} icon={<KeyRound className="size-5" />} />
    {error && <ErrorNote message={error} />}
    {mode !== 'tpad' && <div className="space-y-3"><label htmlFor="admin-learner" className={labelCls}>Learner</label><select id="admin-learner" className={inputCls} value={learner?.id || ''} onChange={(e) => { setLearnerId(e.target.value); setIssued(null); }}>{ctx.visibleLearners.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.stream}</option>)}</select>
      {mode === 'parentlinks' ? <Button onClick={issue} disabled={loading || !learner}><KeyRound />Issue / replace access code</Button> : <div className="flex flex-wrap gap-3"><Button asChild variant="outline"><a href="/api/kemis.csv"><Download />Export learner CSV</a></Button><Button variant="outline" onClick={transfer} disabled={!learner}><Printer />Transfer letter</Button></div>}
    </div>}
    {issued && <div className="space-y-3 border-y border-border py-4"><h3 className="font-semibold">{issued.name}</h3><p className="font-mono break-all">{issued.code}</p><Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`${issued.name}\nParent access: ${window.location.origin}/parent\nAccess code: ${issued.code}`); ctx.toast('Parent access details copied'); } catch { setError('Could not copy. Select and copy the code above.'); } }}><Copy />Copy parent access details</Button></div>}
    {mode === 'tpad' && <div><label htmlFor="tpad-from" className={labelCls}>Evidence from</label><input id="tpad-from" type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></div>}
    {mode !== 'kemis' && <Panel title={mode === 'tpad' ? 'Teacher evidence' : 'Issued access'}>{loading ? <Loading /> : items.length === 0 ? <EmptyState title={mode === 'tpad' ? 'No teachers yet' : 'No parent access codes issued'} /> : <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-border">{(mode === 'tpad' ? ['Teacher', 'Lesson plans', 'Records of work', 'Scheme lessons', 'Progress notes', 'Weekly timetable'] : ['Learner', 'Issued', 'Report acknowledgment', '']).map((h) => <th key={h} className="py-3 pr-4">{h}</th>)}</tr></thead><tbody>{items.map((i) => <tr key={i.id || i.learnerId} className="border-b border-border">{mode === 'tpad' ? [i.name, i.lessonPlans, i.recordsOfWork, i.schemeRows, i.progressNotes, i.weeklyLessons].map((v, n) => <td key={n} className="py-3 pr-4">{v}</td>) : <><td className="py-3 pr-4">{ctx.learners.find((l) => l.id === i.learnerId)?.name || 'Learner'}</td><td className="pr-4">{i.createdAt}</td><td className="pr-4">{i.acknowledgedAt ? `${i.acknowledgedTerm} · ${i.acknowledgedAt}` : 'Pending'}</td><td><Button variant="ghost" size="icon" aria-label="Revoke parent access" onClick={() => revoke(i.learnerId)}><Trash2 /></Button></td></>}</tr>)}</tbody></table></div>}</Panel>}
  </div>;
}