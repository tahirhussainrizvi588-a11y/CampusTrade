import { useEffect, useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  adminToggleFeaturedProduct,
  adminUpdateProductStatus,
  fetchAllProductsForAdmin,
} from '@/src/services/adminService';
import type { ProductWithDetails } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatPrice, productStatusLabel } from '@/src/utils/format';

export default function AdminListingsPage() {
  useDocumentTitle('Manage Listings');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [products, setProducts] = useState<ProductWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAllProductsForAdmin();
      setProducts(list);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleToggleFeatured = async (item: ProductWithDetails) => {
    if (!user?.id) return;
    try {
      await adminToggleFeaturedProduct(user.id, item.id, !item.is_featured, item.title);
      setProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, is_featured: !item.is_featured } : p))
      );
      showToast('success', item.is_featured ? 'Removed from featured' : 'Marked as featured');
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  const handleRemove = async (item: ProductWithDetails) => {
    if (!user?.id) return;
    const ok = await confirm({
      title: 'Remove inappropriate listing?',
      description: `"${item.title}" will be hidden from the marketplace and the seller will be notified.`,
      confirmLabel: 'Remove Listing',
      destructive: true,
    });
    if (!ok) return;

    try {
      await adminUpdateProductStatus(user.id, item.id, 'removed', item.title);
      setProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, status: 'removed' } : p))
      );
      showToast('success', 'Listing removed');
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  const handleRestore = async (item: ProductWithDetails) => {
    if (!user?.id) return;
    try {
      await adminUpdateProductStatus(user.id, item.id, 'available', item.title);
      setProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, status: 'available' } : p))
      );
      showToast('success', 'Listing restored to available');
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  if (loading) return <TableSkeleton rows={5} />;
  if (error) return <ErrorState message={error} onRetry={loadProducts} />;
  if (products.length === 0) {
    return (
      <EmptyState
        title="No listings posted yet"
        description="Student listings will appear here for moderation."
      />
    );
  }

  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {products.map((item) => (
        <div
          key={item.id}
          className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3 min-w-0">
            <FallbackImage
              src={item.product_images?.[0]?.image_url}
              alt={item.title}
              className="h-14 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            <div className="min-w-0">
              <Link
                to={`/products/${item.id}`}
                className="block truncate text-sm font-semibold text-slate-900 hover:text-emerald-800"
              >
                {item.title}
              </Link>
              <p className="text-xs text-slate-600">
                Seller: {item.seller?.full_name ?? 'Unknown'} ·{' '}
                <span className="font-mono tabular-nums">
                  {formatPrice(item.price, item.listing_type, item.rent_period)}
                </span>{' '}
                · Status: <span className="font-semibold">{productStatusLabel(item.status)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {item.status === 'available' && (
              <button
                type="button"
                onClick={() => handleToggleFeatured(item)}
                className={`inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-medium ${
                  item.is_featured
                    ? 'bg-amber-100 text-amber-900'
                    : 'border border-slate-300 text-slate-700 hover:bg-stone-50'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${item.is_featured ? 'fill-current' : ''}`} />
                {item.is_featured ? 'Featured' : 'Feature'}
              </button>
            )}

            {item.status !== 'removed' ? (
              <button
                type="button"
                onClick={() => handleRemove(item)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleRestore(item)}
                className="inline-flex h-9 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Restore
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
