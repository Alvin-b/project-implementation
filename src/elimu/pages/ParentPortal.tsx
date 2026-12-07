// @ts-nocheck
import { useState } from 'react';
import { GraduationCap, KeyRound, LogOut, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '../lib/api';
import { SUBJECT_BY_ID } from '../lib/curriculum';
import { TERMS, CORE_COMPETENCIES, NATIONAL_VALUES } from '../lib/cbc';
import { inputCls, labelCls, ErrorNote } from '../components/ui';

export default function ParentPortal() {
  const [code, setCode] = useState('');
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState(TERMS[0]);
  const open = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { setProfile(await api.post('/api/parent/view', { code })); }
    catch (e) { setError(e.message || 'Could not open learner profile'); }
    finally { setBusy(false); }
  };
  const acknowledge = async () => {
    setBusy(true); setError('');
    try {
      await api.post('/api/parent/ack', { code, term });
      setProfile(await api.post('/api/parent/view', { code }));
    } catch (e) { setError(e.message || 'Could not acknowledge report'); }
    finally { setBusy(false); }
  };
  const ratingRecord = profile?.competencies?.find((r) => r.data?.ratings);
  const competencyEvidence = profile?.competencies?.filter((r) => !r.data?.ratings) || [];
  return <main className="min-h-screen bg-background text-foreground px-5 py-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between gap-3 border-b border-border pb-5">
        <div className="flex items-center gap-3"><GraduationCap className="size-7 text-primary" /><div><h1 className="text-xl font-semibold">ElimuTrack · Parent Access</h1>{profile && <p className="text-sm text-muted-foreground">{profile.school}</p>}</div></div>
        {profile && <Button variant="ghost" size="icon" aria-label="Close profile" onClick={() => { setProfile(null); setCode(''); setError(''); }}><LogOut /></Button>}
      </header>
      {error && <ErrorNote message={error} />}
      {!profile ? <form onSubmit={open} className="max-w-md space-y-4 py-6">
        <label htmlFor="parent-code" className={labelCls}>School-issued access code</label>
        <input id="parent-code" className={inputCls} type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} required />
        <Button type="submit" disabled={busy || !code.trim()}><KeyRound />{busy ? 'Opening…' : 'Open learner profile'}</Button>
      </form> : <>
        <section className="border-b border-border pb-6"><h2 className="text-2xl font-semibold">{profile.learner.name}</h2><p className="text-muted-foreground">{profile.learner.stream} · Admission {profile.learner.admissionNo}</p>
          <dl className="mt-5 grid grid-cols-2 gap-5"><div><dt className="text-sm text-muted-foreground">Attendance</dt><dd className="text-xl font-semibold">{profile.attendancePct}%</dd></div><div><dt className="text-sm text-muted-foreground">Fee balance</dt><dd className="text-xl font-semibold">KES {Number(profile.feeBalance).toLocaleString()}</dd></div></dl>
        </section>
        <section><h3 className="mb-3 font-semibold">Learning area performance</h3>{profile.marks.length ? <table className="w-full text-left text-sm"><thead><tr className="border-b border-border text-muted-foreground"><th className="py-2">Learning area</th><th>Score</th><th>Level</th></tr></thead><tbody>{profile.marks.map((m) => <tr key={m.subjectId} className="border-b border-border"><td className="py-3">{SUBJECT_BY_ID[m.subjectId]?.name || m.subjectId}</td><td>{m.score}</td><td>{m.rubric}</td></tr>)}</tbody></table> : <p className="text-sm text-muted-foreground">No marks recorded.</p>}</section>
        {ratingRecord && <section><h3 className="mb-3 font-semibold">Core competencies & national values · {ratingRecord.term}</h3><div className="grid md:grid-cols-2 gap-6"><div>{CORE_COMPETENCIES.map((item) => <div key={item.id} className="flex justify-between border-b border-border py-2 text-sm"><span>{item.label}</span><strong>{ratingRecord.data.ratings[item.id] || '—'}</strong></div>)}</div><div>{NATIONAL_VALUES.map((item) => <div key={item.id} className="flex justify-between border-b border-border py-2 text-sm"><span>{item.label}</span><strong>{ratingRecord.data.values?.[item.id] || '—'}</strong></div>)}</div></div>{ratingRecord.data.comment && <p className="mt-3 text-sm"><strong>Class teacher:</strong> {ratingRecord.data.comment}</p>}</section>}
        {[['Competency evidence', competencyEvidence], ['Values & character', profile.values || []]].map(([title, records]) => <section key={title}><h3 className="mb-3 font-semibold">{title}</h3>{records.length ? records.map((r) => <div key={r.id} className="border-b border-border py-3 text-sm"><div className="flex justify-between gap-3"><strong>{r.data.competency || r.data.value}</strong><span>{r.data.level}</span></div><p>{r.data.evidence}</p>{r.data.nextStep && <p className="text-muted-foreground">Next: {r.data.nextStep}</p>}<p className="text-xs text-muted-foreground">{r.term} · {r.day}</p></div>) : <p className="text-sm text-muted-foreground">No observations recorded.</p>}</section>)}
        <section><h3 className="mb-3 font-semibold">Homework</h3>{profile.homework.length ? profile.homework.map((h, i) => <div key={i} className="border-b border-border py-3 text-sm"><strong>{SUBJECT_BY_ID[h.subjectId]?.name || h.subjectId}</strong><p className="whitespace-pre-line">{h.homework}</p><span className="text-muted-foreground">{h.day}</span></div>) : <p className="text-sm text-muted-foreground">No homework recorded.</p>}</section>
        <section className="space-y-3 border-t border-border pt-5"><h3 className="font-semibold">Report acknowledgment</h3><label htmlFor="ack-term" className="text-sm">Term</label><select id="ack-term" value={term} onChange={(e) => setTerm(e.target.value)} className="block border border-input bg-background p-2 text-sm">{TERMS.map((t) => <option key={t}>{t}</option>)}</select><Button onClick={acknowledge} disabled={busy || profile.acknowledgedTerm === term}><Check />{profile.acknowledgedTerm === term ? 'Acknowledged' : 'Acknowledge report'}</Button>{profile.acknowledgedAt && <p className="text-sm text-muted-foreground">{profile.acknowledgedTerm} acknowledged on {profile.acknowledgedAt}</p>}</section>
      </>}
    </div>
  </main>;
}