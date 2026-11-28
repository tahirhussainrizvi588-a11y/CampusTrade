import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { signUpSchema } from '@/src/lib/validation';
import { signUpWithEmail } from '@/src/services/authService';
import { fetchUniversities } from '@/src/services/catalogService';
import type { University } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function SignUpPage() {
  useDocumentTitle('Create Student Account');
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [universities, setUniversities] = useState<University[]>([]);
  const [loadingUnis, setLoadingUnis] = useState(true);
  const [uniError, setUniError] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [department, setDepartment] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadUniversities = useCallback(async () => {
    setLoadingUnis(true);
    setUniError('');
    try {
      const list = await fetchUniversities();
      setUniversities(list);
      setUniversityId((current) =>
        current && list.some((uni) => uni.id === current) ? current : ''
      );
    } catch (err) {
      setUniversities([]);
      setUniError(
        getFriendlyErrorMessage(err, 'Unable to load universities. Please try again.')
      );
    } finally {
      setLoadingUnis(false);
    }
  }, []);

  useEffect(() => {
    loadUniversities();
  }, [loadUniversities]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse({
      fullName,
      email,
      password,
      universityId,
      department,
      registrationNumber,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check all required fields');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await signUpWithEmail(parsed.data);
      if (result.session) {
        await refreshProfile();
        showToast('success', 'Account created', 'Welcome to CampusTrade!');
        navigate('/dashboard');
      } else {
        showToast(
          'success',
          'Check your inbox',
          'Please confirm your email address to activate your account.'
        );
        navigate('/verify-email', { state: { email: parsed.data.email } });
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const hasUniversities = universities.length > 0;
  const selectDisabled = loadingUnis || Boolean(uniError) || !hasUniversities;

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Create your student account
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Join verified students trading textbooks, electronics, and dorm essentials on campus.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-sm font-medium text-slate-800">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ayesha Khan"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-sm font-medium text-slate-800">
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu.pk"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="signup-university" className="block text-sm font-medium text-slate-800">
                University
              </label>
              {!loadingUnis && (uniError || !hasUniversities) && (
                <button
                  type="button"
                  onClick={loadUniversities}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
            <select
              id="signup-university"
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              disabled={selectDisabled}
              aria-busy={loadingUnis}
              aria-describedby={uniError || (!loadingUnis && !hasUniversities) ? 'signup-university-status' : undefined}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-emerald-800 focus:outline-none"
            >
              <option value="">
                {loadingUnis
                  ? 'Loading universities...'
                  : uniError
                    ? 'Unable to load universities'
                    : !hasUniversities
                      ? 'No active universities found'
                      : 'Select your university'}
              </option>
              {universities.map((uni) => (
                <option key={uni.id} value={uni.id}>
                  {uni.name} ({uni.short_name})
                </option>
              ))}
            </select>

            {loadingUnis && (
              <p className="mt-1.5 text-xs text-slate-500">
                Loading active universities from CampusTrade...
              </p>
            )}

            {!loadingUnis && uniError && (
              <div
                id="signup-university-status"
                role="alert"
                className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {uniError}
              </div>
            )}

            {!loadingUnis && !uniError && !hasUniversities && (
              <div
                id="signup-university-status"
                role="status"
                className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                No active universities are currently available in the database. Run{' '}
                <code className="font-mono">supabase/seed_universities.sql</code> in the Supabase
                SQL Editor and click Retry.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="signup-department" className="block text-sm font-medium text-slate-800">
                Department
              </label>
              <input
                id="signup-department"
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Computer Science"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-reg" className="block text-sm font-medium text-slate-800">
                Registration Number
              </label>
              <input
                id="signup-reg"
                type="text"
                required
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="e.g. 2023-CS-142"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || loadingUnis || !hasUniversities}
            className="h-11 w-full rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
