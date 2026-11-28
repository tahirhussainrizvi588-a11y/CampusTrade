import { useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '@/src/components/marketplace/ProductCard';
import { SearchBar } from '@/src/components/marketplace/SearchBar';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { ProductGridSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { Pagination } from '@/src/components/ui/Pagination';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchCategories, fetchProducts, fetchUniversities } from '@/src/services/catalogService';
import type {
  Category,
  ItemCondition,
  ListingType,
  ProductWithDetails,
  SortOption,
  University,
} from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

const PAGE_SIZE = 12;

export default function BrowsePage() {
  useDocumentTitle('Browse Marketplace');
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
  const categoryId = searchParams.get('category') ?? '';
  const universityId = searchParams.get('university') ?? '';
  const listingType = (searchParams.get('type') ?? '') as ListingType | '';
  const condition = (searchParams.get('condition') ?? '') as ItemCondition | '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const sort = (searchParams.get('sort') ?? 'newest') as SortOption;
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [products, setProducts] = useState<ProductWithDetails[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchUniversities()])
      .then(([cats, unis]) => {
        setCategories(cats);
        setUniversities(unis);
      })
      .catch(() => {
        // Non-blocking metadata
      });
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchProducts({
        search,
        categoryId,
        universityId,
        listingType,
        condition,
        minPrice,
        maxPrice,
        sort,
        page,
        pageSize: PAGE_SIZE,
      });
      setProducts(result.data);
      setTotalCount(result.count);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [search, categoryId, universityId, listingType, condition, minPrice, maxPrice, sort, page]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const hasActiveFilters = Boolean(
    search || categoryId || universityId || listingType || condition || minPrice || maxPrice
  );

  const FilterControls = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Filters</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-emerald-800 hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <div>
        <label htmlFor="filter-category" className="block text-xs font-medium text-slate-700">
          Category
        </label>
        <select
          id="filter-category"
          value={categoryId}
          onChange={(e) => updateParam('category', e.target.value)}
          className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-university" className="block text-xs font-medium text-slate-700">
          University
        </label>
        <select
          id="filter-university"
          value={universityId}
          onChange={(e) => updateParam('university', e.target.value)}
          className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
        >
          <option value="">All universities</option>
          {universities.map((uni) => (
            <option key={uni.id} value={uni.id}>
              {uni.short_name} — {uni.city}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-type" className="block text-xs font-medium text-slate-700">
          Listing Type
        </label>
        <select
          id="filter-type"
          value={listingType}
          onChange={(e) => updateParam('type', e.target.value)}
          className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
        >
          <option value="">Any type</option>
          <option value="sale">For Sale</option>
          <option value="rent">For Rent</option>
          <option value="exchange">Exchange</option>
          <option value="free">Free Giveaway</option>
        </select>
      </div>

      <div>
        <label htmlFor="filter-condition" className="block text-xs font-medium text-slate-700">
          Condition
        </label>
        <select
          id="filter-condition"
          value={condition}
          onChange={(e) => updateParam('condition', e.target.value)}
          className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
        >
          <option value="">Any condition</option>
          <option value="new">Brand New</option>
          <option value="like_new">Like New</option>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
          <option value="poor">Well Used</option>
        </select>
      </div>

      <div>
        <span className="block text-xs font-medium text-slate-700">Price Range (Rs.)</span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            aria-label="Minimum price"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-800 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            aria-label="Maximum price"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-800 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Search */}
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold text-slate-900">Browse Marketplace</h1>
        <p className="mt-1 text-sm text-slate-600">
          Search across university campuses, filter by condition, or find free student giveaways.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <SearchBar
              initialValue={search}
              onSubmitSearch={(term) => updateParam('q', term)}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
            </button>

            <label htmlFor="sort-select" className="sr-only">
              Sort listings
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 focus:border-emerald-800 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Collapsible Filters */}
      {mobileFiltersOpen && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 lg:hidden">
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600"
            >
              <X className="h-4 w-4" /> Close
            </button>
          </div>
          {FilterControls}
        </div>
      )}

      <div className="mt-8 flex flex-col gap-8 lg:flex-row">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5">
            {FilterControls}
          </div>
        </aside>

        {/* Results Grid */}
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              Showing {products.length} of {totalCount} available listings
            </span>
          </div>

          {loading ? (
            <ProductGridSkeleton count={6} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadProducts} />
          ) : products.length === 0 ? (
            <EmptyState
              title="No matching listings found"
              description="Try clearing some filters or broadening your search terms."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                totalCount={totalCount}
                onPageChange={(nextPage) => updateParam('page', String(nextPage))}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
