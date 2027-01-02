import React from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SpringPressable, CircularProgressRing } from '../../components';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { triggerHaptic } from '../../utils/haptics';
import { getSafeImageSource } from '../../utils/imageUtils';
import { RootTab } from '../../types';
import { homeStyles as styles } from './homeStyles';

interface HomeGreetingCardProps {
  colors: any;
  isDark: boolean;
  isTablet: boolean;
  isBangla: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  user: any;
  avatarError: boolean;
  setAvatarError: (err: boolean) => void;
  setAuthModalVisible: (v: boolean) => void;
  subscriptionTier: string;
  streakDays: number;
  dailyMinutesSpent: number;
  dailyTargetMinutes: number;
  currentGoalPercent: number;
  isGoalAchieved: boolean;
  greetingInfo: { salutation: string; icon: any; iconColor: string };
  learnerDisplayName: string;
  greetingSubtitleText: string;
  onNavigateTab: (tab: RootTab) => void;
}

export const HomeGreetingCard: React.FC<HomeGreetingCardProps> = ({
  colors,
  isDark,
  isTablet,
  isBangla,
  isAuthenticated,
  isGuest,
  user,
  avatarError,
  setAvatarError,
  setAuthModalVisible,
  streakDays,
  dailyMinutesSpent,
  dailyTargetMinutes,
  currentGoalPercent,
  isGoalAchieved,
  greetingInfo,
  learnerDisplayName,
  greetingSubtitleText,
  onNavigateTab,
}) => {
  const handleProfileOrAuthPress = () => {
    triggerHaptic('light');
    if (isGuest && !isAuthenticated) {
      setAuthModalVisible(true);
    } else {
      onNavigateTab('Profile');
    }
  };

  const renderAvatar = () => (
    <SpringPressable
      style={styles.avatarWrap}
      onPress={handleProfileOrAuthPress}
      accessibilityRole="button"
      accessibilityLabel={isBangla ? 'প্রোফাইল ওপেন করুন' : 'Open profile'}
      haptic="light"
      activeScale={0.92}
    >
      {user?.avatar && !avatarError ? (
        <Image
          accessibilityLabel="Profile photo"
          source={getSafeImageSource(user.avatar)}
          style={styles.learnerAvatar}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          onError={() => setAvatarError(true)}
          {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
        />
      ) : (
        <View
          style={[
            styles.learnerAvatar,
            styles.avatarInitialsCircle,
            { backgroundColor: colors.primary, borderColor: colors.primaryLight },
          ]}
        >
          <Text style={[styles.avatarInitialsText, { color: colors.onPrimary }]}>
            {(user?.name || user?.username || (isAuthenticated ? 'Student' : 'Learner'))
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>
      )}
      <View
        style={[
          styles.avatarOnlineDot,
          {
            backgroundColor: isAuthenticated ? colors.success : colors.accent,
            borderColor: isDark ? colors.surfaceCard : '#FFFFFF',
          },
        ]}
      />
    </SpringPressable>
  );

  const { showPopup } = useFeedbackActions();

  const showGoalAlert = (title: string) => {
    triggerHaptic('light');
    showPopup({
      type: isGoalAchieved ? 'success' : 'info',
      title,
      message:
        `${isBangla ? '• টানা স্ট্রিক' : '• Streak'}: ${streakDays} ${isBangla ? 'দিন' : 'Days'}\n` +
        `${isBangla ? '• আজকের স্টাডি' : '• Today'}: ${dailyMinutesSpent}m / ${dailyTargetMinutes}m (${currentGoalPercent}% ${isBangla ? 'সম্পন্ন' : 'completed'})\n\n` +
        (isGoalAchieved
          ? isBangla
            ? 'অভিনন্দন! আজকের লক্ষ্য অর্জিত হয়েছে!'
            : "Awesome! You hit today's learning goal."
          : isBangla
            ? `আর মাত্র ${Math.max(0, dailyTargetMinutes - dailyMinutesSpent)} মিনিট স্টাডি করলেই আজকের লক্ষ্য সম্পন্ন!`
            : `Only ${Math.max(0, dailyTargetMinutes - dailyMinutesSpent)} minutes left to complete today's goal!`),
      primaryLabel: isBangla ? 'মাই হাব দেখুন' : 'View My Hub',
      secondaryLabel: isBangla ? 'ঠিক আছে' : 'Got it',
      onConfirm: () => onNavigateTab('MyLearning'),
    });
  };

  return (
    <View
      style={[
        styles.greetingCard,
        {
          backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
          borderColor: colors.border,
          borderCurve: 'continuous',
          boxShadow: isDark
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 8px 24px rgba(16, 47, 83, 0.08)',
        },
      ]}
    >
      {isTablet ? (
        <View style={styles.tabletDashboardContainer}>
          <View style={styles.tabletProfileCol}>
            {renderAvatar()}
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.tabletProfileTextCol}
              onPress={handleProfileOrAuthPress}
              accessibilityRole="button"
              accessibilityLabel={`${greetingInfo.salutation}, ${learnerDisplayName}`}
            >
              <View style={styles.salutationRow}>
                <Ionicons name={greetingInfo.icon} size={14} color={greetingInfo.iconColor} />
                <Text style={[styles.salutationText, { color: colors.textMuted }]}>
                  {greetingInfo.salutation}
                </Text>
              </View>
              <Text style={[styles.tabletGreetingTitle, { color: colors.text }]} numberOfLines={1}>
                {learnerDisplayName}
              </Text>
              <Text
                style={[styles.tabletGreetingSubtitle, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {greetingSubtitleText}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.tabletDivider, { backgroundColor: colors.border }]} />

          <SpringPressable
            style={[
              styles.tabletWidgetPill,
              {
                backgroundColor: isDark ? colors.surfaceSubtle : '#F8FAFC',
                borderColor: colors.border,
              },
            ]}
            onPress={() => showGoalAlert(isBangla ? 'দৈনিক লার্নিং মোমেন্টাম' : 'Learning Momentum')}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla
                ? `দৈনিক স্ট্রিক ${streakDays} দিন, আজকের স্টাডি ${dailyMinutesSpent} মিনিট`
                : `Daily streak ${streakDays} days, today study ${dailyMinutesSpent} minutes`
            }
            haptic="selection"
            activeScale={0.95}
          >
            <View style={styles.tabletWidgetIconCircle}>
              <Ionicons name="flame" size={20} color="#F97316" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.tabletWidgetTitle, { color: '#F97316' }]} numberOfLines={1}>
                {streakDays} {isBangla ? 'দিন স্ট্রিক' : 'Days Streak'}
              </Text>
              <Text style={[styles.tabletWidgetSub, { color: colors.textMuted }]} numberOfLines={1}>
                {dailyMinutesSpent}m {isBangla ? 'আজকের স্টাডি' : 'studied today'}
              </Text>
            </View>
          </SpringPressable>

          <View style={[styles.tabletDivider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={[
              styles.tabletWidgetPill,
              {
                backgroundColor: isDark ? colors.surfaceSubtle : '#F8FAFC',
                borderColor: colors.border,
              },
            ]}
            activeOpacity={0.85}
            onPress={() => showGoalAlert(isBangla ? 'দৈনিক লক্ষ্য ও মোমেন্টাম' : 'Daily Study Goal')}
            accessibilityRole="button"
            accessibilityLabel={`Daily Goal: ${dailyMinutesSpent} of ${dailyTargetMinutes} minutes completed`}
          >
            <CircularProgressRing
              progress={currentGoalPercent}
              size={36}
              strokeWidth={3.5}
              trackColor={isDark ? colors.border : '#E2E8F0'}
              progressColor={isGoalAchieved ? colors.success : colors.accent}
              showText={false}
              centerContent={
                <Ionicons
                  name={isGoalAchieved ? 'checkmark' : 'flash'}
                  size={14}
                  color={isGoalAchieved ? colors.success : colors.accent}
                />
              }
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.tabletWidgetTitle, { color: colors.text }]} numberOfLines={1}>
                {dailyMinutesSpent}/{dailyTargetMinutes}m ({currentGoalPercent}%)
              </Text>
              <Text style={[styles.tabletWidgetSub, { color: colors.textMuted }]} numberOfLines={1}>
                {isBangla ? 'দৈনিক লক্ষ্য' : 'Daily Goal'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.greetingTopRow}>
            {renderAvatar()}
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.greetingTextCol}
              onPress={handleProfileOrAuthPress}
              accessibilityRole="button"
              accessibilityLabel={`${greetingInfo.salutation}, ${learnerDisplayName}`}
            >
              <View style={styles.salutationRow}>
                <Ionicons name={greetingInfo.icon} size={13} color={greetingInfo.iconColor} />
                <Text style={[styles.salutationText, { color: colors.textMuted }]}>
                  {greetingInfo.salutation}
                </Text>
              </View>
              <Text style={[styles.greetingTitle, { color: colors.text }]} numberOfLines={1}>
                {learnerDisplayName}
              </Text>
            </TouchableOpacity>

            <SpringPressable
              style={[
                styles.momentumCapsule,
                {
                  backgroundColor: isDark ? colors.surfaceSubtle : '#F8FAFC',
                  borderColor: colors.border,
                },
              ]}
              onPress={() =>
                showGoalAlert(
                  isBangla ? 'দৈনিক লার্নিং মোমেন্টাম ও লক্ষ্য' : 'Learning Momentum & Goal'
                )
              }
              accessibilityRole="button"
              accessibilityLabel={
                isBangla
                  ? `দৈনিক স্ট্রিক ${streakDays} দিন, আজকের স্টাডি ${dailyMinutesSpent} মিনিট`
                  : `Daily streak ${streakDays} days, today study ${dailyMinutesSpent} minutes`
              }
              haptic="selection"
              activeScale={0.94}
            >
              <View style={styles.momentumItem}>
                <Ionicons name="flame" size={14} color="#F97316" />
                <Text style={[styles.momentumValue, { color: '#F97316' }]}>{streakDays}d</Text>
              </View>
              <View style={[styles.momentumDivider, { backgroundColor: colors.border }]} />
              <View style={styles.momentumItem}>
                <CircularProgressRing
                  progress={currentGoalPercent}
                  size={20}
                  strokeWidth={2.4}
                  trackColor={isDark ? colors.border : '#E2E8F0'}
                  progressColor={isGoalAchieved ? colors.success : colors.accent}
                  showText={false}
                  centerContent={
                    <Ionicons
                      name={isGoalAchieved ? 'checkmark' : 'flash'}
                      size={9}
                      color={isGoalAchieved ? colors.success : colors.accent}
                    />
                  }
                />
                <Text style={[styles.momentumValue, { color: colors.primary }]}>
                  {dailyMinutesSpent}m
                </Text>
              </View>
            </SpringPressable>
          </View>

          <View style={styles.greetingBottomRow}>
            <Text style={[styles.greetingSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {greetingSubtitleText}
            </Text>
          </View>
        </>
      )}
    </View>
  );
};
