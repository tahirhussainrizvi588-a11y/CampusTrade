import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { useDebounce } from '@/src/hooks/useDebounce';
import { fetchSearchSuggestions } from '@/src/services/catalogService';
import type { ProductWithDetails } from '@/src/types/database';
import { formatPrice } from '@/src/utils/format';

interface SearchBarProps {
  initialValue?: string;
  placeholder?: string;
  onSubmitSearch?: (query: string) => void;
  className?: string;
}

export function SearchBar({
  initialValue = '',
  placeholder = 'Search textbooks, calculators, laptops, hostel gear...',
  onSubmitSearch,
  className = '',
}: SearchBarProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<ProductWithDetails[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debouncedQuery = useDebounce(query, 260);

  useEffect(() => {
    setQuery(initialValue);
  }, [initialValue]);

  useEffect(() => {
    let active = true;
    const term = debouncedQuery.trim();
    if (term.length < 2) {
      setSuggestions([]);
      return;
    }

    setLoading(true);
    fetchSearchSuggestions(term)
      .then((results) => {
        if (active) setSuggestions(results);
      })
      .catch(() => {
        if (active) setSuggestions([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    if (onSubmitSearch) {
      onSubmitSearch(trimmed);
    } else {
      navigate(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : '/browse');
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          aria-label="Search campus listings"
          className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-24 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-800 focus:outline-none"
        />
        <button
          type="submit"
          className="absolute right-1.5 h-9 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap"
        >
          Search
        </button>
      </form>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {loading ? (
            <div className="px-4 py-3 text-xs text-slate-500">Searching campus listings...</div>
          ) : suggestions.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {suggestions.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/products/${item.id}`);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-stone-50 transition-colors"
                  >
                    <FallbackImage
                      src={item.product_images?.[0]?.image_url}
                      alt={item.title}
                      className="h-10 w-12 shrink-0 rounded-md object-cover bg-stone-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500">
                        {item.university?.short_name ?? 'Campus'} · {item.category?.name ?? 'Item'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatPrice(item.price, item.listing_type, item.rent_period)}
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="flex w-full items-center justify-between bg-stone-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-stone-100 transition-colors"
                >
                  <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            </ul>
          ) : (
            <div className="px-4 py-3 text-xs text-slate-500">
              No matching listings found. Press Search to explore all filters.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
