import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SubscriptionTier,
  BillingInterval,
  Workspace,
  TeamMember,
  SaaSNotification,
  CopilotMessage,
  SkillAssessmentResult,
  PlanFeature,
} from '../types';
import { PushNotificationService } from '../services/notifications/pushNotificationService';
import {
  SiteSyncNotificationService,
  SiteSyncResult,
} from '../services/notifications/siteSyncNotificationService';
import { HabitNotificationQueue } from '../services/notifications/habitNotificationQueue';
import { useAuth } from './AuthContext';

const SAAS_STORAGE_KEY = '@thriving_skill_saas_state_v1';

export const SAAS_PLAN_FEATURES: PlanFeature[] = [
  {
    id: '1',
    title: 'Full Course Library Access',
    starter: '3 Previews',
    pro: 'Unlimited 24+ Courses',
    enterprise: 'Unlimited + Custom Tracks',
  },
  {
    id: '2',
    title: 'Executive AI Skill Copilot',
    starter: false,
    pro: 'Unlimited Queries',
    enterprise: 'Team Shared + Org Context',
  },
  {
    id: '3',
    title: 'Verifiable Digital Credentials',
    starter: 'Basic Badge',
    pro: 'LinkedIn Verified + QR',
    enterprise: 'Corporate Branded + API',
  },
  {
    id: '4',
    title: 'Live Cohort Masterclasses',
    starter: 'Pay per seat',
    pro: 'Included (Free RSVP)',
    enterprise: 'Dedicated Private Sessions',
  },
  {
    id: '5',
    title: 'Team Admin & Skill Gap Radar',
    starter: false,
    pro: false,
    enterprise: 'Full Analytics Dashboard',
  },
  {
    id: '6',
    title: 'Course Assignment & Deadlines',
    starter: false,
    pro: false,
    enterprise: 'Automated Reminders & Reports',
  },
  { id: '7', title: 'Offline Mobile Downloads', starter: false, pro: true, enterprise: true },
  {
    id: '8',
    title: 'Enterprise SSO & Dedicated SLA',
    starter: false,
    pro: false,
    enterprise: '24/7 Dedicated Support',
  },
];

const INITIAL_WORKSPACES: Workspace[] = [
  {
    id: 'ws-personal',
    name: 'Learner Account',
    type: 'personal',
    role: 'learner',
    companyName: 'Personal Account',
  },
];

const INITIAL_TEAM_MEMBERS: TeamMember[] = [];

const INITIAL_NOTIFICATIONS: SaaSNotification[] = [];

const INITIAL_COPILOT_MESSAGES: CopilotMessage[] = [
  {
    id: 'copilot-init',
    sender: 'assistant',
    text: 'Hello! I am your Executive AI Skill Copilot. I can help you analyze financial models, craft enterprise AI prompts, diagnose organizational skill gaps, or practice high-stakes boardroom negotiations. How can I assist your workflow today?',
    timestamp: 'Just now',
    suggestedActions: [
      'Audit my DCF model assumptions',
      'Generate an RTCC enterprise AI prompt',
      'Explain WACC calculation with case study',
      'Recommend an executive upskilling roadmap',
    ],
  },
];

interface SaaSContextType {
  subscriptionTier: SubscriptionTier;
  billingInterval: BillingInterval;
  activeWorkspace: Workspace;
  workspaces: Workspace[];
  teamMembers: TeamMember[];
  notifications: SaaSNotification[];
  copilotMessages: CopilotMessage[];
  assessmentResult: SkillAssessmentResult | null;
  unreadNotificationsCount: number;
  isSyncingSite: boolean;
  // Actions
  setSubscriptionTier: (tier: SubscriptionTier) => void;
  setBillingInterval: (interval: BillingInterval) => void;
  switchWorkspace: (workspaceId: string) => void;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  removeNotification: (notifId: string) => void;
  clearAllNotifications: () => void;
  addNotification: (notification: SaaSNotification) => void;
  syncSiteNotifications: (force?: boolean) => Promise<SiteSyncResult>;
  clearCopilotHistory: () => void;
  saveAssessmentResult: (result: SkillAssessmentResult) => void;
}

const SaaSContext = createContext<SaaSContextType>({} as SaaSContextType);

export const SaaSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [subscriptionTier, setSubscriptionTierState] = useState<SubscriptionTier>('pro');
  const [billingInterval, setBillingIntervalState] = useState<BillingInterval>('annual');
  const [workspaces] = useState<Workspace[]>(INITIAL_WORKSPACES);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>(INITIAL_WORKSPACES[0]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [notifications, setNotifications] = useState<SaaSNotification[]>(INITIAL_NOTIFICATIONS);
  const [copilotMessages, setCopilotMessages] =
    useState<CopilotMessage[]>(INITIAL_COPILOT_MESSAGES);
  const [assessmentResult, setAssessmentResult] = useState<SkillAssessmentResult | null>(null);

  const storageWriteChainRef = useRef<Promise<void>>(Promise.resolve());

  // Load from AsyncStorage
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(SAAS_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.subscriptionTier) setSubscriptionTierState(parsed.subscriptionTier);
          if (parsed.billingInterval) setBillingIntervalState(parsed.billingInterval);
          if (parsed.teamMembers) setTeamMembers(parsed.teamMembers);
          if (parsed.notifications) setNotifications(parsed.notifications);
          if (parsed.assessmentResult) setAssessmentResult(parsed.assessmentResult);
          if (parsed.activeWorkspaceId) {
            const found = INITIAL_WORKSPACES.find((w) => w.id === parsed.activeWorkspaceId);
            if (found) setActiveWorkspace(found);
          }
        }
      } catch {}
    })();
  }, []);

  const saveToStorage = (updates: Record<string, unknown>) => {
    storageWriteChainRef.current = storageWriteChainRef.current
      .then(async () => {
        const current = await AsyncStorage.getItem(SAAS_STORAGE_KEY);
        const parsed = current ? JSON.parse(current) : {};
        await AsyncStorage.setItem(SAAS_STORAGE_KEY, JSON.stringify({ ...parsed, ...updates }));
      })
      .catch(() => {});
  };

  const setSubscriptionTier = (tier: SubscriptionTier) => {
    setSubscriptionTierState(tier);
    saveToStorage({ subscriptionTier: tier });
  };

  const setBillingInterval = (interval: BillingInterval) => {
    setBillingIntervalState(interval);
    saveToStorage({ billingInterval: interval });
  };

  const switchWorkspace = (workspaceId: string) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target) {
      setActiveWorkspace(target);
      saveToStorage({ activeWorkspaceId: workspaceId });
    }
  };

  const markNotificationRead = (notifId: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n));
      saveToStorage({ notifications: updated });
      return updated;
    });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, isRead: true }));
      saveToStorage({ notifications: updated });
      return updated;
    });
  };

  const removeNotification = (notifId: string) => {
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== notifId);
      saveToStorage({ notifications: updated });
      return updated;
    });
    PushNotificationService.removeNotification(notifId).catch(() => {});
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    saveToStorage({ notifications: [] });
    PushNotificationService.clearAllNotifications().catch(() => {});
  };

  const [isSyncingSite, setIsSyncingSite] = useState(false);

  const addNotification = (notif: SaaSNotification) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === notif.id)) return prev;
      const updated = [notif, ...prev];
      saveToStorage({ notifications: updated.slice(0, 50) });
      return updated.slice(0, 50);
    });
  };

  const syncSiteNotifications = async (force: boolean = false): Promise<SiteSyncResult> => {
    setIsSyncingSite(true);
    try {
      const res = await SiteSyncNotificationService.syncWithLiveSite({ forceRefresh: force });
      return res;
    } finally {
      setIsSyncingSite(false);
    }
  };

  // Connect live PushNotificationService events into SaaS notifications state (only after login)
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsub = PushNotificationService.subscribe((inApp) => {
      const saasNotif: SaaSNotification = {
        id: inApp.id,
        title: inApp.title,
        message: inApp.body,
        type: inApp.type as any,
        timestamp: 'Just now',
        isRead: false,
        actionRoute: inApp.data?.courseId
          ? { tab: 'Courses', courseId: inApp.data.courseId }
          : undefined,
        data: inApp.data,
      };
      actionsRef.current.addNotification(saasNotif);
    });
    return unsub;
  }, [isAuthenticated]);

  // Background sync on app initialization (only after login; delayed 12s for gentle startup)
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      syncSiteNotifications(false).catch(() => {});
    }, 12000);
    return () => clearTimeout(timer);
  }, [isAuthenticated]);

  // Record user habit activity upon mounting (only after login)
  useEffect(() => {
    if (!isAuthenticated) return;
    HabitNotificationQueue.recordUserActivity().catch(() => {});
  }, [isAuthenticated]);

  // Periodic habit-timed queue processor (evaluates every 3 minutes only after login)
  useEffect(() => {
    if (!isAuthenticated) return;
    const queueInterval = setInterval(() => {
      HabitNotificationQueue.processQueue().catch(() => {});
    }, 180000);
    return () => {
      clearInterval(queueInterval);
      HabitNotificationQueue.cleanup();
    };
  }, [isAuthenticated]);

  const saveAssessmentResult = (result: SkillAssessmentResult) => {
    setAssessmentResult(result);
    saveToStorage({ assessmentResult: result });
  };

  const clearCopilotHistory = () => {
    setCopilotMessages(INITIAL_COPILOT_MESSAGES);
  };

  const visibleNotifications = useMemo(
    () => (isAuthenticated ? notifications : []),
    [isAuthenticated, notifications]
  );

  const unreadNotificationsCount = useMemo(
    () => visibleNotifications.filter((n) => !n.isRead).length,
    [visibleNotifications]
  );

  const actionsRef = useRef({
    setSubscriptionTier,
    setBillingInterval,
    switchWorkspace,
    markNotificationRead,
    markAllNotificationsRead,
    removeNotification,
    clearAllNotifications,
    addNotification,
    syncSiteNotifications,
    clearCopilotHistory,
    saveAssessmentResult,
  });
  actionsRef.current = {
    setSubscriptionTier,
    setBillingInterval,
    switchWorkspace,
    markNotificationRead,
    markAllNotificationsRead,
    removeNotification,
    clearAllNotifications,
    addNotification,
    syncSiteNotifications,
    clearCopilotHistory,
    saveAssessmentResult,
  };

  const stableSetSubscriptionTier = useCallback<SaaSContextType['setSubscriptionTier']>(
    (...args) => actionsRef.current.setSubscriptionTier(...args),
    []
  );
  const stableSetBillingInterval = useCallback<SaaSContextType['setBillingInterval']>(
    (...args) => actionsRef.current.setBillingInterval(...args),
    []
  );
  const stableSwitchWorkspace = useCallback<SaaSContextType['switchWorkspace']>(
    (...args) => actionsRef.current.switchWorkspace(...args),
    []
  );
  const stableMarkNotificationRead = useCallback<SaaSContextType['markNotificationRead']>(
    (...args) => actionsRef.current.markNotificationRead(...args),
    []
  );
  const stableMarkAllNotificationsRead = useCallback<SaaSContextType['markAllNotificationsRead']>(
    () => actionsRef.current.markAllNotificationsRead(),
    []
  );
  const stableRemoveNotification = useCallback<SaaSContextType['removeNotification']>(
    (...args) => actionsRef.current.removeNotification(...args),
    []
  );
  const stableClearAllNotifications = useCallback<SaaSContextType['clearAllNotifications']>(
    () => actionsRef.current.clearAllNotifications(),
    []
  );
  const stableAddNotification = useCallback<SaaSContextType['addNotification']>(
    (...args) => actionsRef.current.addNotification(...args),
    []
  );
  const stableSyncSiteNotifications = useCallback<SaaSContextType['syncSiteNotifications']>(
    (...args) => actionsRef.current.syncSiteNotifications(...args),
    []
  );
  const stableClearCopilotHistory = useCallback<SaaSContextType['clearCopilotHistory']>(
    () => actionsRef.current.clearCopilotHistory(),
    []
  );
  const stableSaveAssessmentResult = useCallback<SaaSContextType['saveAssessmentResult']>(
    (...args) => actionsRef.current.saveAssessmentResult(...args),
    []
  );

  const value = useMemo<SaaSContextType>(
    () => ({
      subscriptionTier,
      billingInterval,
      activeWorkspace,
      workspaces,
      teamMembers,
      notifications: visibleNotifications,
      copilotMessages,
      assessmentResult,
      unreadNotificationsCount,
      isSyncingSite,
      setSubscriptionTier: stableSetSubscriptionTier,
      setBillingInterval: stableSetBillingInterval,
      switchWorkspace: stableSwitchWorkspace,
      markNotificationRead: stableMarkNotificationRead,
      markAllNotificationsRead: stableMarkAllNotificationsRead,
      removeNotification: stableRemoveNotification,
      clearAllNotifications: stableClearAllNotifications,
      addNotification: stableAddNotification,
      syncSiteNotifications: stableSyncSiteNotifications,
      clearCopilotHistory: stableClearCopilotHistory,
      saveAssessmentResult: stableSaveAssessmentResult,
    }),
    [
      subscriptionTier,
      billingInterval,
      activeWorkspace,
      workspaces,
      teamMembers,
      visibleNotifications,
      copilotMessages,
      assessmentResult,
      unreadNotificationsCount,
      isSyncingSite,
      stableSetSubscriptionTier,
      stableSetBillingInterval,
      stableSwitchWorkspace,
      stableMarkNotificationRead,
      stableMarkAllNotificationsRead,
      stableRemoveNotification,
      stableClearAllNotifications,
      stableAddNotification,
      stableSyncSiteNotifications,
      stableClearCopilotHistory,
      stableSaveAssessmentResult,
    ]
  );

  return <SaaSContext.Provider value={value}>{children}</SaaSContext.Provider>;
};

export const useSaaS = () => useContext(SaaSContext);
