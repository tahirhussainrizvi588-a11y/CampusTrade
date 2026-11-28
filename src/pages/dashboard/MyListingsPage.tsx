import { useEffect, useState } from 'react';
import { Edit3, PlusCircle, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  deleteProduct,
  fetchSellerProducts,
  updateProductStatus,
} from '@/src/services/catalogService';
import type { ProductStatus, ProductWithDetails } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatPrice, formatRelativeTime, productStatusLabel } from '@/src/utils/format';

export default function MyListingsPage() {
  useDocumentTitle('My Listings');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [products, setProducts] = useState<ProductWithDetails[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadListings = async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const items = await fetchSellerProducts(user.id);
      setProducts(items);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, [user?.id]);

  const handleStatusChange = async (product: ProductWithDetails, nextStatus: ProductStatus) => {
    try {
      await updateProductStatus(product.id, nextStatus);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p))
      );
      showToast('success', `Marked as ${productStatusLabel(nextStatus).toLowerCase()}`);
    } catch (err) {
      showToast('error', 'Could not update status', getFriendlyErrorMessage(err));
    }
  };

  const handleDelete = async (product: ProductWithDetails) => {
    const ok = await confirm({
      title: 'Delete listing permanently?',
      description: `"${product.title}" and its uploaded photos will be removed permanently.`,
      confirmLabel: 'Delete Listing',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteProduct(product.id, product.product_images ?? []);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      showToast('success', 'Listing deleted');
    } catch (err) {
      showToast('error', 'Could not delete listing', getFriendlyErrorMessage(err));
    }
  };

  const filtered =
    statusFilter === 'all' ? products : products.filter((p) => p.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">My Listings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your active, sold, or unavailable items.
          </p>
        </div>

        <Link
          to="/dashboard/listings/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 whitespace-nowrap"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Add Listing
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
        {(['all', 'available', 'sold', 'unavailable'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
              statusFilter === status
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadListings} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No listings found"
          description="Post textbooks, electronics, or dorm items to start trading with students."
          actionLabel="Create Listing"
          actionTo="/dashboard/listings/new"
        />
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {filtered.map((product) => (
            <div
              key={product.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4 min-w-0">
                <Link to={`/products/${product.id}`} className="shrink-0">
                  <FallbackImage
                    src={product.product_images?.[0]?.image_url}
                    alt={product.title}
                    className="h-16 w-20 rounded-lg object-cover border border-slate-200"
                  />
                </Link>
                <div className="min-w-0">
                  <Link
                    to={`/products/${product.id}`}
                    className="block truncate text-sm font-semibold text-slate-900 hover:text-emerald-800"
                  >
                    {product.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {formatPrice(product.price, product.listing_type, product.rent_period)}
                    </span>{' '}
                    · {productStatusLabel(product.status)} · {formatRelativeTime(product.created_at)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {product.status !== 'removed' && (
                  <select
                    aria-label={`Change status for ${product.title}`}
                    value={product.status}
                    onChange={(e) => handleStatusChange(product, e.target.value as ProductStatus)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-emerald-800 focus:outline-none"
                  >
                    <option value="available">Available</option>
                    <option value="sold">Sold</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                )}

                <Link
                  to={`/dashboard/listings/${product.id}/edit`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-stone-50"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Link>

                <button
                  type="button"
                  onClick={() => handleDelete(product)}
                  aria-label={`Delete ${product.title}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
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
