// @ts-nocheck
import { useState } from 'react';
import type { FormEvent } from 'react';
import { GraduationCap, ShieldCheck, Database, CreditCard, KeyRound, LogIn, Mail, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { inputCls, labelCls, btnPrimary, ErrorNote } from '../components/ui';
import type { Session } from '../lib/types';

type AdminMode = 'login' | 'register';

export default function SignIn({
  session,
  onRetry,
}: {
  session: Session | null;
  onRetry: () => void;
}) {
  const [adminMode, setAdminMode] = useState<AdminMode>('login');
  const [adminName, setAdminName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherSchoolCode, setTeacherSchoolCode] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [teacherError, setTeacherError] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [teacherBusy, setTeacherBusy] = useState(false);

  const administratorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAdminBusy(true);
    setAdminError('');
    try {
      if (adminMode === 'register') {
        if (adminPassword !== confirmPassword) throw new Error('The passwords do not match.');
        await api.post('/api/auth/admin-register', {
          name: adminName,
          schoolName,
          email: adminEmail,
          password: adminPassword,
        });
      } else {
        await api.post('/api/auth/admin-login', { email: adminEmail, password: adminPassword });
      }
      await onRetry();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setAdminBusy(false);
    }
  };

  const teacherLogin = async (e: FormEvent) => {
    e.preventDefault();
    setTeacherBusy(true);
    setTeacherError('');
    try {
      await api.post('/api/auth/login', { schoolCode: teacherSchoolCode, username: teacherUsername, password: teacherPassword });
      await onRetry();
    } catch (err) {
      setTeacherError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setTeacherBusy(false);
    }
  };

  const setMode = (next: AdminMode) => {
    setAdminMode(next);
    setAdminError('');
    setAdminPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-indigo-600 to-violet-500 text-white p-2.5 rounded-2xl shadow-lg shadow-indigo-500/25">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">ElimuTrack Enterprise</h1>
              <p className="text-xs text-slate-400">Integrated Competency &amp; School Management Suite</p>
            </div>
          </div>
          <span className="text-xs text-slate-400">Secure email and password sign-in</span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-16 grid lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-6 animate-fadeIn">
          <span className="text-[10px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-3 py-1 rounded-full uppercase tracking-wider">
            CBC ERP 2026 · Grades 1–9
          </span>
          <h2 className="text-4xl font-bold leading-tight text-white">
            Run your whole school on one competency-based platform.
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-lg">
            Marksbook, attendance register, KNEC broadsheet, report cards, Grade 9 pathway recommendations,
            fee ledgers and guardian WhatsApp — with a real multi-tenant database behind every screen.
          </p>

          <ul className="space-y-3 text-sm text-slate-300">
            {[
              { icon: <ShieldCheck className="w-4 h-4" />, text: 'Separate administrator accounts and private school workspaces.' },
              { icon: <Database className="w-4 h-4" />, text: 'Learners, marks, attendance, payments and message logs stored securely in the cloud.' },
              { icon: <CreditCard className="w-4 h-4" />, text: 'Start on the Starter Trial, upgrade when you need WhatsApp messaging and CSV exports.' },
            ].map((f, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="text-indigo-400 mt-0.5">{f.icon}</span>
                {f.text}
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={onRetry}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold px-5 py-3 rounded-2xl text-sm transition-all"
            >
              Refresh session
            </button>
          </div>

          <section className="bg-slate-900/80 border border-indigo-500/30 rounded-3xl p-6 space-y-4 max-w-md">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              {adminMode === 'register' ? <UserPlus className="w-4 h-4 text-indigo-400" /> : <Mail className="w-4 h-4 text-indigo-400" />}
              {adminMode === 'register' ? 'Create administrator account' : 'Administrator sign-in'}
            </div>
            <form onSubmit={administratorSubmit} className="space-y-4">
              {adminError && <ErrorNote message={adminError} />}
              {adminMode === 'register' && (
                <div>
                  <label className={labelCls} htmlFor="admin-name">Your name</label>
                  <input
                    id="admin-name"
                    className={inputCls}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    autoComplete="name"
                    maxLength={120}
                    required
                  />
                </div>
              )}
              {adminMode === 'register' && (
                <div>
                  <label className={labelCls} htmlFor="school-name">School name</label>
                  <input
                    id="school-name"
                    className={inputCls}
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Green Valley Academy"
                    autoComplete="organization"
                    maxLength={160}
                    required
                  />
                </div>
              )}
              <div>
                <label className={labelCls} htmlFor="admin-email">Email</label>
                <input
                  id="admin-email"
                  type="email"
                  className={inputCls}
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@school.example"
                  autoComplete="username"
                  required
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="admin-password">Password</label>
                <input
                  id="admin-password"
                  type="password"
                  className={inputCls}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  autoComplete={adminMode === 'register' ? 'new-password' : 'current-password'}
                  minLength={adminMode === 'register' ? 12 : undefined}
                  required
                />
              </div>
              {adminMode === 'register' && (
                <>
                  <div>
                    <label className={labelCls} htmlFor="admin-password-confirm">Confirm password</label>
                    <input
                      id="admin-password-confirm"
                      type="password"
                      className={inputCls}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={12}
                      required
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Use at least 12 characters. Creating an account opens a separate Starter Trial workspace for this school.
                    Email ownership is not verified yet.
                  </p>
                </>
              )}
              <button type="submit" className={`${btnPrimary} w-full justify-center`} disabled={adminBusy}>
                {adminMode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                {adminBusy ? 'Please wait…' : adminMode === 'register' ? 'Create account' : 'Sign in as administrator'}
              </button>
            </form>
            <p className="text-center text-xs text-slate-400">
              {adminMode === 'register' ? 'Already have an account?' : 'New to ElimuTrack?'}{' '}
              <button
                type="button"
                onClick={() => setMode(adminMode === 'register' ? 'login' : 'register')}
                className="font-semibold text-indigo-300 hover:text-indigo-200 underline underline-offset-2"
              >
                {adminMode === 'register' ? 'Sign in' : 'Create an administrator account'}
              </button>
            </p>
          </section>

          {/* Teachers continue to use the school-issued username and password. */}
          <form onSubmit={teacherLogin} className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4 max-w-md">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <KeyRound className="w-4 h-4 text-indigo-400" /> Teacher sign-in
            </div>
            {teacherError && <ErrorNote message={teacherError} />}
            <div>
              <label className={labelCls} htmlFor="staff-school-code">School code</label>
              <input
                id="staff-school-code"
                className={inputCls}
                value={teacherSchoolCode}
                onChange={(e) => setTeacherSchoolCode(e.target.value.toUpperCase())}
                placeholder="e.g. ET-1A2B3C4D5E6F7788"
                autoComplete="organization"
                required
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="staff-username">Username</label>
              <input
                id="staff-username"
                className={inputCls}
                value={teacherUsername}
                onChange={(e) => setTeacherUsername(e.target.value)}
                placeholder="e.g. j.kamau"
                autoComplete="username"
                required
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="staff-password">Password</label>
              <input
                id="staff-password"
                type="password"
                className={inputCls}
                value={teacherPassword}
                onChange={(e) => setTeacherPassword(e.target.value)}
                placeholder="Your school password"
                autoComplete="current-password"
                required
              />
            </div>
            <button type="submit" className={`${btnPrimary} w-full justify-center`} disabled={teacherBusy}>
              <LogIn className="w-4 h-4" /> {teacherBusy ? 'Signing in…' : 'Sign in with school login'}
            </button>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Your school owner gives you the school code and username. Use the invitation code in the ElimuTrack Teacher app to set your password.
            </p>
          </form>
          {session && !session.authenticated && (
            <p className="text-xs text-slate-500">You are signed out. Sign in to open your school workspace.</p>
          )}
        </div>

        <div className="relative animate-fadeIn">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Learners', value: '450' },
                { label: 'Streams', value: '9' },
                { label: 'Attendance', value: '93%' },
              ].map((s) => (
                <div key={s.label} className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">{s.label}</div>
                  <div className="text-xl font-bold text-white mt-1">{s.value}</div>
                </div>
              ))}
            </div>
            <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Subject mean · Grade 7 Eta</div>
              {[['MAT103', 74], ['SCI104', 68], ['ENG101', 71], ['SST105', 63]].map(([code, val]) => (
                <div key={code as string} className="flex items-center gap-3 text-xs">
                  <span className="w-16 text-slate-400 font-mono">{code}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-indigo-600 to-violet-500" style={{ width: `${val}%` }} />
                  </div>
                  <span className="w-8 text-right text-slate-300">{val}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 text-center">
              Illustrative preview — once signed in, every figure on the dashboard is read live from your own
              school's database.
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800/80 px-6 py-5 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex justify-between gap-4 flex-wrap">
          <span>© 2026 ElimuTrack Enterprise · Nairobi, Kenya</span>
          <span>Competency-Based Curriculum · KNEC-aligned assessment</span>
        </div>
      </footer>
    </div>
  );
}
