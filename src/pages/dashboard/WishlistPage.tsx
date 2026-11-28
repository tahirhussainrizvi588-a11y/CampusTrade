import { useEffect, useState } from 'react';
import { ProductCard } from '@/src/components/marketplace/ProductCard';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { ProductGridSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchWishlistItems } from '@/src/services/wishlistService';
import type { ProductWithDetails } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function WishlistPage() {
  useDocumentTitle('Saved Wishlist');
  const { user } = useAuth();
  const { wishlistIds } = useWishlist();

  const [products, setProducts] = useState<ProductWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWishlist = async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const rows = await fetchWishlistItems(user.id);
      const validProducts = rows
        .map((r) => r.product)
        .filter((p): p is ProductWithDetails => Boolean(p && p.status !== 'removed'));
      setProducts(validProducts);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, [user?.id, wishlistIds.size]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Saved Wishlist</h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep track of items you are interested in across campuses.
        </p>
      </div>

      {loading ? (
        <ProductGridSkeleton count={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadWishlist} />
      ) : products.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Tap the heart icon on any listing to save it here for quick access."
          actionLabel="Browse Marketplace"
          actionTo="/browse"
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
