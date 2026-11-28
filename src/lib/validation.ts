import { z } from 'zod';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return `"${file.name}" must be a JPEG, PNG, or WebP image.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `"${file.name}" exceeds the 5 MB file size limit.`;
  }
  return null;
}

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be under 120 characters'),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be under 72 characters'),
  universityId: z.string().uuid('Please select your university'),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required')
    .max(120, 'Department must be under 120 characters'),
  registrationNumber: z
    .string()
    .trim()
    .min(2, 'Registration number is required')
    .max(80, 'Registration number must be under 80 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be under 72 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be under 120 characters'),
  universityId: z.string().uuid('Please select a university').nullable().or(z.literal('')),
  department: z.string().trim().max(120, 'Department must be under 120 characters'),
  registrationNumber: z
    .string()
    .trim()
    .max(80, 'Registration number must be under 80 characters'),
  phone: z.string().trim().max(30, 'Phone number must be under 30 characters').optional(),
  bio: z.string().trim().max(600, 'Bio must be under 600 characters'),
});

export const productFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(140, 'Title must be under 140 characters'),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(3000, 'Description must be under 3000 characters'),
    listingType: z.enum(['sale', 'rent', 'exchange', 'free']),
    condition: z.enum(['new', 'like_new', 'good', 'fair', 'poor']),
    price: z.number().min(0, 'Price cannot be negative').max(10000000, 'Price is too high'),
    rentPeriod: z.enum(['day', 'week', 'month', 'semester']).nullable().optional(),
    exchangeFor: z
      .string()
      .trim()
      .max(200, 'Exchange preference must be under 200 characters')
      .optional(),
    locationNote: z
      .string()
      .trim()
      .max(160, 'Campus pickup spot must be under 160 characters')
      .optional(),
    categoryId: z.string().uuid('Please choose a category'),
    universityId: z.string().uuid('Please choose a university'),
  })
  .superRefine((data, ctx) => {
    if (data.listingType === 'free' && data.price !== 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Free listings must have a price of 0',
        path: ['price'],
      });
    }
    if ((data.listingType === 'sale' || data.listingType === 'rent') && data.price <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please enter a price greater than 0',
        path: ['price'],
      });
    }
    if (data.listingType === 'rent' && !data.rentPeriod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please choose a rental period',
        path: ['rentPeriod'],
      });
    }
    if (data.listingType === 'exchange' && (!data.exchangeFor || data.exchangeFor.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Describe what you would like in exchange',
        path: ['exchangeFor'],
      });
    }
  });

export const purchaseRequestSchema = z.object({
  message: z.string().trim().max(1000, 'Message must be under 1000 characters'),
  offeredPrice: z.number().min(0, 'Offer cannot be negative').nullable().optional(),
});

export const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message must be under 2000 characters'),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Please select a rating').max(5),
  comment: z.string().trim().max(1000, 'Review must be under 1000 characters'),
});

export const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Please select or enter a reason')
    .max(120, 'Reason must be under 120 characters'),
  details: z
    .string()
    .trim()
    .min(5, 'Please provide a brief explanation (at least 5 characters)')
    .max(1500, 'Details must be under 1500 characters'),
});

export const universitySchema = z.object({
  name: z.string().trim().min(2, 'University name is required').max(160),
  short_name: z.string().trim().min(2, 'Short name is required').max(32),
  city: z.string().trim().min(2, 'City is required').max(80),
  domain: z.string().trim().max(100).optional(),
  is_active: z.boolean(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  slug: z.string().trim().min(2, 'Slug is required').max(80),
  description: z.string().trim().max(240),
  icon: z.string().trim().min(1).max(40),
  sort_order: z.number().int().min(0).max(999),
  is_active: z.boolean(),
});
