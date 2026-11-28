import React from 'react';
import { Heart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useWishlist } from '@/src/context/WishlistContext';
import type { ProductWithDetails } from '@/src/types/database';
import { conditionLabel, formatPrice, listingTypeLabel } from '@/src/utils/format';

interface ProductCardProps {
  product: ProductWithDetails;
}

export function ProductCard({ product }: ProductCardProps) {
  const { isSaved, toggleSave } = useWishlist();
  const saved = isSaved(product.id);
  const coverImage = product.product_images?.[0]?.image_url ?? null;

  const handleToggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSave(product.id);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/products/${product.id}`} className="relative block aspect-[4/3] bg-stone-100 overflow-hidden">
        <FallbackImage
          src={coverImage}
          alt={product.title}
          fallbackLabel={product.category?.name ?? 'Campus listing'}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <button
          type="button"
          onClick={handleToggleSave}
          aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={saved}
          className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
            saved
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-white/70 bg-white/90 text-slate-700 hover:bg-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="truncate">{product.category?.name ?? 'Listing'}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{listingTypeLabel(product.listing_type)}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{conditionLabel(product.condition)}</span>
          </div>

          <Link to={`/products/${product.id}`} className="mt-1.5 block">
            <h3 className="line-clamp-2 text-base font-semibold leading-snug text-slate-900 group-hover:text-emerald-800 transition-colors">
              {product.title}
            </h3>
          </Link>
        </div>

        <div className="mt-4 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
          <div>
            <p className="font-mono text-[15px] font-semibold text-slate-900 tabular-nums">
              {formatPrice(product.price, product.listing_type, product.rent_period)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate max-w-[160px]">
              {product.university?.short_name ?? 'Campus'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600 shrink-0">
            <VerifiedBadge status={product.seller?.verification_status} showLabel={false} />
            {product.seller && product.seller.review_count > 0 && (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                {Number(product.seller.average_rating).toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
