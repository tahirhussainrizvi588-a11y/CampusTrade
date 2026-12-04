import type { ItemCondition, ListingType, ProductStatus, RentPeriod } from '@/src/types/database';

export function formatPrice(
  price: number,
  listingType: ListingType,
  rentPeriod?: RentPeriod | null
): string {
  if (listingType === 'free') return 'Free';
  if (listingType === 'exchange' && price === 0) return 'Exchange';
  const formatted = `Rs. ${Number(price).toLocaleString('en-PK', {
    maximumFractionDigits: 0,
  })}`;
  if (listingType === 'rent' && rentPeriod) {
    return `${formatted} / ${rentPeriod}`;
  }
  if (listingType === 'exchange') {
    return `Exchange · ${formatted}`;
  }
  return formatted;
}

export function conditionLabel(condition: ItemCondition): string {
  const labels: Record<ItemCondition, string> = {
    new: 'Brand New',
    like_new: 'Like New',
    good: 'Good',
    fair: 'Fair',
    poor: 'Well Used',
  };
  return labels[condition] ?? condition;
}

export function listingTypeLabel(type: ListingType): string {
  const labels: Record<ListingType, string> = {
    sale: 'For Sale',
    rent: 'For Rent',
    exchange: 'Exchange',
    free: 'Giveaway',
  };
  return labels[type] ?? type;
}

export function productStatusLabel(status: ProductStatus): string {
  const labels: Record<ProductStatus, string> = {
    available: 'Available',
    sold: 'Sold',
    unavailable: 'Unavailable',
    removed: 'Removed',
  };
  return labels[status] ?? status;
}

export function formatRelativeTime(dateInput: string): string {
  const date = new Date(dateInput);
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDate(dateInput: string): string {
  return new Date(dateInput).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function safeInternalPath(path: string | null | undefined, fallback = '/'): string {
  if (!path) return fallback;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  return trimmed;
}
