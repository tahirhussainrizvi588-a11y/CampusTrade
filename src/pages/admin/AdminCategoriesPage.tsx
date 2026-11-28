import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { categorySchema } from '@/src/lib/validation';
import { adminDeleteCategory, adminSaveCategory } from '@/src/services/adminService';
import { fetchCategories } from '@/src/services/catalogService';
import type { Category } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { slugify } from '@/src/utils/format';

export default function AdminCategoriesPage() {
  useDocumentTitle('Manage Categories');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchCategories(true);
      setCategories(list);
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
    setSlug('');
    setDescription('');
    setSortOrder('0');
    setIsActive(true);
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setSortOrder(String(cat.sort_order));
    setIsActive(cat.is_active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const resolvedSlug = slug.trim() || slugify(name);
    const parsed = categorySchema.safeParse({
      name,
      slug: resolvedSlug,
      description,
      icon: 'Package',
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
    });
    if (!parsed.success) {
      showToast('error', parsed.error.issues[0]?.message ?? 'Invalid category');
      return;
    }

    setSaving(true);
    try {
      await adminSaveCategory(user.id, parsed.data, editingId);
      showToast('success', editingId ? 'Category updated' : 'Category added');
      resetForm();
      await loadData();
    } catch (err) {
      showToast('error', 'Save failed', getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!user?.id) return;
    const ok = await confirm({
      title: `Delete "${cat.name}"?`,
      description: 'Categories assigned to existing products cannot be deleted; mark inactive instead.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;

    try {
      await adminDeleteCategory(user.id, cat.id, cat.name);
      showToast('success', 'Category deleted');
      await loadData();
    } catch (err) {
      showToast('error', 'Cannot delete category', getFriendlyErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId ? 'Edit Category' : 'Add Category'}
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Category Name"
            aria-label="Category name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editingId) setSlug(slugify(e.target.value));
            }}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="slug-name"
            aria-label="Category slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono focus:border-slate-900 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Sort Order"
            aria-label="Sort order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-sm tabular-nums focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 items-center gap-4">
            <input
              type="text"
              placeholder="Short description..."
              aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 shrink-0">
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
            {saving ? 'Saving...' : editingId ? 'Update Category' : 'Add Category'}
          </button>
        </div>
      </form>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {cat.name}{' '}
                  <span className="font-mono text-xs font-normal text-slate-500">/{cat.slug}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {cat.description || 'No description'} · Order: {cat.sort_order} ·{' '}
                  {cat.is_active ? 'Active' : 'Inactive'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(cat)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-stone-50"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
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
