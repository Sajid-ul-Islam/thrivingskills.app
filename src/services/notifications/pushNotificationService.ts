import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { CompanionService } from '../api/companionService';
import { parseAppDeepLink } from '../../navigation/deepLinking';
import { RootTab } from '../../types';

export interface NormalizedNotificationTarget {
  screen:
    | 'CourseDetail'
    | 'LessonPlayer'
    | 'YouTubeVideos'
    | 'Home'
    | 'Courses'
    | 'MyLearning'
    | 'Workshops'
    | 'Profile';
  courseId?: string;
  lessonId?: string;
  tab?: RootTab;
  externalUrl?: string;
  rawScreen?: string;
}

function normalizeStringId(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return String(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0 && trimmed !== 'undefined' && trimmed !== 'null') {
      return trimmed;
    }
  }
  return undefined;
}

/**
 * Unifies notification tap payloads across TS Mobile Bridge (`course_id`, `screen`, `url`),
 * local Expo scheduler (`courseId`, `lessonId`, `actionRoute`), and deep-link URLs (`postUrl`).
 */
export function normalizeNotificationPayload(
  rawData: Record<string, any> | null | undefined
): NormalizedNotificationTarget | null {
  if (!rawData || typeof rawData !== 'object') return null;

  let courseId = normalizeStringId(
    rawData.courseId ?? rawData.course_id ?? rawData.actionRoute?.courseId
  );
  let lessonId = normalizeStringId(rawData.lessonId ?? rawData.lesson_id);

  const rawUrl = normalizeStringId(rawData.postUrl ?? rawData.post_url ?? rawData.url);
  if (rawUrl) {
    const parsedLink = parseAppDeepLink(rawUrl);
    if (parsedLink?.type === 'lesson') {
      courseId = courseId || parsedLink.courseId;
      lessonId = lessonId || parsedLink.lessonId;
    } else if (parsedLink?.type === 'course') {
      courseId = courseId || parsedLink.courseId;
    } else if (parsedLink?.type === 'youtube') {
      return { screen: 'YouTubeVideos', rawScreen: String(rawData.screen || '') };
    } else if (parsedLink?.type === 'tab') {
      return {
        screen: parsedLink.tab,
        tab: parsedLink.tab,
        courseId,
        rawScreen: String(rawData.screen || ''),
      };
    } else if (/^\d+$/.test(rawUrl) && !courseId) {
      // Admin Push Broadcast Target Course/Post ID field populates both `course_id` and `url`.
      courseId = rawUrl;
    }
  }

  const rawScreen = String(
    rawData.screen ?? rawData.route ?? rawData.tab ?? rawData.actionRoute?.tab ?? ''
  ).trim();
  const screenKey = rawScreen.toLowerCase();

  if (courseId && lessonId) {
    return { screen: 'LessonPlayer', courseId, lessonId, rawScreen };
  }

  if (screenKey === 'lesson' || screenKey === 'lessonplayer' || screenKey === 'lesson_player') {
    if (courseId && lessonId) {
      return { screen: 'LessonPlayer', courseId, lessonId, rawScreen };
    }
    if (courseId) {
      return { screen: 'CourseDetail', courseId, rawScreen };
    }
  }

  if (screenKey === 'youtube' || screenKey === 'youtubevideos' || screenKey === 'videos') {
    return { screen: 'YouTubeVideos', rawScreen };
  }

  if (
    screenKey === 'mylearning' ||
    screenKey === 'my-learning' ||
    screenKey === 'my_learning' ||
    screenKey === 'mycourses' ||
    screenKey === 'my_courses' ||
    screenKey === 'certificates'
  ) {
    return courseId
      ? { screen: 'CourseDetail', courseId, tab: 'MyLearning', rawScreen }
      : { screen: 'MyLearning', tab: 'MyLearning', rawScreen };
  }

  if (
    screenKey === 'workshops' ||
    screenKey === 'workshop' ||
    screenKey === 'masterclass' ||
    screenKey === 'masterclasses' ||
    screenKey === 'live' ||
    screenKey === 'liveclass' ||
    screenKey === 'live_class'
  ) {
    return { screen: 'Workshops', tab: 'Workshops', rawScreen };
  }

  if (screenKey === 'profile' || screenKey === 'account') {
    return { screen: 'Profile', tab: 'Profile', rawScreen };
  }

  if (screenKey === 'course' || screenKey === 'coursedetail' || screenKey === 'course_detail') {
    if (courseId) {
      return { screen: 'CourseDetail', courseId, rawScreen };
    }
    return { screen: 'Courses', tab: 'Courses', rawScreen };
  }

  if (
    screenKey === 'courses' ||
    screenKey === 'catalog' ||
    screenKey === 'explore' ||
    screenKey === 'offers'
  ) {
    return courseId
      ? { screen: 'CourseDetail', courseId, tab: 'Courses', rawScreen }
      : { screen: 'Courses', tab: 'Courses', rawScreen };
  }

  if (courseId) {
    return { screen: 'CourseDetail', courseId, rawScreen };
  }

  if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
    return { screen: 'Home', externalUrl: rawUrl, rawScreen };
  }

  if (screenKey === 'home') {
    return { screen: 'Home', tab: 'Home', rawScreen };
  }

  return null;
}

export interface NotificationSettings {
  streakReminders: boolean;
  liveClassAlerts: boolean;
  courseUpdates: boolean;
  promotionalOffers: boolean;
  recommendations: boolean;
  reminderHour: number; // 0-23 (default: 20 -> 8:00 PM)
}

export type InAppNotificationType =
  | 'assignment'
  | 'workshop'
  | 'certificate'
  | 'system'
  | 'ai'
  | 'course'
  | 'offer'
  | 'recommendation'
  | 'update'
  | 'streak_nudge'
  | 'cert_ready';

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  type: InAppNotificationType;
  data?: Record<string, any>;
  timestamp: number;
  read: boolean;
  actionCategory?: string;
}

export const ANDROID_NOTIFICATION_CHANNELS = {
  OFFERS: {
    id: 'thrivingskill_offers',
    name: 'Discounts & Promotional Offers',
    importance: 4, // High
    vibration: true,
    sound: true,
  },
  COURSES: {
    id: 'thrivingskill_courses',
    name: 'New Courses Published',
    importance: 4,
    vibration: true,
    sound: true,
  },
  RECOMMENDATIONS: {
    id: 'thrivingskill_recommendations',
    name: 'Automated Recommendations',
    importance: 3, // Default
    vibration: false,
    sound: true,
  },
  UPDATES: {
    id: 'thrivingskill_updates',
    name: 'Platform Updates & Articles',
    importance: 3,
    vibration: false,
    sound: true,
  },
} as const;

export const IOS_NOTIFICATION_CATEGORIES = {
  RECOMMENDATION: {
    identifier: 'TS_RECOMMENDATION_ACTION_CATEGORY',
    actions: [
      { identifier: 'VIEW_COURSE', title: 'View Course', options: { foreground: true } },
      { identifier: 'BOOKMARK', title: 'Save for Later', options: { foreground: false } },
      { identifier: 'DISMISS', title: 'Dismiss', options: { destructive: true } },
    ],
  },
  OFFER: {
    identifier: 'TS_OFFER_ACTION_CATEGORY',
    actions: [
      { identifier: 'CLAIM_OFFER', title: 'Claim Offer', options: { foreground: true } },
      { identifier: 'BOOKMARK', title: 'Bookmark', options: { foreground: false } },
      { identifier: 'DISMISS', title: 'Dismiss', options: { destructive: true } },
    ],
  },
  COURSE: {
    identifier: 'TS_COURSE_ACTION_CATEGORY',
    actions: [
      { identifier: 'EXPLORE_COURSE', title: 'Explore', options: { foreground: true } },
      { identifier: 'BOOKMARK', title: 'Save', options: { foreground: false } },
      { identifier: 'DISMISS', title: 'Dismiss', options: { destructive: true } },
    ],
  },
} as const;

// Configure global notification handler: ensures notifications pop down from the status bar
// as heads-up alerts and remain in the pull-down notification shade even when app is foregrounded
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {}

const STORAGE_KEY_TOKEN = '@thrivingskill_push_token';
const STORAGE_KEY_LAST_REGISTERED_TOKEN = '@thrivingskill_last_registered_push_token';
const STORAGE_KEY_STREAK_SCHEDULE = '@thrivingskill_streak_schedule_meta';
const STORAGE_KEY_SETTINGS = '@thrivingskill_notification_settings';
const STORAGE_KEY_INBOX = '@thrivingskill_notifications_inbox';
const EXPO_PUSH_TOKEN_REGEX = /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,128}\]$/;

const DEFAULT_SETTINGS: NotificationSettings = {
  streakReminders: true,
  liveClassAlerts: true,
  courseUpdates: true,
  promotionalOffers: true,
  recommendations: true,
  reminderHour: 20,
};

export class PushNotificationService {
  private static cachedToken: string | null = null;
  private static listeners = new Set<(notif: InAppNotification) => void>();
  private static channelsInitialized = false;

  /**
   * Subscribe to live in-app notifications (e.g. for Action Notification Panel)
   */
  static subscribe(listener: (notif: InAppNotification) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notifySubscribers(notif: InAppNotification): void {
    this.listeners.forEach((fn) => {
      try {
        fn(notif);
      } catch {}
    });
  }

  /**
   * Checks current notification permission status without triggering any OS prompt.
   */
  static async getPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'granted') return 'granted';
          if (Notification.permission === 'denied') return 'denied';
        }
        return 'undetermined';
      }
      const { status } = await Notifications.getPermissionsAsync();
      if (status === 'granted') return 'granted';
      if (status === 'denied') return 'denied';
      return 'undetermined';
    } catch {
      return 'undetermined';
    }
  }

  /**
   * Returns whether a token matches the Expo Push Token format.
   */
  static isValidExpoPushToken(token?: string | null): token is string {
    return typeof token === 'string' && EXPO_PUSH_TOKEN_REGEX.test(token.trim());
  }

  /**
   * Synchronizes Android channels & push token ONLY if the learner has already granted permission.
   * Safe to call on app launch or login without triggering an OS permission dialog.
   */
  static async syncGrantedPushRegistration(userId?: string): Promise<string | null> {
    return this.registerForPushNotifications({ requestPermission: false, userId });
  }

  /**
   * Explicitly requests OS push notification permission (from a user action) and registers the token.
   */
  static async requestPermissionAndRegister(userId?: string): Promise<{
    granted: boolean;
    token: string | null;
  }> {
    const token = await this.registerForPushNotifications({ requestPermission: true, userId });
    const status = await this.getPermissionStatus();
    return { granted: status === 'granted', token };
  }

  /**
   * Registers the device for push notifications and sets up Android notification channels.
   * Always re-fetches the Expo push token when permission is granted (never fabricates fake tokens)
   * and re-registers with the server whenever the token changes.
   * Only prompts for OS permission when `options.requestPermission` is explicitly `true`.
   */
  static async registerForPushNotifications(options?: {
    requestPermission?: boolean;
    userId?: string;
  }): Promise<string | null> {
    const shouldRequest = options?.requestPermission === true;

    try {
      // Purge any legacy fake ts_push_* token stored by older releases
      const stored = await AsyncStorage.getItem(STORAGE_KEY_TOKEN);
      if (stored && !this.isValidExpoPushToken(stored)) {
        await AsyncStorage.removeItem(STORAGE_KEY_TOKEN);
        if (this.cachedToken && !this.isValidExpoPushToken(this.cachedToken)) {
          this.cachedToken = null;
        }
      }

      // Check (and optionally request) native system notification permissions (Android 13+ & iOS)
      let isPermissionGranted = false;
      if (Platform.OS !== 'web') {
        try {
          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;
          if (existingStatus !== 'granted' && shouldRequest) {
            const requested = await Notifications.requestPermissionsAsync();
            finalStatus = requested.status;
          }
          isPermissionGranted = finalStatus === 'granted';
        } catch {}
      }

      // Initialize Android Notification Channels (Enables status bar pull-down shade & heads-up drop-down)
      if (Platform.OS === 'android' && !this.channelsInitialized) {
        try {
          await Notifications.setNotificationChannelAsync(ANDROID_NOTIFICATION_CHANNELS.OFFERS.id, {
            name: ANDROID_NOTIFICATION_CHANNELS.OFFERS.name,
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#E34234',
            sound: 'default',
            showBadge: true,
            enableLights: true,
            enableVibrate: true,
          });

          await Notifications.setNotificationChannelAsync(
            ANDROID_NOTIFICATION_CHANNELS.COURSES.id,
            {
              name: ANDROID_NOTIFICATION_CHANNELS.COURSES.name,
              importance: Notifications.AndroidImportance.HIGH,
              vibrationPattern: [0, 200, 200, 200],
              lightColor: '#102F53',
              sound: 'default',
              showBadge: true,
              enableLights: true,
              enableVibrate: true,
            }
          );

          await Notifications.setNotificationChannelAsync(
            ANDROID_NOTIFICATION_CHANNELS.RECOMMENDATIONS.id,
            {
              name: ANDROID_NOTIFICATION_CHANNELS.RECOMMENDATIONS.name,
              importance: Notifications.AndroidImportance.HIGH,
              sound: 'default',
              showBadge: true,
            }
          );

          await Notifications.setNotificationChannelAsync(
            ANDROID_NOTIFICATION_CHANNELS.UPDATES.id,
            {
              name: ANDROID_NOTIFICATION_CHANNELS.UPDATES.name,
              importance: Notifications.AndroidImportance.DEFAULT,
              showBadge: true,
            }
          );

          this.channelsInitialized = true;
        } catch {}
      }

      // Web Notification permission (only prompt when explicitly requested)
      if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
        try {
          if (Notification.permission === 'default' && shouldRequest) {
            await Notification.requestPermission();
          }
          isPermissionGranted = Notification.permission === 'granted';
        } catch {}
      }

      if (!isPermissionGranted) {
        return null;
      }

      // Always re-fetch live Expo Push Token on each launch when permission is granted;
      // never synthesize or persist fake ts_push_* tokens.
      let freshToken: string | null = null;
      try {
        const expoToken = await Notifications.getExpoPushTokenAsync().catch(() => null);
        if (expoToken?.data && this.isValidExpoPushToken(expoToken.data)) {
          freshToken = expoToken.data.trim();
        }
      } catch {}

      if (!freshToken) {
        return null;
      }

      this.cachedToken = freshToken;
      await AsyncStorage.setItem(STORAGE_KEY_TOKEN, freshToken);

      const registrationKey = `${options?.userId || 'anon'}:${freshToken}`;
      const lastRegisteredKey = await AsyncStorage.getItem(STORAGE_KEY_LAST_REGISTERED_TOKEN);

      if (lastRegisteredKey !== registrationKey) {
        const platform =
          Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
        const registered = await CompanionService.registerPushToken(freshToken, platform).catch(
          () => false
        );
        if (registered) {
          await AsyncStorage.setItem(STORAGE_KEY_LAST_REGISTERED_TOKEN, registrationKey);
        }
      }

      return freshToken;
    } catch {
      return null;
    }
  }

  /**
   * Retrieves active notification preferences
   */
  static async getSettings(): Promise<NotificationSettings> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_SETTINGS);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {}
    return DEFAULT_SETTINGS;
  }

  /**
   * Updates notification preferences and keeps the scheduled daily streak reminder in sync.
   */
  static async saveSettings(settings: Partial<NotificationSettings>): Promise<void> {
    try {
      const current = await this.getSettings();
      const merged = { ...current, ...settings };
      await AsyncStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(merged));
      if ('streakReminders' in settings || 'reminderHour' in settings) {
        await this.scheduleDailyStreakNudge().catch(() => {});
      }
    } catch {}
  }

  /**
   * Dispatches a notification to:
   * 1. The phone's native Android/iOS status bar notification panel (pull down drawer)
   * 2. In-app student notifications inbox (AsyncStorage)
   * 3. Web Notification API (in browser)
   * 4. In-app action notification subscribers
   */
  static async dispatchNotification(
    title: string,
    body: string,
    type: InAppNotificationType = 'system',
    data?: Record<string, any>,
    actionCategory?: string
  ): Promise<InAppNotification> {
    const notification: InAppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title,
      body,
      type,
      data,
      timestamp: Date.now(),
      read: false,
      actionCategory,
    };

    // 1. Store in persistent in-app inbox
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_INBOX);
      const list: InAppNotification[] = raw ? JSON.parse(raw) : [];
      list.unshift(notification);
      await AsyncStorage.setItem(STORAGE_KEY_INBOX, JSON.stringify(list.slice(0, 40)));
    } catch {}

    // 2. Deliver to phone's native notification shade ONLY when permission was already granted
    if (Platform.OS !== 'web') {
      try {
        const perm = await this.getPermissionStatus();
        if (perm === 'granted') {
          const channelId =
            data?.channelId ||
            (type === 'offer'
              ? ANDROID_NOTIFICATION_CHANNELS.OFFERS.id
              : type === 'course'
                ? ANDROID_NOTIFICATION_CHANNELS.COURSES.id
                : type === 'recommendation'
                  ? ANDROID_NOTIFICATION_CHANNELS.RECOMMENDATIONS.id
                  : ANDROID_NOTIFICATION_CHANNELS.UPDATES.id);

          await Notifications.scheduleNotificationAsync({
            content: {
              title,
              body,
              data: { ...data, type, notificationId: notification.id },
              sound: true,
              badge: 1,
              // @ts-ignore Android channel config
              channelId,
            },
            trigger: null, // null delivers immediately into status bar tray
          });
        }
      } catch {
        // Gracefully catch if native module is unavailable
      }
    }

    // 3. Dispatch to Web Notifications API if in browser
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (Notification.permission === 'granted') {
          new Notification(title, {
            body,
            icon: data?.thumbnail || '/favicon.png',
            tag: notification.id,
          });
        }
      } catch {}
    }

    // 4. Broadcast to in-app subscribers (Action Notification Panel, Badges)
    this.notifySubscribers(notification);
    return notification;
  }

  private static handledResponseKeys = new Set<string>();

  /**
   * Subscribes to user taps on native notifications for BOTH:
   * - cold start (`Notifications.getLastNotificationResponseAsync`)
   * - warm/background start (`Notifications.addNotificationResponseReceivedListener`)
   */
  static addNativeNotificationResponseListener(
    listener: (data: Record<string, any>) => void
  ): () => void {
    let active = true;

    const dispatchResponse = (response: Notifications.NotificationResponse | null | undefined) => {
      if (!active || !response) return;
      const rawData = response.notification?.request?.content?.data;
      if (!rawData || typeof rawData !== 'object') return;

      const dedupeKey =
        response.notification?.request?.identifier ||
        `${response.actionIdentifier || 'tap'}:${JSON.stringify(rawData)}`;
      if (this.handledResponseKeys.has(dedupeKey)) return;
      this.handledResponseKeys.add(dedupeKey);

      const normalized = normalizeNotificationPayload(rawData);
      const enrichedData: Record<string, any> = {
        ...rawData,
        ...(normalized?.courseId
          ? { courseId: normalized.courseId, course_id: normalized.courseId }
          : {}),
        ...(normalized?.lessonId
          ? { lessonId: normalized.lessonId, lesson_id: normalized.lessonId }
          : {}),
        ...(normalized?.tab ? { tab: normalized.tab } : {}),
        ...(normalized?.screen ? { normalizedScreen: normalized.screen } : {}),
        ...(normalized?.externalUrl ? { postUrl: normalized.externalUrl } : {}),
      };
      listener(enrichedData);
    };

    try {
      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        dispatchResponse(response);
      });

      if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
        Notifications.getLastNotificationResponseAsync()
          .then((response) => {
            dispatchResponse(response);
          })
          .catch(() => {});
      }

      return () => {
        active = false;
        subscription.remove();
      };
    } catch {
      return () => {
        active = false;
      };
    }
  }

  /**
   * Dispatches a notification for newly published courses on https://thrivingskill.com
   */
  static async notifyNewCourse(
    course: { id: string; title: string; priceBdt?: number; thumbnail?: string },
    isBangla: boolean = false
  ): Promise<InAppNotification | null> {
    const settings = await this.getSettings();
    if (!settings.courseUpdates) return null;

    const priceText = course.priceBdt ? ` (৳${course.priceBdt})` : '';
    const title = isBangla ? 'নতুন কোর্স প্রকাশিত হয়েছে!' : 'New Course Published!';
    const body = isBangla
      ? `"${course.title}" কোর্সটি এখন উপলব্ধ${priceText}। পেশাগত দক্ষতায় এক ধাপ এগিয়ে যান!`
      : `"${course.title}" is now available${priceText}. Enroll now to level up your career!`;

    return this.dispatchNotification(
      title,
      body,
      'course',
      {
        courseId: course.id,
        courseName: course.title,
        priceBdt: course.priceBdt,
        thumbnail: course.thumbnail,
        channelId: ANDROID_NOTIFICATION_CHANNELS.COURSES.id,
      },
      IOS_NOTIFICATION_CATEGORIES.COURSE.identifier
    );
  }

  /**
   * Dispatches a notification for promotional discount offers & flash sales on the site
   */
  static async notifyCourseOffer(
    course: {
      id: string;
      title: string;
      priceBdt: number;
      originalPriceBdt: number;
      discountPercent: number;
      thumbnail?: string;
    },
    isBangla: boolean = false
  ): Promise<InAppNotification | null> {
    const settings = await this.getSettings();
    if (!settings.promotionalOffers) return null;

    const title = isBangla
      ? `বিশেষ ছাড়: ${course.discountPercent}% ছাড়!`
      : `Special Offer: ${course.discountPercent}% OFF!`;
    const body = isBangla
      ? `"${course.title}" এখন মাত্র ৳${course.priceBdt} (পূর্বে ছিল ৳${course.originalPriceBdt})। অফারটি সীমিত সময়ের জন্য!`
      : `Get "${course.title}" for only ৳${course.priceBdt} (Regular: ৳${course.originalPriceBdt}). Limited time discount!`;

    return this.dispatchNotification(
      title,
      body,
      'offer',
      {
        courseId: course.id,
        courseName: course.title,
        priceBdt: course.priceBdt,
        originalPriceBdt: course.originalPriceBdt,
        discountPercent: course.discountPercent,
        thumbnail: course.thumbnail,
        channelId: ANDROID_NOTIFICATION_CHANNELS.OFFERS.id,
      },
      IOS_NOTIFICATION_CATEGORIES.OFFER.identifier
    );
  }

  /**
   * Dispatches a notification for new platform articles & updates from the site
   */
  static async notifySiteUpdate(
    post: { id: number; title: string; link?: string },
    isBangla: boolean = false
  ): Promise<InAppNotification | null> {
    const settings = await this.getSettings();
    if (!settings.courseUpdates) return null;

    const title = isBangla
      ? 'নতুন আর্টিকেল ও ক্যারিয়ার আপডেট'
      : 'Career Insight & Platform Update';
    const body = isBangla
      ? `"${post.title}" – থ্রাইভিং স্কিলস-এর নতুন ব্লগ পোস্টটি পড়ুন এবং জানুন গুরুত্বপূর্ণ ইনসাইট!`
      : `"${post.title}" – Read the latest expert insights and skills guide on Thriving Skills.`;

    return this.dispatchNotification(title, body, 'update', {
      postId: post.id,
      postTitle: post.title,
      postUrl: post.link,
      channelId: ANDROID_NOTIFICATION_CHANNELS.UPDATES.id,
    });
  }

  /**
   * Dispatches an automated personalized course recommendation
   */
  static async notifyCourseRecommendation(
    course: {
      id: string;
      title: string;
      reason: string;
      thumbnail?: string;
      recommendationId?: string;
      recommendationSource?: string;
    },
    isBangla: boolean = false
  ): Promise<InAppNotification | null> {
    const settings = await this.getSettings();
    if (!settings.recommendations) return null;

    const title = isBangla ? 'আপনার জন্য বিশেষ কোর্স পরামর্শ' : 'Recommended For You';
    const body = isBangla
      ? `${course.reason}: "${course.title}" কোর্সটি দিয়ে আপনার দক্ষতা একধাপ এগিয়ে নিন।`
      : `${course.reason}: Accelerate your learning journey with "${course.title}".`;
    const recommendationId = course.recommendationId || `rec_push_${course.id}_${Date.now()}`;
    const recommendationSource = course.recommendationSource || 'push_notification_sync_v1';

    return this.dispatchNotification(
      title,
      body,
      'recommendation',
      {
        courseId: course.id,
        courseName: course.title,
        recommendationReason: course.reason,
        recommendationId,
        recommendationSource,
        recommendationPosition: 0,
        thumbnail: course.thumbnail,
        channelId: ANDROID_NOTIFICATION_CHANNELS.RECOMMENDATIONS.id,
      },
      IOS_NOTIFICATION_CATEGORIES.RECOMMENDATION.identifier
    );
  }

  private static async cancelScheduledStreakNudges(): Promise<void> {
    try {
      if (typeof Notifications.getAllScheduledNotificationsAsync === 'function') {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        for (const entry of scheduled || []) {
          if (entry?.content?.data?.type === 'streak_nudge' && entry.identifier) {
            await Notifications.cancelScheduledNotificationAsync?.(entry.identifier).catch(
              () => {}
            );
          }
        }
      }
      await AsyncStorage.removeItem(STORAGE_KEY_STREAK_SCHEDULE);
    } catch {}
  }

  /**
   * Schedules (or cancels) the daily study reminder for `settings.reminderHour` using native
   * repeating daily notifications. Never fires an immediate notification on app launch.
   */
  static async scheduleDailyStreakNudge(
    isBangla: boolean = false,
    forceReschedule: boolean = false
  ): Promise<void> {
    const settings = await this.getSettings();
    if (!settings.streakReminders || Platform.OS === 'web') {
      await this.cancelScheduledStreakNudges();
      return;
    }

    const permission = await this.getPermissionStatus();
    if (permission !== 'granted') {
      return;
    }

    const parsedHour = Number(settings.reminderHour);
    const targetHour = Number.isFinite(parsedHour)
      ? Math.max(0, Math.min(23, Math.floor(parsedHour)))
      : DEFAULT_SETTINGS.reminderHour;

    if (!forceReschedule) {
      try {
        const metaRaw = await AsyncStorage.getItem(STORAGE_KEY_STREAK_SCHEDULE);
        if (metaRaw) {
          const meta = JSON.parse(metaRaw);
          if (meta?.hour === targetHour && meta?.isBangla === isBangla && meta?.id) {
            if (typeof Notifications.getAllScheduledNotificationsAsync === 'function') {
              const active = await Notifications.getAllScheduledNotificationsAsync();
              if (Array.isArray(active) && active.some((item) => item.identifier === meta.id)) {
                return;
              }
            }
          }
        }
      } catch {}
    }

    await this.cancelScheduledStreakNudges();

    const triggerType = Notifications.SchedulableTriggerInputTypes?.DAILY ?? ('daily' as any);
    try {
      const scheduledId = await Notifications.scheduleNotificationAsync({
        content: {
          title: isBangla
            ? 'আপনার স্টাডি স্ট্রিক ধরে রাখুন!'
            : 'Keep Your Daily Learning Streak!',
          body: isBangla
            ? 'প্রতিদিন মাত্র ১০ মিনিট শিখে পেশাগত দক্ষতার শীর্ষে থাকুন। আজকের লেকচার শুরু করুন!'
            : 'Dedicate just 10 minutes today to maintain your executive learning streak.',
          data: { type: 'streak_nudge', screen: 'MyLearning' },
          sound: true,
          // @ts-ignore Android channel config
          channelId: ANDROID_NOTIFICATION_CHANNELS.RECOMMENDATIONS.id,
        },
        trigger: {
          type: triggerType,
          hour: targetHour,
          minute: 0,
        } as any,
      });

      await AsyncStorage.setItem(
        STORAGE_KEY_STREAK_SCHEDULE,
        JSON.stringify({ id: scheduledId, hour: targetHour, isBangla })
      );
    } catch {}
  }

  /**
   * Notifies user that their certificate is unlocked
   */
  static async notifyCertificateReady(
    courseTitle: string,
    isBangla: boolean = false
  ): Promise<void> {
    await this.dispatchNotification(
      isBangla ? 'ভেরিফাইড সার্টিফিকেট প্রস্তুত!' : 'Verified Certificate Ready!',
      isBangla
        ? `অভিনন্দন! "${courseTitle}" কোর্সের অফিসিয়াল সার্টিফিকেট এখন লিংকডইনে শেয়ারের জন্য প্রস্তুত।`
        : `Congratulations! Your verified credential for "${courseTitle}" is ready to share on LinkedIn.`,
      'cert_ready',
      { type: 'cert_ready', courseTitle }
    );
  }

  /**
   * Retrieves student in-app notifications
   */
  static async getNotifications(): Promise<InAppNotification[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_INBOX);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  /**
   * Marks all notifications as read
   */
  static async markAllAsRead(): Promise<void> {
    try {
      const list = await this.getNotifications();
      const updated = list.map((item) => ({ ...item, read: true }));
      await AsyncStorage.setItem(STORAGE_KEY_INBOX, JSON.stringify(updated));
    } catch {}
  }

  /**
   * Removes a single notification by id from the persistent inbox (Easy Remover)
   */
  static async removeNotification(id: string): Promise<void> {
    try {
      const list = await this.getNotifications();
      const updated = list.filter((item) => item.id !== id);
      await AsyncStorage.setItem(STORAGE_KEY_INBOX, JSON.stringify(updated));
    } catch {}
  }

  /**
   * Clears all notifications from persistent inbox (Easy Remover)
   */
  static async clearAllNotifications(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY_INBOX);
    } catch {}
  }

  /**
   * Returns unread notifications count
   */
  static async getUnreadCount(): Promise<number> {
    try {
      const list = await this.getNotifications();
      return list.filter((item) => !item.read).length;
    } catch {
      return 0;
    }
  }
}
