import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { universitySchema } from '@/src/lib/validation';
import { adminDeleteUniversity, adminSaveUniversity } from '@/src/services/adminService';
import { fetchUniversities } from '@/src/services/catalogService';
import type { University } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function AdminUniversitiesPage() {
  useDocumentTitle('Manage Universities');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [domain, setDomain] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchUniversities(true);
      setUniversities(list);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setShortName('');
    setCity('');
    setDomain('');
    setIsActive(true);
  };

  const handleEdit = (uni: University) => {
    setEditingId(uni.id);
    setName(uni.name);
    setShortName(uni.short_name);
    setCity(uni.city);
    setDomain(uni.domain ?? '');
    setIsActive(uni.is_active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const parsed = universitySchema.safeParse({
      name,
      short_name: shortName,
      city,
      domain,
      is_active: isActive,
    });
    if (!parsed.success) {
      showToast('error', parsed.error.issues[0]?.message ?? 'Invalid university details');
      return;
    }

    setSaving(true);
    try {
      await adminSaveUniversity(
        user.id,
        {
          name: parsed.data.name,
          short_name: parsed.data.short_name,
          city: parsed.data.city,
          domain: parsed.data.domain || null,
          is_active: parsed.data.is_active,
        },
        editingId
      );
      showToast('success', editingId ? 'University updated' : 'University added');
      resetForm();
      await loadData();
    } catch (err) {
      showToast('error', 'Save failed', getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (uni: University) => {
    if (!user?.id) return;
    const ok = await confirm({
      title: `Delete ${uni.short_name}?`,
      description: 'Universities with existing product listings cannot be deleted; deactivate instead.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;

    try {
      await adminDeleteUniversity(user.id, uni.id, uni.name);
      showToast('success', 'University deleted');
      await loadData();
    } catch (err) {
      showToast('error', 'Cannot delete university', getFriendlyErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId ? 'Edit University' : 'Add University'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Full University Name"
            aria-label="University name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm lg:col-span-2 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="Short Name (e.g. NUST)"
            aria-label="Short name"
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="City"
            aria-label="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <input
              type="text"
              placeholder="Domain (optional, e.g. nust.edu.pk)"
              aria-label="Email domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="h-10 w-64 rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Active
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : editingId ? 'Update University' : 'Add University'}
          </button>
        </div>
      </form>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {universities.map((uni) => (
            <div
              key={uni.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {uni.short_name} — {uni.name}
                </p>
                <p className="text-xs text-slate-500">
                  {uni.city}
                  {uni.domain ? ` · ${uni.domain}` : ''} · {uni.is_active ? 'Active' : 'Inactive'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(uni)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-stone-50"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(uni)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
