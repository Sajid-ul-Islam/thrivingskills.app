import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Course } from '../types';
import { useAuth } from './AuthContext';
import { useLearning } from './LearningContext';
import { useLanguage } from './LanguageContext';
import { useFeedback } from './FeedbackContext';
import { CompanionService } from '../services/api/companionService';
import { triggerHaptic } from '../utils/haptics';

const GUEST_CART_STORAGE_KEY = 'ts_guest_cart_v1';
const FOREGROUND_SYNC_THROTTLE_MS = 15_000;

export interface CartItem {
  id: string;
  title: string;
  slug: string;
  priceBdt: number;
  originalPriceBdt: number;
  thumbnail: string;
  quantity: number;
}

export interface AppliedCoupon {
  code: string;
  discountBdt: number;
  subtotalBdt: number;
  totalBdt: number;
  message?: string;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalBdt: number;
  discountBdt: number;
  totalBdt: number;
  appliedCoupon: AppliedCoupon | null;
  isSyncing: boolean;
  isApplyingCoupon: boolean;
  isInCart: (courseId: string) => boolean;
  refreshCart: () => Promise<void>;
  addToCart: (course: Course) => Promise<void>;
  removeFromCart: (courseId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<{ ok: boolean; message?: string }>;
  removeCoupon: () => void;
}

const defaultCartContext: CartContextValue = {
  items: [],
  itemCount: 0,
  subtotalBdt: 0,
  discountBdt: 0,
  totalBdt: 0,
  appliedCoupon: null,
  isSyncing: false,
  isApplyingCoupon: false,
  isInCart: () => false,
  refreshCart: async () => {},
  addToCart: async () => {},
  removeFromCart: async () => {},
  clearCart: async () => {},
  applyCoupon: async () => ({ ok: false }),
  removeCoupon: () => {},
};

const CartContext = createContext<CartContextValue>(defaultCartContext);

function courseToCartItem(course: Course): CartItem {
  const priceBdt =
    typeof course.priceBdt === 'number' && course.priceBdt > 0
      ? course.priceBdt
      : course.price > 0
        ? Math.round(course.price * 120)
        : 0;
  const origBdt =
    typeof course.originalPriceBdt === 'number' && course.originalPriceBdt > priceBdt
      ? course.originalPriceBdt
      : priceBdt;
  return {
    id: String(course.id),
    title: course.title,
    slug: course.slug || '',
    priceBdt,
    originalPriceBdt: origBdt,
    thumbnail: course.thumbnail || '',
    quantity: 1,
  };
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const { userProgress } = useLearning();
  const { isBangla } = useLanguage();
  const { showToast } = useFeedback();

  const [items, setItems] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const isMountedRef = useRef(true);
  const lastSyncTsRef = useRef(0);
  const wasAuthenticatedRef = useRef(isAuthenticated);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const persistGuestCart = useCallback(async (nextItems: CartItem[]) => {
    try {
      if (nextItems.length === 0) {
        await AsyncStorage.removeItem(GUEST_CART_STORAGE_KEY);
      } else {
        await AsyncStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(nextItems));
      }
    } catch {}
  }, []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      try {
        const raw = await AsyncStorage.getItem(GUEST_CART_STORAGE_KEY);
        if (!isMountedRef.current) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        } else {
          setItems([]);
        }
      } catch {}
      return;
    }

    setIsSyncing(true);
    try {
      lastSyncTsRef.current = Date.now();
      const serverCart = await CompanionService.getCart();
      if (!isMountedRef.current) return;
      if (serverCart) {
        setItems(serverCart.items);
      }
    } finally {
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [isAuthenticated]);

  // Initial load + guest-to-server merge on login + clean reset on sign-out
  useEffect(() => {
    let active = true;
    const syncOnAuthChange = async () => {
      if (isAuthenticated && user?.id) {
        // Merge any guest items into WooCommerce persistent cart upon login
        try {
          const rawGuest = await AsyncStorage.getItem(GUEST_CART_STORAGE_KEY);
          if (rawGuest) {
            const parsedGuest: CartItem[] = JSON.parse(rawGuest);
            const guestIds = Array.isArray(parsedGuest)
              ? parsedGuest.map((item) => item.id).filter(Boolean)
              : [];
            await AsyncStorage.removeItem(GUEST_CART_STORAGE_KEY);
            if (guestIds.length > 0) {
              const merged = await CompanionService.addToCart(guestIds);
              if (active && isMountedRef.current && merged) {
                setItems(merged.items);
                lastSyncTsRef.current = Date.now();
                return;
              }
            }
          }
        } catch {}

        if (active) {
          await refreshCart();
        }
      } else {
        if (wasAuthenticatedRef.current) {
          setItems([]);
          setAppliedCoupon(null);
        } else {
          await refreshCart();
        }
      }
      wasAuthenticatedRef.current = isAuthenticated;
    };

    syncOnAuthChange();
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.id, refreshCart]);

  // Sync cart with thrivingskill.com when returning to foreground
  useEffect(() => {
    if (!isAuthenticated) return;
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active' && Date.now() - lastSyncTsRef.current > FOREGROUND_SYNC_THROTTLE_MS) {
        refreshCart().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [isAuthenticated, refreshCart]);

  // Auto-strip any course that becomes enrolled
  useEffect(() => {
    if (items.length === 0) return;
    const enrolledInCart = items.filter((item) => Boolean(userProgress[item.id]));
    if (enrolledInCart.length === 0) return;

    const remaining = items.filter((item) => !userProgress[item.id]);
    setItems(remaining);
    setAppliedCoupon(null);
    if (isAuthenticated) {
      for (const item of enrolledInCart) {
        CompanionService.removeFromCart({ courseId: item.id }).catch(() => {});
      }
    } else {
      persistGuestCart(remaining);
    }
  }, [items, userProgress, isAuthenticated, persistGuestCart]);

  const itemIdSet = useMemo(() => new Set(items.map((item) => item.id)), [items]);

  const isInCart = useCallback((courseId: string) => itemIdSet.has(String(courseId)), [itemIdSet]);

  const addToCart = useCallback(
    async (course: Course) => {
      const cid = String(course.id);
      if (itemIdSet.has(cid)) {
        triggerHaptic('light');
        showToast({
          type: 'info',
          message: isBangla ? 'কোর্সটি ইতিমধ্যে আপনার কার্টে আছে।' : 'Already in your cart.',
        });
        return;
      }

      const newItem = courseToCartItem(course);
      if (newItem.priceBdt <= 0) {
        return;
      }

      triggerHaptic('success');
      const nextItems = [...items, newItem];
      setItems(nextItems);
      setAppliedCoupon(null);

      showToast({
        type: 'success',
        message: isBangla ? 'কার্টে যোগ করা হয়েছে' : 'Added to cart',
      });

      if (isAuthenticated) {
        const serverCart = await CompanionService.addToCart([cid]);
        if (isMountedRef.current && serverCart) {
          setItems(serverCart.items);
          lastSyncTsRef.current = Date.now();
        }
      } else {
        await persistGuestCart(nextItems);
      }
    },
    [itemIdSet, items, isAuthenticated, isBangla, persistGuestCart, showToast]
  );

  const removeFromCart = useCallback(
    async (courseId: string) => {
      const cid = String(courseId);
      triggerHaptic('light');
      const nextItems = items.filter((item) => item.id !== cid);
      setItems(nextItems);
      setAppliedCoupon(null);

      if (isAuthenticated) {
        const serverCart = await CompanionService.removeFromCart({ courseId: cid });
        if (isMountedRef.current && serverCart) {
          setItems(serverCart.items);
          lastSyncTsRef.current = Date.now();
        }
      } else {
        await persistGuestCart(nextItems);
      }
    },
    [items, isAuthenticated, persistGuestCart]
  );

  const clearCart = useCallback(async () => {
    triggerHaptic('light');
    setItems([]);
    setAppliedCoupon(null);

    if (isAuthenticated) {
      await CompanionService.removeFromCart({ clear: true });
      lastSyncTsRef.current = Date.now();
    } else {
      await persistGuestCart([]);
    }
  }, [isAuthenticated, persistGuestCart]);

  const applyCoupon = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message?: string }> => {
      const cleanCode = rawCode.trim();
      if (!cleanCode) {
        return {
          ok: false,
          message: isBangla ? 'একটি কুপন কোড লিখুন।' : 'Please enter a coupon code.',
        };
      }
      if (!isAuthenticated) {
        return {
          ok: false,
          message: isBangla
            ? 'কুপন ব্যবহার করতে অনুগ্রহ করে সাইন ইন করুন।'
            : 'Please sign in to apply a coupon code.',
        };
      }
      if (items.length === 0) {
        return {
          ok: false,
          message: isBangla ? 'আপনার কার্ট খালি।' : 'Your cart is empty.',
        };
      }

      setIsApplyingCoupon(true);
      try {
        const res = await CompanionService.validateCoupon({
          couponCode: cleanCode,
          courseIds: items.map((i) => i.id),
        });
        if (!isMountedRef.current) return { ok: false };
        if (res.valid && res.code) {
          triggerHaptic('success');
          setAppliedCoupon({
            code: res.code,
            discountBdt: res.discountBdt ?? 0,
            subtotalBdt: res.subtotalBdt ?? 0,
            totalBdt: res.totalBdt ?? 0,
            message: res.message,
          });
          showToast({
            type: 'success',
            message:
              res.message ||
              (isBangla
                ? `কুপন "${res.code.toUpperCase()}" প্রয়োগ হয়েছে!`
                : `Coupon "${res.code.toUpperCase()}" applied!`),
          });
          return { ok: true, message: res.message };
        }

        triggerHaptic('error');
        return {
          ok: false,
          message: res.message || (isBangla ? 'অবৈধ কুপন কোড।' : 'Invalid or expired coupon code.'),
        };
      } finally {
        if (isMountedRef.current) {
          setIsApplyingCoupon(false);
        }
      }
    },
    [isAuthenticated, items, isBangla, showToast]
  );

  const removeCoupon = useCallback(() => {
    triggerHaptic('light');
    setAppliedCoupon(null);
  }, []);

  const subtotalBdt = useMemo(
    () => Math.round(items.reduce((sum, item) => sum + (item.priceBdt || 0), 0) * 100) / 100,
    [items]
  );
  const discountBdt = appliedCoupon ? appliedCoupon.discountBdt : 0;
  const totalBdt = appliedCoupon ? appliedCoupon.totalBdt : subtotalBdt;

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.length,
      subtotalBdt,
      discountBdt,
      totalBdt,
      appliedCoupon,
      isSyncing,
      isApplyingCoupon,
      isInCart,
      refreshCart,
      addToCart,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
    }),
    [
      items,
      subtotalBdt,
      discountBdt,
      totalBdt,
      appliedCoupon,
      isSyncing,
      isApplyingCoupon,
      isInCart,
      refreshCart,
      addToCart,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
