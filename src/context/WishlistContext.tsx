import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { fetchWishlistProductIds, toggleWishlistItem } from '@/src/services/wishlistService';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

interface WishlistContextValue {
  wishlistIds: Set<string>;
  isSaved: (productId: string) => boolean;
  toggleSave: (productId: string) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  const refreshWishlist = useCallback(async () => {
    if (!user?.id) {
      setWishlistIds(new Set());
      return;
    }
    try {
      const ids = await fetchWishlistProductIds(user.id);
      setWishlistIds(ids);
    } catch {
      // Ignore silent load errors
    }
  }, [user?.id]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const isSaved = useCallback((productId: string) => wishlistIds.has(productId), [wishlistIds]);

  const toggleSave = useCallback(
    async (productId: string) => {
      if (!user?.id) {
        showToast('info', 'Sign in required', 'Please sign in to save listings to your wishlist.');
        return;
      }

      const currentlySaved = wishlistIds.has(productId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(productId);
        else next.add(productId);
        return next;
      });

      try {
        const nowSaved = await toggleWishlistItem(user.id, productId, currentlySaved);
        showToast(
          'success',
          nowSaved ? 'Saved to wishlist' : 'Removed from wishlist'
        );
      } catch (err) {
        setWishlistIds((prev) => {
          const reverted = new Set(prev);
          if (currentlySaved) reverted.add(productId);
          else reverted.delete(productId);
          return reverted;
        });
        showToast('error', 'Could not update wishlist', getFriendlyErrorMessage(err));
      }
    },
    [user?.id, wishlistIds, showToast]
  );

  return (
    <WishlistContext.Provider value={{ wishlistIds, isSaved, toggleSave, refreshWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
