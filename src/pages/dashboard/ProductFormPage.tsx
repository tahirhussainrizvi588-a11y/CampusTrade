import React, { useEffect, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { productFormSchema, validateImageFile } from '@/src/lib/validation';
import {
  createProduct,
  deleteProductImage,
  fetchCategories,
  fetchProductById,
  fetchUniversities,
  updateProduct,
} from '@/src/services/catalogService';
import type {
  Category,
  ItemCondition,
  ListingType,
  ProductImage,
  RentPeriod,
  University,
} from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

const MAX_IMAGES = 5;

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit Listing' : 'Post a Listing');

  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast, confirm } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [listingType, setListingType] = useState<ListingType>('sale');
  const [condition, setCondition] = useState<ItemCondition>('good');
  const [price, setPrice] = useState('');
  const [rentPeriod, setRentPeriod] = useState<RentPeriod>('week');
  const [exchangeFor, setExchangeFor] = useState('');
  const [locationNote, setLocationNote] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [universityId, setUniversityId] = useState('');

  const [existingImages, setExistingImages] = useState<ProductImage[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCategories(),
      fetchUniversities(),
      id ? fetchProductById(id) : Promise.resolve(null),
    ])
      .then(([cats, unis, existing]) => {
        if (!active) return;
        setCategories(cats);
        setUniversities(unis);
        if (existing) {
          if (user && existing.seller_id !== user.id) {
            showToast('error', 'You can only edit your own listings');
            navigate('/dashboard/listings');
            return;
          }
          setTitle(existing.title);
          setDescription(existing.description);
          setListingType(existing.listing_type);
          setCondition(existing.condition);
          setPrice(String(existing.price));
          setRentPeriod(existing.rent_period ?? 'week');
          setExchangeFor(existing.exchange_for ?? '');
          setLocationNote(existing.location_note ?? '');
          setCategoryId(existing.category_id);
          setUniversityId(existing.university_id);
          setExistingImages(existing.product_images ?? []);
        } else {
          if (cats[0]) setCategoryId(cats[0].id);
          if (profile?.university_id) setUniversityId(profile.university_id);
          else if (unis[0]) setUniversityId(unis[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, [id, user?.id, profile?.university_id]);

  useEffect(() => {
    const urls = newFiles.map((f) => URL.createObjectURL(f));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [newFiles]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const totalCount = existingImages.length + newFiles.length + files.length;
    if (totalCount > MAX_IMAGES) {
      showToast('error', `Maximum ${MAX_IMAGES} images allowed per listing`);
      return;
    }

    const validFiles: File[] = [];
    for (const file of files) {
      const err = validateImageFile(file);
      if (err) {
        showToast('error', 'Invalid image', err);
      } else {
        validFiles.push(file);
      }
    }
    setNewFiles((prev) => [...prev, ...validFiles]);
    e.target.value = '';
  };

  const removeNewFile = (idx: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDeleteExistingImage = async (img: ProductImage) => {
    const ok = await confirm({
      title: 'Remove this photo?',
      description: 'This image will be permanently deleted from your listing.',
      confirmLabel: 'Remove Photo',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteProductImage(img);
      setExistingImages((prev) => prev.filter((item) => item.id !== img.id));
      showToast('success', 'Photo removed');
    } catch (err) {
      showToast('error', 'Could not remove photo', getFriendlyErrorMessage(err));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const numericPrice = listingType === 'free' ? 0 : Number(price || 0);
    const parsed = productFormSchema.safeParse({
      title,
      description,
      listingType,
      condition,
      price: Number.isNaN(numericPrice) ? -1 : numericPrice,
      rentPeriod: listingType === 'rent' ? rentPeriod : null,
      exchangeFor: listingType === 'exchange' ? exchangeFor : undefined,
      locationNote,
      categoryId,
      universityId,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (isEdit && id) {
        const updated = await updateProduct(
          user.id,
          id,
          parsed.data,
          newFiles,
          existingImages.length
        );
        showToast('success', 'Listing updated');
        navigate(`/products/${updated.id}`);
      } else {
        const created = await createProduct(user.id, parsed.data, newFiles);
        showToast('success', 'Listing published!');
        navigate(`/products/${created.id}`);
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 space-y-4">
          <div className="h-11 w-full animate-pulse rounded-lg bg-slate-200" />
          <div className="h-32 w-full animate-pulse rounded-lg bg-slate-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <h1 className="font-display text-2xl font-bold text-slate-900">
        {isEdit ? 'Edit Listing' : 'Post a New Listing'}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Share clear photos and accurate condition details so fellow students can decide quickly.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label htmlFor="product-title" className="block text-sm font-medium text-slate-800">
            Listing Title
          </label>
          <input
            id="product-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Casio fx-991EX Scientific Calculator"
            className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-category" className="block text-sm font-medium text-slate-800">
              Category
            </label>
            <select
              id="product-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            >
              <option value="">Select category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="product-university" className="block text-sm font-medium text-slate-800">
              Campus / University
            </label>
            <select
              id="product-university"
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            >
              <option value="">Select university</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_name} — {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="product-type" className="block text-sm font-medium text-slate-800">
              Listing Type
            </label>
            <select
              id="product-type"
              value={listingType}
              onChange={(e) => {
                const next = e.target.value as ListingType;
                setListingType(next);
                if (next === 'free') setPrice('0');
              }}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            >
              <option value="sale">For Sale</option>
              <option value="rent">For Rent</option>
              <option value="exchange">Exchange</option>
              <option value="free">Free Giveaway</option>
            </select>
          </div>

          <div>
            <label htmlFor="product-condition" className="block text-sm font-medium text-slate-800">
              Condition
            </label>
            <select
              id="product-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            >
              <option value="new">Brand New</option>
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Well Used</option>
            </select>
          </div>

          <div>
            <label htmlFor="product-price" className="block text-sm font-medium text-slate-800">
              Price (Rs.)
            </label>
            <input
              id="product-price"
              type="number"
              min={0}
              disabled={listingType === 'free'}
              value={listingType === 'free' ? '0' : price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={listingType === 'exchange' ? '0 (optional)' : '1500'}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm tabular-nums text-slate-900 disabled:bg-slate-100 focus:border-emerald-800 focus:outline-none"
            />
          </div>
        </div>

        {listingType === 'rent' && (
          <div>
            <label htmlFor="rent-period" className="block text-sm font-medium text-slate-800">
              Rental Period
            </label>
            <select
              id="rent-period"
              value={rentPeriod}
              onChange={(e) => setRentPeriod(e.target.value as RentPeriod)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none sm:max-w-xs"
            >
              <option value="day">Per Day</option>
              <option value="week">Per Week</option>
              <option value="month">Per Month</option>
              <option value="semester">Per Semester</option>
            </select>
          </div>
        )}

        {listingType === 'exchange' && (
          <div>
            <label htmlFor="exchange-for" className="block text-sm font-medium text-slate-800">
              What would you like in exchange?
            </label>
            <input
              id="exchange-for"
              type="text"
              value={exchangeFor}
              onChange={(e) => setExchangeFor(e.target.value)}
              placeholder="e.g. Linear Algebra textbook or Arduino Uno kit"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label htmlFor="product-description" className="block text-sm font-medium text-slate-800">
            Description
          </label>
          <textarea
            id="product-description"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include edition, specs, battery life, any minor scratches, and what is included..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="location-note" className="block text-sm font-medium text-slate-800">
            Campus Pickup Spot (optional)
          </label>
          <input
            id="location-note"
            type="text"
            value={locationNote}
            onChange={(e) => setLocationNote(e.target.value)}
            placeholder="e.g. Central Library entrance or Student Cafe"
            className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
          />
        </div>

        {/* Multi-Image Upload */}
        <div>
          <span className="block text-sm font-medium text-slate-800">
            Photos ({existingImages.length + newFiles.length}/{MAX_IMAGES})
          </span>
          <p className="mt-0.5 text-xs text-slate-500">
            JPEG, PNG, or WebP up to 5 MB each.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {existingImages.map((img) => (
              <div key={img.id} className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-stone-100">
                <FallbackImage
                  src={img.image_url}
                  alt="Existing listing photo"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleDeleteExistingImage(img)}
                  aria-label="Delete existing photo"
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-rose-700 shadow-xs hover:bg-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {previewUrls.map((url, idx) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-stone-100">
                <img src={url} alt={`Upload preview ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeNewFile(idx)}
                  aria-label="Remove selected photo"
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-xs hover:bg-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {existingImages.length + newFiles.length < MAX_IMAGES && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-stone-50 text-slate-600 hover:border-emerald-800 hover:text-emerald-800 transition-colors">
                <ImagePlus className="h-6 w-6" aria-hidden="true" />
                <span className="mt-1.5 text-xs font-medium">Add photos</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="h-11 rounded-lg border border-slate-300 px-5 text-sm font-medium text-slate-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-lg bg-emerald-800 px-6 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 transition-colors"
          >
            {submitting
              ? isEdit
                ? 'Saving...'
                : 'Publishing...'
              : isEdit
                ? 'Save Changes'
                : 'Publish Listing'}
          </button>
        </div>
      </form>
    </div>
  );
}
