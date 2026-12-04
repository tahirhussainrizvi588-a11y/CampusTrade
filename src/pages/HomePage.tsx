import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductCard } from '@/src/components/marketplace/ProductCard';
import { SearchBar } from '@/src/components/marketplace/SearchBar';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { ProductGridSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  fetchCategories,
  fetchHomepageCollections,
  fetchUniversityProducts,
} from '@/src/services/catalogService';
import type { Category, ProductWithDetails } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function HomePage() {
  useDocumentTitle('CampusTrade — Buy, Sell, Rent & Exchange on Campus');
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<{
    featured: ProductWithDetails[];
    latest: ProductWithDetails[];
    fromMyUniversity: ProductWithDetails[];
    recommended: ProductWithDetails[];
  }>({
    featured: [],
    latest: [],
    fromMyUniversity: [],
    recommended: [],
  });
  const [activeTab, setActiveTab] = useState<'latest' | 'featured' | 'recommended' | 'university'>(
    'latest'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHomepage = async () => {
    setLoading(true);
    setError('');
    try {
      const [cats, cols] = await Promise.all([
        fetchCategories(),
        fetchHomepageCollections(profile?.university_id),
      ]);
      setCategories(cats);
      setCollections(cols);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomepage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const uniId = profile?.university_id;
    if (!uniId) {
      setCollections((prev) => (prev.fromMyUniversity.length > 0 ? { ...prev, fromMyUniversity: [] } : prev));
      return;
    }
    let active = true;
    fetchUniversityProducts(uniId)
      .then((items) => {
        if (active) {
          setCollections((prev) => ({ ...prev, fromMyUniversity: items }));
        }
      })
      .catch(() => {
        // Non-blocking university feed refresh
      });
    return () => {
      active = false;
    };
  }, [profile?.university_id]);

  const activeProducts =
    activeTab === 'featured'
      ? collections.featured
      : activeTab === 'recommended'
        ? collections.recommended
        : activeTab === 'university'
          ? collections.fromMyUniversity
          : collections.latest;

  return (
    <div>
      {/* Storefront Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16 lg:px-8">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
              Student-to-student university marketplace
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
              Trade textbooks, electronics, and campus gear with peers you trust.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Buy, sell, rent, exchange, or give away essentials inside your university community
              and across partner campuses.
            </p>

            <div className="mt-7 max-w-xl">
              <SearchBar />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/browse"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap"
              >
                Browse Marketplace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/dashboard/listings/new"
                className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-stone-50 transition-colors whitespace-nowrap"
              >
                Post a Listing
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-stone-100">
              <FallbackImage
                src="/src/assets/images/hero_campus_marketplace_1795758243873.jpg"
                alt="University student desk with textbooks, laptop, headphones, and coffee mug in sunlit campus library"
                eager
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Category Navigation Strip */}
      {categories.length > 0 && (
        <section aria-label="Browse by category" className="border-b border-slate-200 bg-stone-50">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => navigate('/browse')}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-800 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/browse?category=${cat.id}`)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-emerald-800 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Marketplace Listings Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Discover Campus Listings
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Fresh items posted by verified students across universities.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Listing collections"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'latest'}
              onClick={() => setActiveTab('latest')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'latest'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Latest
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'featured'}
              onClick={() => setActiveTab('featured')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'featured'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Featured
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recommended'}
              onClick={() => setActiveTab('recommended')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'recommended'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recommended
            </button>
            {profile?.university_id && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'university'}
                onClick={() => setActiveTab('university')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'university'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My University
              </button>
            )}
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <ProductGridSkeleton count={6} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadHomepage} />
          ) : activeProducts.length === 0 ? (
            <EmptyState
              title="No listings in this view yet"
              description={
                activeTab === 'featured'
                  ? 'Administrators can feature standout listings, or check Latest listings.'
                  : activeTab === 'university'
                    ? 'No items have been posted at your university yet. Be the first to list one!'
                    : 'Be the first student to post an item for sale, rent, exchange, or giveaway.'
              }
              actionLabel="Post First Listing"
              actionTo="/dashboard/listings/new"
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {activeProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <div className="mt-8 text-center">
                <Link
                  to={
                    activeTab === 'university' && profile?.university_id
                      ? `/browse?university=${profile.university_id}`
                      : '/browse'
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-stone-50 transition-colors"
                >
                  Explore all listings
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* How CampusTrade Works */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-stone-100">
              <FallbackImage
                src="/src/assets/images/how_it_works_exchange_1795758244280.jpg"
                alt="Two university students exchanging a textbook and graphing calculator at a library table"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              How CampusTrade Works
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Built for busy semesters—list an item in under a minute and coordinate pickup right
              on campus.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div className="border-t border-slate-200 pt-4">
                <p className="font-mono text-xs font-semibold text-emerald-800">01.</p>
                <h3 className="mt-2 text-base font-semibold text-slate-900">List or Discover</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Post items for sale, rent, exchange, or free giveaway, or filter by your campus
                  and course needs.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-4">
                <p className="font-mono text-xs font-semibold text-emerald-800">02.</p>
                <h3 className="mt-2 text-base font-semibold text-slate-900">Chat &amp; Request</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Send a purchase request or message the seller directly in real time to check
                  condition and availability.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-4">
                <p className="font-mono text-xs font-semibold text-emerald-800">03.</p>
                <h3 className="mt-2 text-base font-semibold text-slate-900">Meet &amp; Review</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Meet at a public campus library or cafe, complete the handoff, and leave a rating
                  to build trust.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust and Safety Section */}
      <section className="border-t border-slate-200 bg-stone-50">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Trust &amp; Campus Safety</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Safer student trading with real accountability
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Every profile is tied to a university registration record, backed by peer reviews,
              direct reporting tools, and administrator moderation.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Verified student badges reviewed against university registration details.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Private participant-only messaging with real-time notifications.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Verified buyer reviews and one-click reporting for suspicious listings.</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <FallbackImage
                src="/src/assets/images/trust_verified_campus_1795758243639.jpg"
                alt="University student ID pass beside stacked notebooks and a desk lamp"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
