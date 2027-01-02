import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { UserProfile } from '../../services/api/userService';
import { Env } from '../../config/env';
import { getSafeImageSource } from '../../utils/imageUtils';
import { useResponsive } from '../../theme/responsive';
import { ProfileCompletionDonut } from './ProfileCompletionDonut';

interface ProfileHeaderCardProps {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  customName: string;
  customBio: string;
  activeWorkspaceName: string;
  colors: any;
  isDark?: boolean;
  isBangla: boolean;
  onEditProfile: () => void;
  onViewFullProfile?: () => void;
  enrolledCount?: number;
  certificatesCount?: number;
  streakDays?: number;
  onPressLearning?: () => void;
}

export const ProfileHeaderCard: React.FC<ProfileHeaderCardProps> = ({
  user,
  isAuthenticated,
  isAdmin,
  customName,
  customBio,
  activeWorkspaceName,
  colors,
  isDark = false,
  isBangla,
  onEditProfile,
  onViewFullProfile,
  enrolledCount = 0,
  certificatesCount = 0,
  streakDays = 0,
  onPressLearning,
}) => {
  const handleCardPress = onViewFullProfile || onEditProfile;
  const { isTablet, isLandscape, width } = useResponsive();
  const isWide = isTablet || isLandscape || width >= 580;
  const isUltraNarrow = width < 360;

  const avatarUri =
    user?.avatar ||
    (user?.avatar_urls &&
      (user.avatar_urls['96'] || user.avatar_urls['48'] || user.avatar_urls['24']));

  const displayName =
    user?.name ||
    user?.displayName ||
    user?.username ||
    customName ||
    (isBangla ? 'অতিথি শিক্ষার্থী' : 'Guest Learner');

  const [avatarError, setAvatarError] = useState(false);
  const [coverError, setCoverError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUri]);

  useEffect(() => {
    setCoverError(false);
  }, [user?.cover_photo]);

  return (
    <View
      style={[
        styles.profileCard,
        { backgroundColor: colors.surfaceCard, borderColor: colors.border },
      ]}
    >
      {user?.cover_photo && !coverError ? (
        <View style={styles.coverPhotoContainer}>
          <Image
            accessible={false}
            source={getSafeImageSource(user.cover_photo)}
            style={styles.coverPhotoImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
            onError={() => setCoverError(true)}
            {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
          />
          <View style={styles.coverPhotoOverlay} />
        </View>
      ) : null}

      <View style={[styles.contentRow, isUltraNarrow && styles.contentRowStacked]}>
        {/* Left Side: Avatar + Details - Tap opens Full Profile View */}
        <Pressable
          style={({ pressed }) => [styles.userInfoGroup, { opacity: pressed ? 0.82 : 1 }]}
          onPress={handleCardPress}
          accessibilityRole="button"
          accessibilityLabel="Open full profile details"
        >
          {avatarUri && !avatarError ? (
            <Image
              accessibilityLabel="Profile photo"
              source={getSafeImageSource(avatarUri)}
              style={styles.avatar}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
              onError={() => setAvatarError(true)}
              {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
            />
          ) : (
            <View
              style={[
                styles.avatar,
                styles.avatarInitialsCircle,
                { backgroundColor: colors.primary },
              ]}
            >
              <Text style={[styles.avatarInitialsTextBig, { color: colors.onPrimary }]}>
                {displayName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                {displayName}
              </Text>
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: isAdmin
                      ? 'rgba(239, 68, 68, 0.12)'
                      : isAuthenticated
                        ? colors.primaryLight
                        : colors.surfaceSubtle,
                  },
                ]}
              >
                <Ionicons
                  name={
                    isAdmin
                      ? 'shield-checkmark'
                      : isAuthenticated
                        ? 'school-outline'
                        : 'person-outline'
                  }
                  size={12}
                  color={isAdmin ? '#EF4444' : isAuthenticated ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.verifiedText,
                    {
                      color: isAdmin
                        ? '#EF4444'
                        : isAuthenticated
                          ? colors.primary
                          : colors.textMuted,
                    },
                  ]}
                >
                  {isAdmin ? 'ADMINISTRATOR' : isAuthenticated ? 'STUDENT' : 'GUEST'}
                </Text>
              </View>
            </View>

            <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>
              {user?.email ||
                (isBangla ? 'কোর্স ক্যাটালগ এক্সপ্লোর করুন' : 'Explore catalog & courses freely')}
            </Text>

            {user?.city ? (
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={12} color={colors.primary} />
                <Text style={[styles.locationText, { color: colors.textMuted }]} numberOfLines={1}>
                  {user.city}
                </Text>
              </View>
            ) : null}

            <Text style={[styles.role, { color: colors.textMuted }]} numberOfLines={2}>
              {user?.description ||
                customBio ||
                (isAuthenticated
                  ? activeWorkspaceName && activeWorkspaceName !== 'Default Workspace'
                    ? `${Env.SITE_URL.replace(/^https?:\/\//, '')} • ${activeWorkspaceName}`
                    : `Connected to ${Env.SITE_URL.replace(/^https?:\/\//, '')}`
                  : 'Thriving Skills Online Platform')}
            </Text>

            <View
              style={[
                styles.editProfileBtn,
                { backgroundColor: colors.primaryLight, borderColor: colors.primary },
              ]}
            >
              <Ionicons name="person-circle-outline" size={14} color={colors.primary} />
              <Text style={[styles.editProfileBtnText, { color: colors.primary }]}>
                {isBangla ? 'সম্পূর্ণ প্রোফাইল' : 'View Profile'}
              </Text>
              <Ionicons name="chevron-forward" size={12} color={colors.primary} />
            </View>
          </View>
        </Pressable>

        {/* Right Side: Profile Completion Donut Widget - Tap opens Full Profile View */}
        <View
          style={[
            styles.donutArea,
            isWide && styles.donutAreaWide,
            isUltraNarrow && styles.donutAreaStacked,
          ]}
        >
          <ProfileCompletionDonut
            user={user}
            colors={colors}
            isDark={isDark}
            isBangla={isBangla}
            onPress={handleCardPress}
            isWide={isWide}
            style={isUltraNarrow ? { width: '100%', maxWidth: '100%' } : undefined}
          />
        </View>
      </View>

      {isAuthenticated && (
        <View style={[styles.learnerStatsStrip, { borderTopColor: colors.border }]}>
          <Pressable
            style={({ pressed }) => [styles.learnerStatItem, { opacity: pressed ? 0.75 : 1 }]}
            onPress={onPressLearning}
            disabled={!onPressLearning}
            accessibilityRole="button"
            accessibilityLabel={isBangla ? 'ভর্তি কৃত কোর্সসমূহ' : 'Enrolled Courses'}
          >
            <Text style={[styles.learnerStatValue, { color: colors.text }]}>{enrolledCount}</Text>
            <Text style={[styles.learnerStatLabel, { color: colors.textMuted }]} numberOfLines={1}>
              {isBangla ? 'কোর্স' : 'Courses'}
            </Text>
          </Pressable>

          <View style={[styles.learnerStatDivider, { backgroundColor: colors.border }]} />

          <Pressable
            style={({ pressed }) => [styles.learnerStatItem, { opacity: pressed ? 0.75 : 1 }]}
            onPress={onPressLearning}
            disabled={!onPressLearning}
            accessibilityRole="button"
            accessibilityLabel={isBangla ? 'অর্জিত সার্টিফিকেট' : 'Certificates Earned'}
          >
            <Text style={[styles.learnerStatValue, { color: colors.primary }]}>
              {certificatesCount}
            </Text>
            <Text style={[styles.learnerStatLabel, { color: colors.textMuted }]} numberOfLines={1}>
              {isBangla ? 'সার্টিফিকেট' : 'Certificates'}
            </Text>
          </Pressable>

          <View style={[styles.learnerStatDivider, { backgroundColor: colors.border }]} />

          <View style={styles.learnerStatItem}>
            <Text style={[styles.learnerStatValue, { color: colors.accent }]}>
              {streakDays}
              {isBangla ? ' দিন' : 'd'}
            </Text>
            <Text style={[styles.learnerStatLabel, { color: colors.textMuted }]} numberOfLines={1}>
              {isBangla ? 'স্ট্রিক' : 'Streak'}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  profileCard: {
    margin: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  coverPhotoContainer: {
    width: '100%',
    height: 84,
    position: 'relative',
    backgroundColor: '#102F53',
  },
  coverPhotoImage: {
    width: '100%',
    height: '100%',
  },
  coverPhotoOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 47, 83, 0.2)',
  },
  contentRow: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  contentRowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 16,
  },
  userInfoGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 14,
  },
  donutArea: {
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  donutAreaWide: {
    flex: 1,
    maxWidth: 320,
    alignItems: 'flex-end',
  },
  donutAreaStacked: {
    alignItems: 'stretch',
    width: '100%',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: 'rgba(99, 102, 241, 0.25)',
    flexShrink: 0,
  },
  avatarInitialsCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsTextBig: {
    fontSize: 22,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 3,
  },
  verifiedText: {
    fontSize: 9,
    lineHeight: 11,
    includeFontPadding: false,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  email: {
    fontSize: 12,
    marginBottom: 4,
  },
  role: {
    fontSize: 11,
    fontWeight: '600',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 44,
    borderRadius: 8,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 5,
    marginTop: 8,
  },
  editProfileBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  learnerStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 14,
    paddingTop: 12,
  },
  learnerStatItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 2,
  },
  learnerStatDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
  },
  learnerStatValue: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  learnerStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
