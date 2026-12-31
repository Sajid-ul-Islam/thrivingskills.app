import { ApiError, HttpClient } from './httpClient';
import { Endpoints } from './endpoints';
import { CacheManager } from '../cache/cacheManager';
import { Env } from '../../config/env';
import { isTrustedCheckoutOrigin } from '../checkout/checkoutHelpers';
import { SplashCampaignConfig, syncRemoteSplashCampaign } from '../splash/splashCacheService';
import { Certificate, Review, UserProgress } from '../../types';

export interface HeroSlide {
  id: number | string;
  tag?: string;
  title: string;
  subtitle?: string;
  button_text?: string;
  image_url?: string;
  target?: string;
}

export interface FlashSaleCampaign {
  active: boolean;
  title: string;
  coupon_code: string;
  discount_percent: number;
  end_time?: string | null;
  end_timestamp?: number | null;
}

export interface LearnerSupportHotline {
  whatsapp?: string | null;
  email?: string | null;
  helpline?: string | null;
}

export interface AppRemoteConfig {
  status: string;
  plugin_version?: string;
  version_control: {
    min_required_version: string;
    latest_version: string;
    maintenance_mode: boolean;
  };
  checkout_policy: {
    mode: 'webview' | 'native';
    checkout_url: string;
    sslcommerz_active: boolean;
  };
  announcement_banner: {
    active: boolean;
    message: string;
    target?: string;
  };
  hero_slides?: HeroSlide[];
  flash_sale?: FlashSaleCampaign;
  splash_campaign?: SplashCampaignConfig;
  trending_keywords?: string[];
  support?: LearnerSupportHotline;
  server_time?: string;
  server_timestamp?: number;
}

export interface LeanFeedPageResponse {
  count: number;
  page?: number;
  limit?: number;
  total?: number;
  total_pages?: number;
  courses: any[];
}

export interface ServerEnrollmentCheck {
  enrolled: boolean;
  enrolledCourseIds: string[];
  paidCourseIds?: string[];
  orderStatus?: string | null;
  paymentConfirmed?: boolean;
}

export interface ServerGamificationSnapshot {
  streakDays: number;
  lastActiveDate: string;
  dailyMinutesSpent: number;
  dailyGoalMinutes: number;
  totalStudyMinutes: number;
  dailyHistory: Record<string, number>;
  xp: number;
  streakFreezes: number;
  streakFreezeUsedToday: boolean;
  preferredStudyHour: number;
  unlockedBadges: { id: string; unlockedAt: string }[];
  updatedAt: number;
}

export interface CorporateInquiryPayload {
  serviceType: string;
  companyName: string;
  contactName: string;
  workEmail: string;
  phone?: string;
  teamSize?: string;
  notes?: string;
}

export interface CorporateInquiryReceipt {
  referenceId: string;
  status: string;
  submittedAt: string;
}

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicketRecord {
  ticketId: string;
  topic: string;
  subject: string;
  message: string;
  courseId?: string | null;
  contactEmail?: string;
  status: SupportTicketStatus;
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupportTicketPayload {
  topic: string;
  subject: string;
  message: string;
  courseId?: string;
  contactEmail?: string;
}

export interface ServerLearningState {
  enrolledCourseIds: string[];
  reviewedCourseIds: string[];
  progress: Record<string, UserProgress>;
  certificates: Certificate[];
  watchPositions?: Record<string, Record<string, number>>;
  gamification?: ServerGamificationSnapshot | null;
}

export interface ServerReviewSubmitResult {
  courseCompleted: boolean;
  hasReviewed: boolean;
  review: Review | null;
  certificate: Certificate | null;
}

const CONFIG_CACHE_KEY = '@thrivingskill_remote_companion_config_v1';
const CONFIG_CACHE_TTL = 300000; // 5 minutes
export const MAX_COMPANION_FEED_LIMIT = 50;
const EXPO_PUSH_TOKEN_REGEX = /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,128}\]$/;

/**
 * Validates whether a remote flash sale is genuinely active and has not expired.
 */
export function isFlashSaleActive(
  sale?: FlashSaleCampaign | null,
  nowMs: number = Date.now()
): boolean {
  if (!sale || !sale.active) return false;

  if (typeof sale.end_timestamp === 'number' && Number.isFinite(sale.end_timestamp)) {
    return sale.end_timestamp * 1000 > nowMs;
  }

  if (typeof sale.end_time === 'string' && sale.end_time.trim().length > 0) {
    const parsedMs = Date.parse(sale.end_time);
    return Number.isFinite(parsedMs) && parsedMs > nowMs;
  }

  return false;
}

/**
 * Normalizes optional remote support hotlines so empty/unset strings never produce broken links.
 */
export function resolveSupportContacts(support?: LearnerSupportHotline | null): {
  whatsapp: string | null;
  email: string | null;
  helpline: string | null;
} {
  const cleanStr = (val?: string | null): string | null => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  };

  return {
    whatsapp: cleanStr(support?.whatsapp),
    email: cleanStr(support?.email),
    helpline: cleanStr(support?.helpline),
  };
}

export class CompanionService {
  private static inFlightLearningStatePromise: Promise<ServerLearningState | null> | null = null;

  /**
   * Fetches live remote configuration and Mobile Command Center parameters
   * from the TS Mobile Bridge companion plugin with SWR caching.
   */
  static async fetchAppConfig(forceRefresh: boolean = false): Promise<AppRemoteConfig | null> {
    if (!forceRefresh) {
      const cached = await CacheManager.get<AppRemoteConfig>(CONFIG_CACHE_KEY);
      if (cached) {
        syncRemoteSplashCampaign(cached.splash_campaign).catch(() => {});
        return cached;
      }
    }

    try {
      const config = await HttpClient.get<AppRemoteConfig>(
        Endpoints.COMPANION.CONFIG,
        {
          _t: Date.now(),
        },
        { skipAuth: true }
      );

      if (config && config.status === 'success') {
        await CacheManager.set(CONFIG_CACHE_KEY, config, CONFIG_CACHE_TTL);
        syncRemoteSplashCampaign(config.splash_campaign).catch(() => {});
        return config;
      }
      return null;
    } catch (err) {
      if (Env.DEBUG_API) {
        console.warn(
          '[CompanionService] Failed to fetch remote config, using stale fallback:',
          err
        );
      }
      return CacheManager.get<AppRemoteConfig>(CONFIG_CACHE_KEY, true);
    }
  }

  /**
   * Registers or updates authenticated learner device Expo push token with the companion plugin.
   */
  static async registerPushToken(
    token: string,
    platform: 'android' | 'ios' | 'web' = 'android'
  ): Promise<boolean> {
    if (!token || !EXPO_PUSH_TOKEN_REGEX.test(token.trim())) {
      return false;
    }

    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      return false;
    }

    try {
      const res = await HttpClient.post<{ status: string }>(
        Endpoints.COMPANION.REGISTER_PUSH_TOKEN,
        {
          token: token.trim(),
          platform,
        }
      );
      return res?.status === 'success';
    } catch (err) {
      if (Env.DEBUG_API) {
        console.warn('[CompanionService] Failed to register push token:', err);
      }
      return false;
    }
  }

  /**
   * Fetches a bounded page from the lean course feed endpoint (max 50 per page).
   */
  static async fetchLeanFeed(
    limit: number = 30,
    page: number = 1
  ): Promise<LeanFeedPageResponse | null> {
    const boundedLimit = Math.max(1, Math.min(MAX_COMPANION_FEED_LIMIT, Math.floor(limit)));
    const boundedPage = Math.max(1, Math.floor(page));

    try {
      const res = await HttpClient.get<LeanFeedPageResponse>(
        Endpoints.COMPANION.FEED,
        {
          limit: boundedLimit,
          page: boundedPage,
        },
        { skipAuth: true }
      );
      if (res && Array.isArray(res.courses)) {
        return res;
      }
      return null;
    } catch (err) {
      if (Env.DEBUG_API) {
        console.warn('[CompanionService] Companion feed unavailable, falling back:', err);
      }
      return null;
    }
  }

  /**
   * Paginates across the bounded companion /feed (50 per page) to retrieve the full catalog.
   */
  static async fetchAllLeanFeed(): Promise<any[] | null> {
    const firstPage = await this.fetchLeanFeed(MAX_COMPANION_FEED_LIMIT, 1);
    if (!firstPage || !Array.isArray(firstPage.courses) || firstPage.courses.length === 0) {
      return null;
    }

    const allCourses: any[] = [...firstPage.courses];
    const totalPages = Math.max(1, Number(firstPage.total_pages) || 1);

    if (totalPages > 1) {
      const pagePromises: Promise<LeanFeedPageResponse | null>[] = [];
      for (let p = 2; p <= totalPages; p++) {
        pagePromises.push(this.fetchLeanFeed(MAX_COMPANION_FEED_LIMIT, p));
      }
      const remainingPages = await Promise.all(pagePromises);
      for (const pg of remainingPages) {
        if (!pg || !Array.isArray(pg.courses)) {
          // Never cache a truncated catalog when a subsequent page fails
          return null;
        }
        allCourses.push(...pg.courses);
      }
    }

    return allCourses;
  }

  /**
   * Queries authenticated server enrollment & optional WooCommerce order status.
   * Returns null if the companion plugin is unreachable or missing this route.
   */
  static async checkServerEnrollment(params?: {
    courseId?: string | number;
    orderId?: string;
    orderKey?: string;
  }): Promise<ServerEnrollmentCheck | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      return null;
    }

    try {
      const query: Record<string, any> = { _t: Date.now() };
      if (params?.courseId !== undefined) query.course_id = String(params.courseId);
      if (params?.orderId) query.order_id = String(params.orderId);
      if (params?.orderKey) query.order_key = params.orderKey;

      const res = await HttpClient.get<{
        status?: string;
        enrolled?: boolean;
        enrolled_course_ids?: (number | string)[];
        paid_course_ids?: (number | string)[];
        order_status?: string | null;
        payment_confirmed?: boolean;
      }>(Endpoints.COMPANION.ENROLLMENTS, query, {
        retries: 1,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
      });

      if (!res || res.status !== 'success') {
        return null;
      }

      return {
        enrolled: Boolean(res.enrolled),
        enrolledCourseIds: Array.isArray(res.enrolled_course_ids)
          ? res.enrolled_course_ids.map((cid) => String(cid))
          : [],
        paidCourseIds: Array.isArray(res.paid_course_ids)
          ? res.paid_course_ids.map((cid) => String(cid))
          : undefined,
        orderStatus: res.order_status ?? null,
        paymentConfirmed: Boolean(res.payment_confirmed),
      };
    } catch (err) {
      if (Env.DEBUG_API) {
        console.warn('[CompanionService] Enrollment status endpoint unavailable:', err);
      }
      return null;
    }
  }

  /**
   * Requests a short-lived, single-use WordPress cookie login handoff URL so an
   * authenticated learner opens WooCommerce checkout signed in rather than as a guest.
   * Returns null only if the server lacks the handoff endpoint (404 / rest_no_route).
   */
  static async createWebViewHandoffUrl(params?: {
    courseId?: string | number;
    redirectPath?: string;
  }): Promise<{ loginUrl: string; expiresIn: number } | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      throw new ApiError('Authentication required before checkout.', 401, 'UNAUTHENTICATED');
    }

    try {
      const payload: Record<string, any> = {};
      if (params?.courseId !== undefined) {
        const parsedId = Number(params.courseId);
        if (Number.isFinite(parsedId) && parsedId > 0) {
          payload.course_id = Math.floor(parsedId);
        }
      }
      if (params?.redirectPath) {
        payload.redirect_to = params.redirectPath;
      }

      const res = await HttpClient.post<{
        status?: string;
        login_url?: string;
        expires_in?: number;
      }>(Endpoints.COMPANION.WEBVIEW_HANDOFF, payload, { retries: 0 });

      const loginUrl = typeof res?.login_url === 'string' ? res.login_url.trim() : '';
      if (!loginUrl || !isTrustedCheckoutOrigin(loginUrl, Env.SITE_URL)) {
        throw new ApiError(
          'Server returned an untrusted checkout handoff URL.',
          502,
          'INVALID_HANDOFF_URL'
        );
      }

      return {
        loginUrl,
        expiresIn: Number(res?.expires_in) || 120,
      };
    } catch (err: any) {
      if (err?.status === 404 || err?.code === 'rest_no_route') {
        if (Env.DEBUG_API) {
          console.warn('[CompanionService] WebView handoff route unavailable on server:', err);
        }
        return null;
      }
      throw err;
    }
  }

  static async initSslcommerzPayment(params: {
    courseId: string | number;
    courseIds?: (string | number)[];
    couponCode?: string;
    fromCart?: boolean;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    city: string;
    address: string;
  }): Promise<{
    mode: 'native' | 'webview' | 'free_completed';
    orderId?: string;
    orderKey?: string;
    tranId?: string;
    sessionKey?: string;
    gatewayPageUrl?: string;
    amount?: number;
    currency?: string;
    isSandbox?: boolean;
    productName?: string;
    courseIds?: string[];
    errorMessage?: string;
  } | null> {
    try {
      const normalizedIds =
        params.courseIds && params.courseIds.length > 0
          ? params.courseIds.map((id) => Number(id) || id)
          : [Number(params.courseId) || params.courseId];

      const res = await HttpClient.post<any>(
        Endpoints.COMPANION.SSLCOMMERZ_INIT,
        {
          course_id: Number(params.courseId) || params.courseId,
          course_ids: normalizedIds,
          coupon_code: params.couponCode?.trim() || undefined,
          from_cart: Boolean(params.fromCart),
          first_name: params.firstName,
          last_name: params.lastName,
          email: params.email,
          phone: params.phone,
          city: params.city,
          address: params.address,
        },
        { retries: 0 }
      );

      if (res?.mode === 'free_completed') {
        return {
          mode: 'free_completed',
          orderId: res.order_id ? String(res.order_id) : undefined,
          orderKey: res.order_key ? String(res.order_key) : undefined,
          amount: 0,
          currency: String(res.currency || 'BDT'),
          courseIds: Array.isArray(res.course_ids)
            ? res.course_ids.map((id: unknown) => String(id))
            : normalizedIds.map(String),
        };
      }

      const sessionKey = typeof res?.session_key === 'string' ? res.session_key.trim() : '';
      const tranId = typeof res?.tran_id === 'string' ? res.tran_id.trim() : '';
      const gatewayPageUrl =
        typeof res?.gateway_page_url === 'string' ? res.gateway_page_url.trim() : '';
      const amount = Number(res?.amount);

      if (
        !res ||
        res.mode !== 'native' ||
        !sessionKey ||
        !tranId ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return { mode: 'webview' };
      }
      return {
        mode: 'native',
        orderId: res.order_id ? String(res.order_id) : undefined,
        orderKey: res.order_key ? String(res.order_key) : undefined,
        tranId,
        sessionKey,
        gatewayPageUrl: gatewayPageUrl || undefined,
        amount,
        currency: String(res.currency || 'BDT'),
        isSandbox: Boolean(res.is_sandbox),
        productName: res.product_name ? String(res.product_name) : undefined,
      };
    } catch (err: any) {
      if (err?.code === 'tsmb_invalid_coupon' || err?.data?.code === 'tsmb_invalid_coupon') {
        return {
          mode: 'webview',
          errorMessage: err?.message || 'Invalid coupon code.',
        };
      }
      return null;
    }
  }

  static async getCart(): Promise<{
    items: {
      id: string;
      title: string;
      slug: string;
      priceBdt: number;
      originalPriceBdt: number;
      thumbnail: string;
      quantity: number;
    }[];
    subtotalBdt: number;
    totalBdt: number;
  } | null> {
    try {
      const res = await HttpClient.get<any>(Endpoints.COMPANION.CART, { retries: 1 });
      if (!res || !Array.isArray(res.items)) return null;
      return {
        items: res.items.map((item: any) => ({
          id: String(item.id),
          title: String(item.title || ''),
          slug: String(item.slug || ''),
          priceBdt: Number(item.price_bdt) || 0,
          originalPriceBdt: Number(item.original_price_bdt) || Number(item.price_bdt) || 0,
          thumbnail: String(item.thumbnail || ''),
          quantity: 1,
        })),
        subtotalBdt: Number(res.subtotal_bdt) || 0,
        totalBdt: Number(res.total_bdt) || 0,
      };
    } catch {
      return null;
    }
  }

  static async addToCart(courseIds: (string | number)[]): Promise<{
    items: {
      id: string;
      title: string;
      slug: string;
      priceBdt: number;
      originalPriceBdt: number;
      thumbnail: string;
      quantity: number;
    }[];
    subtotalBdt: number;
    totalBdt: number;
  } | null> {
    try {
      const res = await HttpClient.post<any>(
        Endpoints.COMPANION.CART_ADD,
        {
          course_ids: courseIds.map((id) => Number(id) || id),
        },
        { retries: 1 }
      );
      if (!res || !Array.isArray(res.items)) return null;
      return {
        items: res.items.map((item: any) => ({
          id: String(item.id),
          title: String(item.title || ''),
          slug: String(item.slug || ''),
          priceBdt: Number(item.price_bdt) || 0,
          originalPriceBdt: Number(item.original_price_bdt) || Number(item.price_bdt) || 0,
          thumbnail: String(item.thumbnail || ''),
          quantity: 1,
        })),
        subtotalBdt: Number(res.subtotal_bdt) || 0,
        totalBdt: Number(res.total_bdt) || 0,
      };
    } catch {
      return null;
    }
  }

  static async removeFromCart(params: { courseId?: string | number; clear?: boolean }): Promise<{
    items: {
      id: string;
      title: string;
      slug: string;
      priceBdt: number;
      originalPriceBdt: number;
      thumbnail: string;
      quantity: number;
    }[];
    subtotalBdt: number;
    totalBdt: number;
  } | null> {
    try {
      const res = await HttpClient.post<any>(
        Endpoints.COMPANION.CART_REMOVE,
        params.clear ? { clear: true } : { course_id: Number(params.courseId) || params.courseId },
        { retries: 1 }
      );
      if (!res || !Array.isArray(res.items)) return null;
      return {
        items: res.items.map((item: any) => ({
          id: String(item.id),
          title: String(item.title || ''),
          slug: String(item.slug || ''),
          priceBdt: Number(item.price_bdt) || 0,
          originalPriceBdt: Number(item.original_price_bdt) || Number(item.price_bdt) || 0,
          thumbnail: String(item.thumbnail || ''),
          quantity: 1,
        })),
        subtotalBdt: Number(res.subtotal_bdt) || 0,
        totalBdt: Number(res.total_bdt) || 0,
      };
    } catch {
      return null;
    }
  }

  static async validateCoupon(params: {
    couponCode: string;
    courseIds: (string | number)[];
  }): Promise<{
    valid: boolean;
    code?: string;
    discountBdt?: number;
    subtotalBdt?: number;
    totalBdt?: number;
    message?: string;
  }> {
    try {
      const res = await HttpClient.post<any>(
        Endpoints.COMPANION.CART_APPLY_COUPON,
        {
          coupon_code: params.couponCode.trim(),
          course_ids: params.courseIds.map((id) => Number(id) || id),
        },
        { retries: 0 }
      );
      if (res?.valid) {
        return {
          valid: true,
          code: String(res.code || params.couponCode.trim()),
          discountBdt: Number(res.discount_bdt) || 0,
          subtotalBdt: Number(res.subtotal_bdt) || 0,
          totalBdt: Number(res.total_bdt) || 0,
          message: typeof res.message === 'string' ? res.message : undefined,
        };
      }
      return {
        valid: false,
        message: typeof res?.message === 'string' ? res.message : 'Invalid coupon code.',
      };
    } catch (err: any) {
      return {
        valid: false,
        message: err?.message || 'Could not validate coupon code.',
      };
    }
  }

  private static normalizeWatchPositions(raw: any): Record<string, Record<string, number>> {
    const out: Record<string, Record<string, number>> = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return out;
    }
    for (const [cid, lessons] of Object.entries(raw)) {
      if (!lessons || typeof lessons !== 'object' || Array.isArray(lessons)) continue;
      const lessonMap: Record<string, number> = {};
      for (const [lid, sec] of Object.entries(lessons as Record<string, unknown>)) {
        const parsed = Number(sec);
        if (Number.isFinite(parsed) && parsed >= 0) {
          lessonMap[String(lid)] = Math.min(86400, Math.floor(parsed));
        }
      }
      if (Object.keys(lessonMap).length > 0) {
        out[String(cid)] = lessonMap;
      }
    }
    return out;
  }

  private static normalizeGamificationSnapshot(raw: any): ServerGamificationSnapshot | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null;
    }
    const dailyHistory: Record<string, number> = {};
    if (raw.dailyHistory && typeof raw.dailyHistory === 'object') {
      for (const [day, mins] of Object.entries(raw.dailyHistory)) {
        const n = Number(mins);
        if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(n)) {
          dailyHistory[day] = Math.max(0, Math.floor(n));
        }
      }
    }

    const unlockedBadges = Array.isArray(raw.unlockedBadges)
      ? raw.unlockedBadges
          .filter((b: any) => b && typeof b.id === 'string' && b.id.trim().length > 0)
          .map((b: any) => ({
            id: String(b.id).trim(),
            unlockedAt: String(b.unlockedAt || ''),
          }))
      : [];

    return {
      streakDays: Math.max(0, Math.floor(Number(raw.streakDays) || 0)),
      lastActiveDate: String(raw.lastActiveDate || ''),
      dailyMinutesSpent: Math.max(0, Math.floor(Number(raw.dailyMinutesSpent) || 0)),
      dailyGoalMinutes: Math.max(5, Math.min(240, Math.floor(Number(raw.dailyGoalMinutes) || 15))),
      totalStudyMinutes: Math.max(0, Math.floor(Number(raw.totalStudyMinutes) || 0)),
      dailyHistory,
      xp: Math.max(0, Math.floor(Number(raw.xp) || 0)),
      streakFreezes: Math.max(0, Math.min(10, Math.floor(Number(raw.streakFreezes) || 0))),
      streakFreezeUsedToday: Boolean(raw.streakFreezeUsedToday),
      preferredStudyHour: Math.max(
        0,
        Math.min(
          23,
          Math.floor(raw.preferredStudyHour !== undefined ? Number(raw.preferredStudyHour) : 20)
        )
      ),
      unlockedBadges,
      updatedAt: Math.max(0, Math.floor(Number(raw.updatedAt) || 0)),
    };
  }

  /**
   * Queries authoritative enrollments, completed lessons, reviewed courses, server-issued certificates,
   * video resume timestamps, and synced study engagement. Coalesces concurrent mount requests.
   * Returns null only if unauthenticated or the server lacks /learning-state.
   */
  static async fetchLearningState(): Promise<ServerLearningState | null> {
    if (this.inFlightLearningStatePromise) {
      return this.inFlightLearningStatePromise;
    }

    this.inFlightLearningStatePromise = this.fetchLearningStateOnce();
    try {
      return await this.inFlightLearningStatePromise;
    } finally {
      this.inFlightLearningStatePromise = null;
    }
  }

  private static async fetchLearningStateOnce(): Promise<ServerLearningState | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      return null;
    }

    try {
      const res = await HttpClient.get<{
        status?: string;
        enrolled_course_ids?: (number | string)[];
        reviewed_course_ids?: (number | string)[];
        progress?: Record<string, any>;
        certificates?: any[];
        watch_positions?: Record<string, Record<string, number>>;
        gamification?: any;
      }>(
        Endpoints.COMPANION.LEARNING_STATE,
        { _t: Date.now() },
        {
          retries: 1,
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        }
      );

      if (!res || res.status !== 'success') {
        return null;
      }

      const enrolledCourseIds = Array.isArray(res.enrolled_course_ids)
        ? Array.from(new Set(res.enrolled_course_ids.map((id) => String(id)).filter(Boolean)))
        : [];
      const reviewedCourseIds = Array.isArray(res.reviewed_course_ids)
        ? Array.from(new Set(res.reviewed_course_ids.map((id) => String(id)).filter(Boolean)))
        : [];

      const progress: Record<string, UserProgress> = {};
      if (res.progress && typeof res.progress === 'object') {
        for (const [cid, rawProg] of Object.entries(res.progress)) {
          if (!rawProg || typeof rawProg !== 'object') continue;
          progress[String(cid)] = {
            courseId: String(rawProg.courseId ?? cid),
            enrolledDate: String(rawProg.enrolledDate || new Date().toISOString().split('T')[0]),
            completedLessonIds: Array.isArray(rawProg.completedLessonIds)
              ? rawProg.completedLessonIds.map((lid: any) => String(lid))
              : [],
            lastAccessedLessonId: rawProg.lastAccessedLessonId
              ? String(rawProg.lastAccessedLessonId)
              : undefined,
            isCompleted: Boolean(rawProg.isCompleted),
            hasReviewed: Boolean(rawProg.hasReviewed),
            completedDate: rawProg.completedDate ? String(rawProg.completedDate) : undefined,
            certificateId: rawProg.certificateId ? String(rawProg.certificateId) : undefined,
            status: rawProg.status,
            grade: rawProg.grade,
          };
        }
      }

      const certificates: Certificate[] = Array.isArray(res.certificates)
        ? res.certificates
            .filter((c) => c && c.courseId && c.credentialId)
            .map((c) => ({
              id: String(c.id || `cert-${c.courseId}`),
              courseId: String(c.courseId),
              courseTitle: String(c.courseTitle || `Course #${c.courseId}`),
              studentName: String(c.studentName || 'Executive Graduate'),
              issueDate: String(c.issueDate || ''),
              credentialId: String(c.credentialId),
              instructorName: String(c.instructorName || 'Thriving Skills Instructor'),
              verificationUrl: String(c.verificationUrl || ''),
              serverVerified: Boolean(c.serverVerified ?? true),
            }))
        : [];

      return {
        enrolledCourseIds,
        reviewedCourseIds,
        progress,
        certificates,
        watchPositions: this.normalizeWatchPositions(res.watch_positions),
        gamification: this.normalizeGamificationSnapshot(res.gamification),
      };
    } catch (err: any) {
      if (Env.DEBUG_API) {
        console.warn('[CompanionService] Learning state sync unavailable:', err);
      }
      return null;
    }
  }

  /**
   * Submits a B2B corporate training proposal request to WordPress and returns a tracked reference ID.
   */
  static async submitCorporateInquiry(
    payload: CorporateInquiryPayload
  ): Promise<CorporateInquiryReceipt> {
    const res = await HttpClient.post<{
      status?: string;
      reference_id?: string;
      inquiry_status?: string;
      submitted_at?: string;
    }>(
      Endpoints.COMPANION.CORPORATE_INQUIRY,
      {
        service_type: payload.serviceType.trim(),
        company_name: payload.companyName.trim(),
        contact_name: payload.contactName.trim(),
        work_email: payload.workEmail.trim(),
        phone: (payload.phone || '').trim(),
        team_size: (payload.teamSize || '20-50').trim(),
        notes: (payload.notes || '').trim(),
      },
      { retries: 0 }
    );

    if (!res || res.status !== 'success' || !res.reference_id) {
      throw new ApiError(
        'Could not confirm enterprise inquiry receipt from server.',
        500,
        'INQUIRY_UNCONFIRMED'
      );
    }

    return {
      referenceId: String(res.reference_id),
      status: String(res.inquiry_status || 'new'),
      submittedAt: String(res.submitted_at || new Date().toISOString()),
    };
  }

  /**
   * Fetches support tickets submitted by the authenticated learner.
   */
  static async getSupportTickets(): Promise<SupportTicketRecord[] | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      return null;
    }

    try {
      const res = await HttpClient.get<{ status?: string; tickets?: any[] }>(
        Endpoints.COMPANION.SUPPORT_TICKETS,
        { _t: Date.now() },
        { retries: 1 }
      );
      if (!res || !Array.isArray(res.tickets)) {
        return [];
      }
      return res.tickets.map((t) => ({
        ticketId: String(t.ticket_id || ''),
        topic: String(t.topic || 'general'),
        subject: String(t.subject || ''),
        message: String(t.message || ''),
        courseId: t.course_id ? String(t.course_id) : null,
        contactEmail: t.contact_email ? String(t.contact_email) : '',
        status:
          t.status === 'in_progress' || t.status === 'resolved' || t.status === 'open'
            ? t.status
            : 'open',
        adminReply: String(t.admin_reply || ''),
        createdAt: String(t.created_at || ''),
        updatedAt: String(t.updated_at || ''),
      }));
    } catch (err: any) {
      if (err?.status === 404 || err?.code === 'rest_no_route') {
        return null;
      }
      throw err;
    }
  }

  /**
   * Creates a tracked support ticket in WordPress for the signed-in learner.
   */
  static async createSupportTicket(
    payload: CreateSupportTicketPayload
  ): Promise<SupportTicketRecord | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      throw new ApiError(
        'Please sign in to submit a tracked support ticket.',
        401,
        'UNAUTHENTICATED'
      );
    }

    try {
      const res = await HttpClient.post<{ status?: string; ticket?: any }>(
        Endpoints.COMPANION.SUPPORT_TICKETS,
        {
          topic: payload.topic,
          subject: payload.subject.trim(),
          message: payload.message.trim(),
          ...(payload.courseId ? { course_id: payload.courseId } : {}),
          ...(payload.contactEmail ? { contact_email: payload.contactEmail.trim() } : {}),
        },
        { retries: 0 }
      );
      const t = res?.ticket;
      if (!t || !t.ticket_id) {
        return null;
      }
      return {
        ticketId: String(t.ticket_id),
        topic: String(t.topic || payload.topic),
        subject: String(t.subject || payload.subject.trim()),
        message: String(t.message || payload.message.trim()),
        courseId: t.course_id ? String(t.course_id) : null,
        contactEmail: t.contact_email ? String(t.contact_email) : '',
        status:
          t.status === 'in_progress' || t.status === 'resolved' || t.status === 'open'
            ? t.status
            : 'open',
        adminReply: String(t.admin_reply || ''),
        createdAt: String(t.created_at || ''),
        updatedAt: String(t.updated_at || ''),
      };
    } catch (err: any) {
      if (err?.status === 404 || err?.code === 'rest_no_route') {
        return null;
      }
      throw err;
    }
  }

  /**
   * Persists debounced lesson watch positions and study streaks/XP for cross-device continuity.
   */
  static async syncEngagementState(payload: {
    watchPositions?: Record<string, Record<string, number>>;
    watchedSeconds?: Record<string, Record<string, number>>;
    gamification?: ServerGamificationSnapshot;
  }): Promise<{
    watchPositions: Record<string, Record<string, number>>;
    gamification: ServerGamificationSnapshot | null;
  } | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      return null;
    }

    try {
      const res = await HttpClient.post<{
        status?: string;
        watch_positions?: Record<string, Record<string, number>>;
        gamification?: any;
      }>(
        Endpoints.COMPANION.ENGAGEMENT_SYNC,
        {
          ...(payload.watchPositions ? { watch_positions: payload.watchPositions } : {}),
          ...(payload.watchedSeconds ? { watched_seconds: payload.watchedSeconds } : {}),
          ...(payload.gamification ? { gamification: payload.gamification } : {}),
        },
        { retries: 0 }
      );
      if (!res || res.status !== 'success') {
        return null;
      }
      return {
        watchPositions: this.normalizeWatchPositions(res.watch_positions),
        gamification: this.normalizeGamificationSnapshot(res.gamification),
      };
    } catch {
      return null;
    }
  }

  /**
   * Submits a course review to the WordPress companion backend and receives an authoritative
   * certificate only after the backend confirms 100% course completion + persisted review.
   * Returns null only when the server lacks the route (404 / rest_no_route).
   */
  static async submitCourseReviewAndCertificate(params: {
    courseId: string | number;
    rating: number;
    content: string;
    title?: string;
    requireCompletion?: boolean;
  }): Promise<ServerReviewSubmitResult | null> {
    const authToken = await HttpClient.getAuthToken();
    if (!authToken) {
      throw new ApiError('Please sign in to submit a course review.', 401, 'UNAUTHENTICATED');
    }

    const cleanContent = params.content.trim();
    const cleanTitle = (params.title || cleanContent.slice(0, 48) || 'Course Review').trim();

    try {
      const res = await HttpClient.post<{
        status?: string;
        course_completed?: boolean;
        has_reviewed?: boolean;
        review?: any;
        certificate?: any;
      }>(
        Endpoints.COMPANION.COURSE_REVIEW_AND_CERT(params.courseId),
        {
          rate: Math.max(1, Math.min(5, Math.round(params.rating))),
          title: cleanTitle,
          content: cleanContent,
          require_completion: params.requireCompletion !== false,
        },
        { retries: 0 }
      );

      const rawRev = res?.review;
      const review: Review | null = rawRev
        ? {
            id: String(rawRev.id || `rev-${Date.now()}`),
            userName: String(rawRev.user_name || 'Learner'),
            userAvatar: '',
            rating: Math.max(1, Math.min(5, Number(rawRev.rating ?? params.rating) || 5)),
            date: String(rawRev.date || new Date().toISOString().split('T')[0]),
            comment: String(rawRev.comment || cleanContent),
          }
        : null;

      const rawCert = res?.certificate;
      const certificate: Certificate | null =
        rawCert && rawCert.credentialId
          ? {
              id: String(rawCert.id || `cert-${params.courseId}`),
              courseId: String(rawCert.courseId || params.courseId),
              courseTitle: String(rawCert.courseTitle || ''),
              studentName: String(rawCert.studentName || 'Executive Graduate'),
              issueDate: String(rawCert.issueDate || ''),
              credentialId: String(rawCert.credentialId),
              instructorName: String(rawCert.instructorName || 'Thriving Skills Instructor'),
              verificationUrl: String(rawCert.verificationUrl || ''),
              serverVerified: Boolean(rawCert.serverVerified ?? true),
            }
          : null;

      return {
        courseCompleted: Boolean(res?.course_completed),
        hasReviewed: Boolean(res?.has_reviewed ?? true),
        review,
        certificate,
      };
    } catch (err: any) {
      if (err?.status === 404 || err?.code === 'rest_no_route') {
        return null;
      }
      throw err;
    }
  }
}
