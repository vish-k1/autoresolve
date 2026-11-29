import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Route, ShieldCheck, Timer, User, UserRoundX } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AcademicYear, Division } from '../types';
import { Input, Select } from '../components/ui/Field';
import { Button } from '../components/ui/Button';

const features = [
  { icon: Route, title: 'Routed automatically', text: 'Every complaint reaches the right teacher, HOD or principal.' },
  { icon: Timer, title: 'Deadlines you can see', text: 'Each category has an escalation window, so nothing sits forgotten.' },
  { icon: UserRoundX, title: 'Anonymous when needed', text: 'Raise sensitive issues without revealing who you are.' },
];

// Seeded accounts from backend/init_db.py — only offered in local development.
const DEMO_ACCOUNTS = [
  { label: 'Student', email: 'student1@college.edu', password: 'student123' },
  { label: 'Teacher', email: 'teacher1@college.edu', password: 'teacher123' },
  { label: 'HOD', email: 'hod@college.edu', password: 'hod123' },
  { label: 'Principal', email: 'principal@college.edu', password: 'principal123' },
];

export const LoginPage: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    academic_year: AcademicYear.YEAR_1 as string,
    division: Division.A as string,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const validate = () => {
    const e: Record<string, string> = {};
    if (isRegister && !formData.full_name.trim()) e.full_name = 'Enter your full name';
    if (!email) e.email = 'Enter your email';
    else if (isRegister && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address';
    if (!password) e.password = 'Enter your password';
    else if (isRegister && password.length < 8) e.password = 'Use at least 8 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (isRegister) await register({ email, password, ...formData });
      else await login(email, password);
      navigate('/dashboard');
    } catch {
      // AuthContext already shows a toast with the server's message.
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (register: boolean) => {
    setIsRegister(register);
    setErrors({});
  };

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] max-w-[640px] flex-col justify-between overflow-hidden p-12 lg:flex" style={{ background: 'var(--sidebar)' }}>
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(600px circle at 0% 0%, rgba(99,102,241,0.35), transparent 60%), radial-gradient(500px circle at 100% 100%, rgba(14,165,233,0.18), transparent 60%)',
          }}
        />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)', backgroundSize: '44px 44px' }} />

        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-indigo-600">
            <ShieldCheck className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-white">AutoResolve</span>
        </div>

        <div className="relative">
          <h2 className="max-w-md text-[34px] font-semibold leading-[1.15] tracking-tight text-white">
            Every complaint heard.<br />Every one resolved.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-slate-400">
            The college complaint desk that sends each issue to the person who can fix it, and keeps students updated until it is resolved.
          </p>
          <ul className="mt-10 space-y-5">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/10">
                  <Icon className="h-5 w-5 text-indigo-300" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-white">{title}</span>
                  <span className="block text-sm text-slate-400">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">Student Complaint Management System</p>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand">
              <ShieldCheck className="h-5 w-5 text-white" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-ink">AutoResolve</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {isRegister ? 'Register as a student to raise and track complaints.' : 'Sign in to continue to your workspace.'}
          </p>

          <div className="segmented mt-6 grid w-full grid-cols-2" role="group" aria-label="Choose sign in or register">
            <button type="button" aria-pressed={!isRegister} onClick={() => switchMode(false)}>Sign in</button>
            <button type="button" aria-pressed={isRegister} onClick={() => switchMode(true)}>Register</button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {isRegister && (
              <>
                <Input
                  label="Full name"
                  id="full_name"
                  leftIcon={<User />}
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="Priya Sharma"
                  autoComplete="name"
                  error={errors.full_name}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Academic year"
                    id="academic_year"
                    value={formData.academic_year}
                    onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                    options={Object.values(AcademicYear).map((y) => ({ value: y, label: `Year ${y}` }))}
                  />
                  <Select
                    label="Division"
                    id="division"
                    value={formData.division}
                    onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                    options={Object.values(Division).map((d) => ({ value: d, label: `Division ${d}` }))}
                  />
                </div>
              </>
            )}

            <Input
              label="Email"
              id="email"
              type="email"
              leftIcon={<Mail />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              autoComplete="email"
              error={errors.email}
            />

            <Input
              label="Password"
              id="password"
              type={showPassword ? 'text' : 'password'}
              leftIcon={<Lock />}
              rightSlot={
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              error={errors.password}
            />

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} rightIcon={<ArrowRight className="h-4 w-4" />}>
              {isRegister ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          {import.meta.env.DEV && !isRegister && (
            <div className="mt-8 rounded-xl border border-dashed border-line-strong p-4">
              <p className="text-xs font-medium text-muted">Demo accounts (development only)</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.label}
                    type="button"
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(account.password);
                      setErrors({});
                    }}
                    className="rounded-md border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-brand hover:text-brand"
                  >
                    {account.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
